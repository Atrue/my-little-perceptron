/**
 * Класс TrainingRun (D-28б): политика прогона forward-only (R3) — эпохи,
 * fast-forward, reset и история сессии; событийный корень на Set-listeners
 * + version-счётчик (R4: мутации весов в Float64Array публикуются счётчиком,
 * селекторы возвращают примитивы/стабильные ссылки). advance() исполняет
 * следующую операцию ЖИВОГО движка (record:true) и кладёт StepRecord.
 */

import { buildModel, SampleCursor, type ScenarioNet, type StepRecord } from '../tensor'
import { activeScenario, type ScenarioModel } from './scenario'
import { buildStepPresentation, buildStepPresentationFromRecord, buildStepRecord, firstOpValue, flatWeights, presentationShell } from './stepRecords'
import type { Drill, DrillSource, EpochSummaryData, HistoryRecord, Mode } from './types'

type Listener = () => void

/** walked-индекс → индекс шага презентации (сумма ops[] цепочки = walk.length;
 *  merged-опы — один шаг; hop-шаги оп не имеют и заполняются бэктолом). */
function buildStepOfOp(spec: ScenarioModel): readonly number[] {
  const map = new Map<number, number>()
  spec.render.steps.forEach((step, i) => {
    for (const op of step.ops) map.set(op, i)
  })
  return Array.from({ length: spec.ops.length }, (_, w) => map.get(w) ?? -1)
}

export class TrainingRun {
  readonly scenario: ScenarioModel
  model: ScenarioNet
  epoch = 1
  sampleIndex = 0
  /** Счётчик мутаций: веса — Float64Array, Object.is их не видит (R4 §6.2). */
  version = 0
  drill: Drill | null = null
  mode: Mode = 'default'
  currentRecord: StepRecord | null = null
  /** Лосс-точки текущей эпохи (по одной на лосс-опу сэмпла; replace — R4).
   *  Лосс исполняется молча в клике «∂» (ревью 2026-12-15) — точки пишутся
   *  на ней же, график «Лосс» непрерывен. */
  epochLossPoints: readonly number[] = []
  /** Ключевые числа ШАГОВ презентации текущего сэмпла (индексация — по
   *  цепочке spec.render.steps: лента и гейты биндингов; пишутся в обоих
   *  режимах — после fast-forward лента завершённого сэмпла заполнена теми
   *  же числами, что и после пошагового прохода). */
  sampleOpValues: readonly number[] = []
  /** Замороженные ПРЕЗЕНТАЦИОННЫЕ записи шагов текущего сэмпла (план 4.1-20,
   *  «drill = собственный шаг» ревью 2026-12-18 блок 2.2 + дополнение 5.1):
   *  индексация — по цепочке spec.render.steps, как sampleOpValues;
   *  undefined/null — шаг ещё не исполнен (drill рендерится из спека со
   *  значением «н/д» — ответ владельца 3). Пишутся в обоих режимах
   *  (onOp-рекордер — общий код исполнения, R3) презентационной обёрткой
   *  buildStepPresentationFromRecord НАД эталонным buildStepRecord (сам
   *  эталонный путь не тронут — NFR-02); hop-шаги — обёртка над замороженной
   *  записью шага-источника. История «до reload»: в пределах сэмпла записи
   *  живут, чистятся на границах сэмпла/эпохи/reset (везде, где чистится
   *  sampleOpValues). */
  sampleStepRecords: readonly (StepRecord | null)[] = []
  /** Сводки завершённых эпох (L до/после, точность). */
  completedEpochs: readonly EpochSummaryData[] = []
  /** Номер прогона (01.2-02): инкремент в reset() — история переживает сброс. */
  runId = 1
  /** История сессии (01.2-02): стартовые записи прогонов + SampleRecord на
   *  каждой границе сэмпла; живёт до reload (reset не чистит, replace — R4). */
  sampleHistory: readonly HistoryRecord[] = []
  private cursor: SampleCursor
  /** Индекс шага презентации в сэмпле (0-based по spec.render.steps). */
  private stepIndex = 0
  /** Оп-источник последнего op-шага (hop-шаг читает его запись). */
  private lastSourceOp = 0
  /** walked-индекс → шаг презентации (один раз на спек, конструктор). */
  private readonly stepOfOp: readonly number[]
  /** Recorder-флаг (R1): onOp-колбэк курсора пишет StepRecord только в true. */
  private recording = true
  private readonly listeners = new Set<Listener>()

