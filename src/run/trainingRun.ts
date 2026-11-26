/**
 * Класс TrainingRun (D-28б): политика прогона forward-only (R3) — эпохи,
 * fast-forward, reset и история сессии; событийный корень на Set-listeners
 * + version-счётчик (R4: мутации весов в Float64Array публикуются счётчиком,
 * селекторы возвращают примитивы/стабильные ссылки). advance() исполняет
 * следующую операцию ЖИВОГО движка (record:true) и кладёт StepRecord.
 */

import { buildModel, SampleCursor, type ScenarioNet, type SampleTensors, type StepRecord } from '../tensor'
import { activeScenario, type ScenarioModel } from './scenario'
import { seriesOf, type HistorySeries } from './history/series'
import { buildStepRecord, firstOpValue, flatWeights } from './stepRecords'
import type { Drill, EpochSummaryData, HistoryRecord, LinkSelection, Mode, RunScreen, SegmentId } from './types'
import { isCorrect } from './verdict'

type Listener = () => void

export class TrainingRun {
  readonly scenario: ScenarioModel
  model: ScenarioNet
  epoch = 1
  sampleIndex = 0
  /** Счётчик мутаций: веса — Float64Array, Object.is их не видит (R4 §6.2). */
  version = 0
  drill: Drill | null = null
  /** Выбранное звено цепи (01.2-01): независимо от шага и drill. */
  selection: LinkSelection | null = null
  mode: Mode = 'default'
  currentRecord: StepRecord | null = null
  /** Экран прогона: после последней операции эпохи — 'epoch-end' (R3). */
  screen: RunScreen = 'walkthrough'
  /** Лосс-точки текущей эпохи (по одной на bce-опу сэмпла; replace — R4). */
  epochLossPoints: readonly number[] = []
  /** Ключевые числа операций текущего сэмпла (лента шагов, D-25; replace — R4).
   *  Пишутся в обоих режимах — после fast-forward лента завершённого сэмпла
   *  заполнена теми же числами, что и после пошагового прохода. */
  sampleOpValues: readonly number[] = []
  /** Признак верности каждого сэмпла текущей эпохи (per-loss: mse —
   *  |ŷ−y| ≤ 0.5, bce — порог 0.5 вероятности; см. verdict.ts isCorrect). */
  epochCorrect: readonly boolean[] = []
  /** Сводки завершённых эпох (L до/после, точность). */
  completedEpochs: readonly EpochSummaryData[] = []
  /** Номер прогона (01.2-02): инкремент в reset() — история переживает сброс. */
  runId = 1
  /** История сессии (01.2-02): стартовые записи прогонов + SampleRecord на
   *  каждой границе сэмпла; живёт до reload (reset не чистит, replace — R4). */
  sampleHistory: readonly HistoryRecord[] = []
  private cursor: SampleCursor
  /** Recorder-флаг (R1): onOp-колбэк курсора пишет StepRecord только в true. */
  private recording = true
  private readonly listeners = new Set<Listener>()
  /** Ленивый кэш серий (ленивое поле — тот же инстанс, что и прогон). */
  private seriesTable: HistorySeries | null = null

  /** Сэмплов в эпохе — данные спека (per-scenario). */
  get sampleCount(): number {
    return this.scenario.samples.length
  }

  constructor(spec: ScenarioModel = activeScenario()) {
    this.scenario = spec
    this.model = buildModel(spec)
    this.cursor = this.newCursor(0)
    // стартовые константы — первая запись истории
    this.appendStartRecord()
  }

  /** Операций в сэмпле walkthrough (per-scenario, длина spec.ops). */
  get opsCount(): number {
    return this.scenario.ops.length
  }

  /** Номер следующей ВИДИМОЙ операции сэмпла, 1-based (индикатор R3;
   *  D-64 п.5: скрытая loss-опа клика не требует — индикатор её
   *  проскакивает); на завершённом сэмпле (экран эпохи) — opsCount. */
  get stepInSample(): number {
    return Math.min(this.nextVisibleIndex(), this.opsCount)
  }

  /** 1-based номер следующей видимой опы: пока ops[i].hidden — i+1. */
  private nextVisibleIndex(): number {
    let i = this.cursor.opIndex
    while (i < this.opsCount && this.scenario.ops[i]!.hidden === true) i += 1
    return i + 1
  }

  /** Курсор активного сэмпла — живые входы/метка для drill-down. */
  get activeCursor(): SampleCursor {
    return this.cursor
  }

  /** Серии истории звена урока — производная спека прогона (04-08): живут
   *  на инстансе, то же время жизни, что у прогона (смена урока = новый
   *  прогон = новые серии). Лениво; ссылка стабильна — селектор
   *  useRunSlice((r) => r.series) не зацикливается (R4). */
  get series(): HistorySeries {
    if (this.seriesTable === null) this.seriesTable = seriesOf(this.scenario)
    return this.seriesTable
  }