  /** Сэмплов в эпохе — данные спека (per-scenario). */
  get sampleCount(): number {
    return this.scenario.samples.length
  }

  constructor(spec: ScenarioModel = activeScenario()) {
    this.scenario = spec
    this.stepOfOp = buildStepOfOp(spec)
    this.model = buildModel(spec)
    this.cursor = this.newCursor(0)
    // стартовые константы — первая запись истории
    this.appendStartRecord()
  }

  /** Шагов презентации на сэмпл (кликов «Шаг»; ревью 2026-12-15). */
  get stepsCount(): number {
    return this.scenario.render.steps.length
  }

  /** Номер следующего ШАГА презентации, 1-based (индикатор; на завершённом
   *  сэмпле — stepsCount). */
  get stepInSample(): number {
    return Math.min(this.stepIndex + 1, this.stepsCount)
  }

  /** Сэмпл исполнен до конца, лента ещё показывает его значения: шаги
   *  закончились, а граница (старт следующего сэмпла/эпохи) не пройдена.
   *  Внутри эпохи состояние не живёт (граница чистит ленту сразу же) —
   *  устойчиво оно только в конце эпохи: последняя пилюля получает done
   *  и показывает записанный update (ревью CodeRabbit PR #5). */
  get sampleCompleted(): boolean {
    return this.stepIndex >= this.stepsCount
  }

  /** Курсор активного сэмпла — живые входы/метка для drill-down. */
  get activeCursor(): SampleCursor {
    return this.cursor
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
      // лосс-точка сэмпла пишется на его loss-опе — в любом режиме (R3);
      // лосс исполняется молча в клике «∂» (ревью 2026-12-15)
      this.epochLossPoints = [...this.epochLossPoints, cursor.tensors.L!.data[0]!]
    }
    if (cursor.done) {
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
          weights: flatWeights(this.model),
        },
      ]
    }
  }

  /** Исполняет СЛЕДУЮЩИЙ ШАГ ПРЕЗЕНТАЦИИ (ревью владельца 2026-12-15,
   *  «шаг = вызов в описании модели»): op-шаги исполняют свои walked-опы
   *  (запись — по опы-источнику, index = презентационный индекс), hop-шаги
   *  движок не вызывают. На границе сэмпла меняет курсор, на границе эпохи
   *  — бесшовный старт следующей (экрана эпохи нет). */
  advance(): void {
    if (this.stepIndex >= this.stepsCount) {
      this.startNextEpoch()
      return
    }
    const step = this.scenario.render.steps[this.stepIndex]!
    for (let i = 0; i < step.ops.length; i++) this.execOp(true)
    const sourceOp = step.ops.length > 0 ? step.ops[step.ops.length - 1]! : this.lastSourceOp
    if (step.ops.length === 0) {
      // hop-шаг движок не вызывает: обёртка над ЗАМОРОЖЕННОЙ записью шага-
      // источника из sampleStepRecords (не rebuild из живого курсора —
      // числа собственной записи шага-источника, план 4.1-20)
      const src = this.sampleStepRecords[this.stepOfOp[sourceOp]!] ?? null
      const records = [...this.sampleStepRecords]
      // hop-копия — shell БЕЗ переписывания provenance: источник — уже
      // презентационная запись (двойная конвертация — ревью PR #5, второй заход)
      records[this.stepIndex] = src !== null ? presentationShell(src, step, this.stepIndex) : null
      this.sampleStepRecords = records
    }
    // запись собственного слота — единый источник ленты/панели и drill
    this.currentRecord = this.sampleStepRecords[this.stepIndex] ?? null
    this.lastSourceOp = sourceOp
    const values = [...this.sampleOpValues]
    values[this.stepIndex] = this.currentRecord !== null ? firstOpValue(this.currentRecord) : values[this.stepIndex - 1]
    this.sampleOpValues = values
    this.stepIndex += 1
    this.drill = null
    this.afterStepBoundary()
    this.version += 1
    this.emit()
  }

  /** Тихое пакетное исполнение остатка сэмпла и всех оставшихся сэмплов
   *  эпохи (record:false — тот же код исполнения, что advance(), R3);
   *  recording восстанавливается; hop-значения/записи добиваются бэктолом.
   *  На границе каждого FF-уемого сэмпла лента (sampleOpValues) и записи
   *  (sampleStepRecords) чистятся — иначе hop-слоты прежнего сэмпла
   *  переживали бы следующий («после FF лента завершённого сэмпла заполнена
   *  теми же числами, что и после пошагового прохода», R3). */
  private flushRestOfEpoch(): void {
    while (!this.cursor.done) this.execOp(false)
    this.backfillHopValues()
    this.backfillHopRecords()
    while (this.sampleIndex + 1 < this.sampleCount) {
      this.sampleIndex += 1
      this.cursor = this.newCursor(this.sampleIndex)
      this.sampleOpValues = []
      this.sampleStepRecords = []
      while (!this.cursor.done) this.execOp(false)
      this.backfillHopValues()
      this.backfillHopRecords()
    }
    this.recording = true
  }

  /** Hop-записи (аналог backfillHopValues для sampleStepRecords, план
   *  4.1-20): hop-шаг не исполняет оп — его замороженная запись = обёртка
   *  над записью предыдущего шага-источника (числа те же, meta — hop-шага);
   *  бэктол после fast-forward (пошагово их пишет advance()). */
  private backfillHopRecords(): void {
    const steps = this.scenario.render.steps
    const records = [...this.sampleStepRecords]
    for (let i = 1; i < steps.length; i++) {
      const step = steps[i]!
      const prev = records[i - 1] ?? null
      if ((records[i] ?? null) === null && step.ops.length === 0 && prev !== null) {
        records[i] = presentationShell(prev, step, i)
      }
    }
    this.sampleStepRecords = records
  }

  /** Hop-шаги не исполняют оп — их ключевые числа = числа шага-источника;
   *  бэктол после fast-forward (пошагово их пишет advance()). */
  private backfillHopValues(): void {
    const steps = this.scenario.render.steps
    const values = [...this.sampleOpValues]
    for (let i = 1; i < steps.length; i++) {
      if (values[i] === undefined && steps[i]!.ops.length === 0) values[i] = values[i - 1]
    }
    this.sampleOpValues = values
  }

  /** Предъявляет последний шаг завершённого сэмпла (FF оставляет панель на
   *  update — ревью 2026-12-15, экрана эпохи нет); цепочка исчерпана —
   *  следующий advance() бесшовно стартует следующую эпоху. Запись —
   *  собственного слота sampleStepRecords (единый источник с drill, план
   *  4.1-20); fallback — прежний rebuild из курсора (слот пуст — не должен).
   */
  private presentCompletedSample(): void {
    const steps = this.scenario.render.steps
    const last = steps[steps.length - 1]!
    const sourceOp = last.ops[last.ops.length - 1] ?? this.scenario.ops.length - 1
    const slot = steps.length - 1
    this.currentRecord = this.sampleStepRecords[slot] ?? buildStepPresentation(this.cursor, last, slot, sourceOp, this.scenario)
    this.stepIndex = steps.length
    this.lastSourceOp = sourceOp
  }

  /** Fast-forward эпохи: весь остаток пакетно и сводка эпохи (бесшовно —
   *  панель остаётся на последнем шаге; экрана эпохи нет, ревью 2026-12-15). */
  runEpoch(): void {
    if (this.stepIndex >= this.stepsCount) return
    this.flushRestOfEpoch()
    this.presentCompletedSample()
    this.drill = null
    this.finalizeEpoch()
    this.version += 1
    this.emit()
  }

  /** Тихий прыжок «Следующий пример» (D-64 п.7): FF остатка сэмпла (веса и
   *  лосс-точки — как пошагово) + курсор на первый шаг следующего примера.
   *  На границе эпохи — добивание сэмпла, сводка и бесшовный старт следующей
   *  (экрана эпохи нет, ревью 2026-12-15). */
  nextSampleStart(): void {
    if (this.stepIndex >= this.stepsCount) {
      this.startNextEpoch()
      return
    }
    while (!this.cursor.done) this.execOp(false)
    this.backfillHopValues()
    if (this.sampleIndex + 1 >= this.sampleCount) {
      this.recording = true
      this.presentCompletedSample()
      this.finalizeEpoch()
      this.startNextEpoch()
      return
    }
    this.recording = true
    this.sampleIndex += 1
    this.cursor = this.newCursor(this.sampleIndex)
    this.stepIndex = 0
    this.lastSourceOp = 0
    this.currentRecord = null
    this.sampleOpValues = []
    this.sampleStepRecords = []
    this.drill = null
    this.version += 1
    this.emit()
  }

  /** Тихий прыжок «Следующая эпоха» (D-64 п.7): FF остатка сэмпла и всех
   *  оставшихся сэмплов (flushRestOfEpoch — тот же код, что runEpoch),
   *  сводка эпохи (лосс-чарт непрерывен), затем бесшовный старт эпохи N+1. */
  nextEpochStart(): void {
    if (this.stepIndex >= this.stepsCount) {
      this.startNextEpoch()
      return
    }
    this.flushRestOfEpoch()
    this.presentCompletedSample()
    this.finalizeEpoch()
    this.startNextEpoch()
  }

  /** Граница сэмпла/эпохи после исполнения шага презентации. */
  private afterStepBoundary(): void {
    if (this.stepIndex < this.stepsCount) return
    const next = this.sampleIndex + 1
    if (next >= this.sampleCount) {
      // конец эпохи — бесшовно: сводка пишется, экрана нет
      this.finalizeEpoch()
    } else {
      this.sampleIndex = next
      this.cursor = this.newCursor(next)
      this.stepIndex = 0
      this.lastSourceOp = 0
      this.sampleOpValues = []
      this.sampleStepRecords = []
    }
  }

  /** Сводка эпохи (данные лосс-чарта; бесшовно — без экрана). */
  private finalizeEpoch(): void {
    const points = this.epochLossPoints
    this.completedEpochs = [
      ...this.completedEpochs,
      {
        runId: this.runId,
        epoch: this.epoch,
        lossBefore: points[0]!,
        lossAfter: points[points.length - 1]!,
      },
    ]
  }

  /** Бесшовный старт следующей эпохи: счётчик +1, курсор и цепочка шагов —
   *  на начало (ревью 2026-12-15, экран эпохи удалён). */
  private startNextEpoch(): void {
    this.epoch += 1
    this.sampleIndex = 0
    this.cursor = this.newCursor(0)
    this.stepIndex = 0
    this.lastSourceOp = 0
    this.epochLossPoints = []
    this.currentRecord = null
    this.sampleOpValues = []
    this.sampleStepRecords = []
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
    this.stepIndex = 0
    this.lastSourceOp = 0
    this.cursor = this.newCursor(0)
    this.currentRecord = null
    this.epochLossPoints = []
    this.sampleOpValues = []
    this.sampleStepRecords = []
    this.appendStartRecord()
    this.drill = null
    this.version += 1
    this.emit()
  }

  /** Стартовая запись прогона: плоские стартовые константы (без чисел сэмпла). */
  private appendStartRecord(): void {
    this.sampleHistory = [
      ...this.sampleHistory,
      { kind: 'start', runId: this.runId, epoch: this.epoch, weights: flatWeights(this.model) },
    ]
  }

  /** Открывает drill (план 4.1-20): ref числа + владелец клика (source —
   *  drillTargetOf графа; ГЕЙТА ДОСТУПНОСТИ НЕТ — цель валидна всегда,
   *  ответ владельца 3). Без source — прежнее поведение (панельные символы,
   *  запись текущего шага). prefer 'input' (input-статья формулы, ревью
   *  CodeRabbit PR #5) — ref резолвится входом записи («до»). */
  openDrill(ref: string, source?: DrillSource, prefer?: 'input'): void {
    const drill: Drill = { kind: 'number', ref }
    if (source !== undefined) drill.source = source
    if (prefer !== undefined) drill.prefer = prefer
    this.drill = drill
    this.version += 1
    this.emit()
  }

  closeDrill(): void {
    this.drill = null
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
      // дублирования маппинга op→тензор. Значение пишется по ИНДЕКСУ ШАГА
      // презентации (ревью 2026-12-15): лента и гейты биндингов адресуются
      // шагами цепочки, не walked-опами.
      const record = buildStepRecord(cursor, op, this.scenario)
      const step = this.stepOfOp[op]!
      if (step >= 0) {
        const values = [...this.sampleOpValues]
        values[step] = firstOpValue(record)
        this.sampleOpValues = values
        // замороженная ПРЕЗЕНТАЦИОННАЯ запись слота шага (план 4.1-20):
        // обёртка НАД эталонной записью (числа не пересчитываются) — единый
        // источник ленты, панели и drill в обоих режимах (R3). Много-опные
        // шаги перезаписываются — слот держит последнюю опы (sourceOp).
        const records = [...this.sampleStepRecords]
        records[step] = buildStepPresentationFromRecord(record, this.scenario.render.steps[step]!, step, this.scenario)
        this.sampleStepRecords = records
      }
      if (this.recording) this.currentRecord = record
    })
  }
}