  /** Исполняет следующую операцию движка; record:true пишет StepRecord
   *  (пошаговый режим), record:false — пакетный fast-forward. Код исполнения
   *  один (cursor.advance()) — числа идентичны в обоих режимах (R3). */
  private execOp(record: boolean): void {
    const cursor = this.cursor
    const op = cursor.opIndex
    this.recording = record
    // onOp-рекордер пишет currentRecord только при recording
    cursor.advance()
    if (cursor.walk[op]!.kind === 'loss') {
      // лосс-точка сэмпла пишется на его loss-опе — в любом режиме (R3)
      const K = this.scenario.net.length
      this.epochLossPoints = [...this.epochLossPoints, cursor.tensors.L!.data[0]!]
      const yhat = cursor.tensors.h[K - 1]!.data[0]!
      const y = cursor.y.data[0]!
      this.epochCorrect = [...this.epochCorrect, isCorrect(this.scenario.loss.kind, yhat, y)]
    }
    if (op === this.opsCount - 1) {
      // граница сэмпла (sgd-опа, курсор done): запись истории — ЕДИНАЯ для
      // пошагового и FF режимов (общий код исполнения → числа идентичны, R3)
      const t = cursor.tensors
      this.sampleHistory = [
        ...this.sampleHistory,
        {
          kind: 'sample',
          runId: this.runId,
          epoch: this.epoch,
          sampleIndex: this.sampleIndex,
          x: Array.from(cursor.x.data),
          y: cursor.y.data[0]!,
          yhat: t.h[t.h.length - 1]!.data[0]!,
          loss: t.L!.data[0]!,
          correct: isCorrect(this.scenario.loss.kind, t.h[t.h.length - 1]!.data[0]!, cursor.y.data[0]!),
          nodes: this.nodeValuesOf(t),
          weights: flatWeights(this.model),
        },
      ]
    }
  }

  /** Исполняет операции до ближайшей ВИДИМОЙ (D-64 п.5): скрытая loss-опа
   *  исполняется тихо вместе со следующей backward-опой — один клик «Шаг»;
   *  после исполненной видимой опы цикл останавливается. На границе
   *  сэмплов меняет курсор, на границе эпохи открывает экран завершения
   *  эпохи (R3). */
  advance(): void {
    if (this.screen === 'epoch-end') {
      this.startNextEpoch()
      return
    }
    let executedHidden = false
    do {
      const i = this.cursor.opIndex
      this.execOp(true)
      executedHidden = this.scenario.ops[i]?.hidden === true
    } while (!this.cursor.done && executedHidden)
    this.drill = null
    this.afterOpBoundary()
    this.version += 1
    this.emit()
  }

  /** Тихое пакетное исполнение остатка сэмпла и всех оставшихся сэмплов
   *  эпохи (record:false — тот же код исполнения, что advance(), R3);
   *  recording восстанавливается. */
  private flushRestOfEpoch(): void {
    while (!this.cursor.done) this.execOp(false)
    while (this.sampleIndex + 1 < this.sampleCount) {
      this.sampleIndex += 1
      this.cursor = this.newCursor(this.sampleIndex)
      while (!this.cursor.done) this.execOp(false)
    }
    this.recording = true
  }

  /** Fast-forward «Запустить эпоху ⏩»: весь остаток эпохи пакетно и экран
   *  эпохи (поведение прежнее; механика — общий flushRestOfEpoch). */
  runEpoch(): void {
    if (this.screen === 'epoch-end') return
    this.flushRestOfEpoch()
    this.drill = null
    this.finalizeEpoch()
    this.version += 1
    this.emit()
  }

  /** Тихий прыжок «Следующий пример» (D-64 п.7): FF остатка сэмпла (веса и
   *  лосс-точки — как пошагово) + курсор на первую опу следующего примера,
   *  ничего не предъявляя. На экране эпохи и на последнем сэмпле — no-op
   *  (кнопка disable — план 05). */
  nextSampleStart(): void {
    if (this.screen === 'epoch-end' || this.sampleIndex + 1 >= this.sampleCount) return
    while (!this.cursor.done) this.execOp(false)
    this.recording = true
    this.sampleIndex += 1
    this.cursor = this.newCursor(this.sampleIndex)
    this.currentRecord = null
    this.sampleOpValues = []
    this.drill = null
    this.version += 1
    this.emit()
  }

  /** Тихий прыжок «Следующая эпоха» (D-64 п.7): FF остатка сэмпла и всех
   *  оставшихся сэмплов (flushRestOfEpoch — тот же код, что runEpoch),
   *  сводка эпохи (finalizeEpoch — лосс-чарт непрерывен), затем тело
   *  startNextEpoch(): экран walkthrough, эпоха N+1, пример 1, позиция 1. */
  nextEpochStart(): void {
    this.flushRestOfEpoch()
    this.finalizeEpoch()
    this.startNextEpoch()
  }

  /** Граница сэмпла/эпохи после исполнения операции пошагово. */
  private afterOpBoundary(): void {
    if (!this.cursor.done) return
    const next = this.sampleIndex + 1
    if (next >= this.sampleCount) {
      // экран завершения эпохи — продолжение по advance()
      this.finalizeEpoch()
    } else {
      this.sampleIndex = next
      this.cursor = this.newCursor(next)
      this.sampleOpValues = []
    }
  }

  /** Сводка эпохи + переход на экран эпохи. */
  private finalizeEpoch(): void {
    const points = this.epochLossPoints
    const correct = this.epochCorrect.filter((c) => c).length
    this.completedEpochs = [
      ...this.completedEpochs,
      {
        epoch: this.epoch,
        lossBefore: points[0]!,
        lossAfter: points[points.length - 1]!,
        accuracy: correct / this.epochCorrect.length,
        correct,
      },
    ]
    this.screen = 'epoch-end'
  }

  /** Экран эпохи → следующая эпоха: счётчик +1, курсор на первой операции. */
  private startNextEpoch(): void {
    this.epoch += 1
    this.sampleIndex = 0
    this.cursor = this.newCursor(0)
    this.screen = 'walkthrough'
    this.epochLossPoints = []
    this.epochCorrect = []
    this.currentRecord = null
    this.sampleOpValues = []
    this.drill = null
    this.version += 1
    this.emit()
  }

  /** Перезапуск прогона (01.2-02, пункт 6 ТЗ): позиция/модель/текущая эпоха —
   *  с чистого листа (стартовые константы, шаг 1), но история сессии
   *  (sampleHistory, completedEpochs) живёт до reload; runId+1 разделяет
   *  прогоны на графике лосса и в истории звена. */
  reset(): void {
    this.runId += 1
    this.model = buildModel(this.scenario)
    this.epoch = 1
    this.sampleIndex = 0
    this.cursor = this.newCursor(0)
    this.currentRecord = null
    this.screen = 'walkthrough'
    this.epochLossPoints = []
    this.epochCorrect = []
    this.sampleOpValues = []
    this.appendStartRecord()
    this.drill = null
    this.version += 1
    this.emit()
  }

  /** Узловые числа сэмпла по символам слоёв спека (z/h per layer). */
  private nodeValuesOf(t: SampleTensors): Readonly<Record<string, readonly number[]>> {
    const out: Record<string, readonly number[]> = {}
    const syms = this.scenario.render.layerSymbols
    for (let k = 0; k < syms.length; k++) {
      out[syms[k]!.z] = Array.from(t.zPost[k]!.data)
      out[syms[k]!.h] = Array.from(t.h[k]!.data)
    }
    return out
  }

  /** Стартовая запись прогона: плоские стартовые константы (без чисел сэмпла). */
  private appendStartRecord(): void {
    this.sampleHistory = [
      ...this.sampleHistory,
      { kind: 'start', runId: this.runId, epoch: this.epoch, weights: flatWeights(this.model) },
    ]
  }

  openDrill(ref: string): void {
    this.drill = { kind: 'number', ref }
    this.version += 1
    this.emit()
  }

  closeDrill(): void {
    this.drill = null
    this.version += 1
    this.emit()
  }

  /** Выбор звена формулы-хребта (01.2-01); reset()/advance()/drill его
   *  не трогают — навигация «формула ↔ схема» живёт независимо от шага. */
  selectLink(segment: SegmentId, symbol: string): void {
    this.selection = { segment, symbol }
    this.version += 1
    this.emit()
  }

  clearLink(): void {
    if (this.selection === null) return
    this.selection = null
    this.version += 1
    this.emit()
  }

  toggleMode(): void {
    this.mode = this.mode === 'default' ? 'lecture' : 'default'
    this.version += 1
    this.emit()
  }

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private emit(): void {
    for (const listener of this.listeners) listener()
  }

  private newCursor(sampleIndex: number): SampleCursor {
    const sample = this.scenario.samples[sampleIndex]!
    return new SampleCursor(this.model, sample.x, sample.y, this.scenario.lr, (cursor, op) => {
      // Record строится всегда: ленте шагов нужно число операции в обоих
      // режимах; полный StepRecord публикуется только в пошаговом (R1).
      // Копии маленьких массивов — пренебрежимая цена против второго
      // дублирования маппинга op→тензор.
      const record = buildStepRecord(cursor, op, this.scenario)
      const values = [...this.sampleOpValues]
      values[op] = firstOpValue(record)
      this.sampleOpValues = values
      if (this.recording) this.currentRecord = record
    })
  }
}
