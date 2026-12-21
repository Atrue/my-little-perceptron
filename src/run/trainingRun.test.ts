import { beforeEach, describe, expect, it } from 'vitest'
import { TrainingRun } from './trainingRun'
import { flatWeights } from './stepRecords'
import { isSampleRecord, type HistoryRecord, type SampleRecord, type StartRecord } from './types'
import { LESSON1_SCENARIO, LESSON2_SCENARIO, SPIRAL_SCENARIO } from './scenario'
import { ETALON_LESSON1_SAMPLE_1 } from './etalon-constants'

/**
 * Корень прогона (R3/R4): курсор (эпоха/пример/шаг), границы сэмпла и эпохи,
 * детерминированный reset, сброс drill при смене шага, лосс-точки.
 *
 * Носитель механики прогона — урок 2 «Плоскость» (2 входа, identity + MSE,
 * 9 сэмплов; числа первого сэмпла — из данных спека: ŷ = −3, L = 64); bce —
 * спираль (план 04-06, D-54). Спек пинится явно: прогон всегда строится
 * по переданному спеку.
 *
 * Ревью владельца 2026-12-15 (блок 1) — «шаг = вызов в описании модели»:
 * клик «Шаг» исполняет ровно один шаг цепочки spec.render.steps (8 шагов
 * у уроков 1–2; hop-шаги движок не вызывают; лосс исполняется молча в клике
 * «∂» — его значение живёт в лосс-точках/графике). Границы прогона
 * бесшовны: экрана эпохи нет — панель остаётся на update, следующий «Шаг»
 * ведёт в следующую эпоху. Вердикт (correct/accuracy) удалён.
 *
 * Инвариант R3: advance()×N === runEpoch() (веса и лосс-точки идентичны).
 * 01.2-02: reset() — перезапуск прогона, а не стирание сессии; каждый тест
 * работает с НОВЫМ экземпляром TrainingRun (reload = честный сброс).
 */

const SPEC = LESSON2_SCENARIO
const SAMPLE_COUNT = SPEC.samples.length
/** Лосс первого сэмпла на стартовых весах: (ŷ − y)² = (−3 − (−11))² = 64. */
const FIRST_LOSS = 64
/** Кликов «Шаг» на сэмпл = длина цепочки презентации (ревью 2026-12-15). */
const STEPS = SPEC.render.steps.length

/** Плоская строка W1 спека (матрица [[w₁, w₂]] → [w₁, w₂]). */
const START_W1 = [...(SPEC.startWeights.w1 as number[]).flat()]
const START_FLAT = [...START_W1, ...(SPEC.startWeights.b1 as number[])]
/** Плоских весов урока 2: W1[0,0], W1[0,1], b1[0]. */
const WEIGHT_COUNT = START_FLAT.length

/** Плоские веса живой модели (layer-major: W1, b1). */
function flatModelWeights(): number[] {
  return [...flatWeights(run.model)]
}

/** Свежий прогон на каждый тест — сессия без истории (семантика reload). */
let run: TrainingRun

beforeEach(() => {
  run = new TrainingRun(SPEC)
})

/** Запись сэмпла или throw (type-narrowing для ассертов). */
function asSample(rec: HistoryRecord): SampleRecord {
  if (!isSampleRecord(rec)) throw new Error(`ожидалась запись сэмпла, получена ${rec.kind}`)
  return rec
}

/** Стартовая запись или throw. */
function asStart(rec: HistoryRecord): StartRecord {
  if (isSampleRecord(rec)) throw new Error('ожидалась стартовая запись прогона')
  return rec
}

describe('TrainingRun: курсор прогона', () => {
  it('старт: эпоха 1, пример 1, шаг 1, записи ещё нет', () => {
    expect(run.epoch).toBe(1)
    expect(run.sampleIndex).toBe(0)
    expect(run.stepInSample).toBe(1)
    expect(run.currentRecord).toBeNull()
  })

  it('advance() исполняет шаг цепочки и двигает индикатор (клик = вызов в описании модели, ревью 2026-12-15)', () => {
    run.advance()
    expect(run.stepInSample).toBe(2)
    expect(run.currentRecord?.op).toBe('matvec')
    // z = W·x = 2·(−1) + 1·(−1) = −3
    expect(run.currentRecord?.outputs.values).toEqual([-3])
    run.advance()
    expect(run.stepInSample).toBe(3)
    expect(run.currentRecord?.op).toBe('add')
  })

  it('пересекает границу сэмпла: вся цепочка сэмпла (9 кликов) → пример 2, шаг 1', () => {
    for (let i = 0; i < STEPS; i++) run.advance()
    expect(run.epoch).toBe(1)
    expect(run.sampleIndex).toBe(1)
    expect(run.stepInSample).toBe(1)
    // последняя запись — sgd; следующий шаг — уже нового сэмпла
    expect(run.currentRecord?.op).toBe('sgd')
  })

  it('reset() возвращает детерминированный старт: стартовые веса, чистая текущая эпоха, шаг 1', () => {
    for (let i = 0; i < 20; i++) run.advance()
    run.reset()
    expect(run.epoch).toBe(1)
    expect(run.sampleIndex).toBe(0)
    expect(run.stepInSample).toBe(1)
    expect(run.currentRecord).toBeNull()
    expect(run.epochLossPoints).toHaveLength(0)
    expect(Array.from(run.model.weights[0]!.data)).toEqual(START_W1)
  })

  it('смена шага сбрасывает drill', () => {
    run.advance()
    run.openDrill('ŷ')
    expect(run.drill).not.toBeNull()
    run.advance()
    expect(run.drill).toBeNull()
  })

  it('лосс исполняется молча в клике «∂» (s4 = mse + mse-grad): лосс-точка записана, предъявлен mse-grad; «∂» — последний forward-шаг (канон 2026-12-18)', () => {
    for (let i = 0; i < 3; i++) run.advance()
    expect(run.epochLossPoints, 'клики 1–3 — forward без лосс-точки').toHaveLength(0)
    // клик 4 «∂»: лосс-опа исполняется тихо, предъявляется mse-grad
    run.advance()
    expect(run.epochLossPoints).toHaveLength(1)
    expect(run.epochLossPoints[0]).toBe(FIRST_LOSS)
    expect(run.currentRecord?.op, 'предъявлена mse-grad (лосс молча)').toBe('mse-grad')
    expect(run.currentRecord?.phase, '«∂» — ВСЁ ЕЩЁ ПРЯМОЙ ПРОХОД (канон владельца 2026-12-18)').toBe('forward')
    expect(run.stepInSample, 'после «∂» индикатор на hop-приходе (s5)').toBe(5)
  })

  it('hop-шаги движок не вызывают: s3 (copy ŷ) не двигает лосс-точки и читает шаг-источник', () => {
    run.advance()
    run.advance()
    const weightsAfterAdd = flatModelWeights()
    run.advance()
    expect(run.currentRecord?.op, 'hop предъявляет запись шага-источника (add)').toBe('add')
    expect(flatModelWeights(), 'hop не исполняет оп движка').toEqual(weightsAfterAdd)
    expect(run.epochLossPoints).toHaveLength(0)
  })

  it('подписка: advance() будит слушателей, отписка снимает', () => {
    let fires = 0
    const unsubscribe = run.subscribe(() => {
      fires += 1
    })
    run.advance()
    expect(fires).toBe(1)
    unsubscribe()
    run.advance()
    expect(fires).toBe(1)
  })
})

describe('TrainingRun: эпохи и fast-forward (R3)', () => {
  it('runEpoch() досчитывает эпоху бесшовно: лосс-точки всех сэмплов, сводка, панель на последнем шаге (экрана нет)', () => {
    run.runEpoch()
    expect(run.epoch).toBe(1)
    expect(run.epochLossPoints).toHaveLength(SAMPLE_COUNT)
    // первый сэмпл — MSE вывода движка на стартовых весах
    expect(run.epochLossPoints[0]).toBe(FIRST_LOSS)
    // сводка эпохи: L до = первая точка, L после = последняя
    expect(run.completedEpochs).toHaveLength(1)
    const summary = run.completedEpochs[0]!
    expect(summary.epoch).toBe(1)
    expect(summary.lossBefore).toBe(run.epochLossPoints[0])
    expect(summary.lossAfter).toBe(run.epochLossPoints[SAMPLE_COUNT - 1])
    // панель остаётся на update завершённого сэмпла (бесшовная граница)
    expect(run.stepInSample).toBe(STEPS)
    expect(run.currentRecord?.op).toBe('sgd')
  })

  it('advance() после завершённой эпохи открывает следующую бесшовно (счётчик +1, курсор на первом шаге)', () => {
    run.runEpoch()
    run.advance()
    expect(run.epoch).toBe(2)
    expect(run.sampleIndex).toBe(0)
    expect(run.stepInSample).toBe(1)
    expect(run.epochLossPoints).toHaveLength(0)
    // обучение продолжается: эпохи бесконечны
    run.advance()
    expect(run.stepInSample).toBe(2)
  })

  it('инвариант: прогон эпохи по-шагово и runEpoch() дают идентичные веса и лосс-точки', () => {
    for (let i = 0; i < SAMPLE_COUNT * STEPS; i++) run.advance()
    const stepwiseWeights = flatModelWeights()
    const stepwisePoints = [...run.epochLossPoints]
    const stepwiseSummary = run.completedEpochs[0]

    run.reset()
    run.runEpoch()
    expect(flatModelWeights()).toEqual(stepwiseWeights)
    expect([...run.epochLossPoints]).toEqual(stepwisePoints)
    // сводки вычислительно идентичны; runId различен — reset перезапустил
    // прогон, сводка stepwise осталась в истории сессии (ревью PR #5)
    const ffSummary = run.completedEpochs.at(-1)!
    expect(ffSummary.epoch).toBe(stepwiseSummary!.epoch)
    expect(ffSummary.lossBefore).toBe(stepwiseSummary!.lossBefore)
    expect(ffSummary.lossAfter).toBe(stepwiseSummary!.lossAfter)
    expect(ffSummary.runId).toBe(2)
    expect(stepwiseSummary!.runId).toBe(1)
    // веса границы эпохи 1 = последняя запись сэмпла истории (per-sample срез)
    const boundary = run.sampleHistory.filter(isSampleRecord).at(-1)!
    expect([...boundary.weights]).toEqual(stepwiseWeights)
  })

  it('пошаговое завершение эпохи бесшовно: сводка записана, панель на update, эпоха ещё не двинулась', () => {
    for (let i = 0; i < SAMPLE_COUNT * STEPS; i++) run.advance()
    expect(run.epoch).toBe(1)
    expect(run.sampleIndex).toBe(SAMPLE_COUNT - 1)
    expect(run.stepInSample).toBe(STEPS)
    expect(run.completedEpochs).toHaveLength(1)
    expect(run.currentRecord?.op).toBe('sgd')
  })

  it('sampleCompleted — устойчив только на границе эпохи: последний клик сэмпла внутри эпохи сразу переключает ленту (ревью CodeRabbit PR #5)', () => {
    expect(run.sampleCompleted, 'старт — сэмпл не завершён').toBe(false)
    for (let i = 0; i < SAMPLE_COUNT * STEPS - 1; i++) run.advance()
    expect(run.sampleCompleted, 'сэмпл не завершён — false').toBe(false)
    run.advance()
    expect(run.sampleCompleted, 'конец эпохи: шаги кончились, лента ещё с значениями').toBe(true)
    expect(run.sampleOpValues, 'значения ленты на месте (последняя пилюля может показать update)').toHaveLength(STEPS)
    run.advance()
    expect(run.sampleCompleted, 'бесшовный старт эпохи 2 — false').toBe(false)
    expect(run.sampleOpValues).toHaveLength(0)
  })

  it('reset() после завершённой эпохи: стартовые константы, текущая эпоха чиста, история сессии живёт', () => {
    run.runEpoch()
    run.reset()
    expect(run.epoch).toBe(1)
    expect(run.stepInSample).toBe(1)
    expect(run.epochLossPoints).toHaveLength(0)
    // перезапуск прогона, не стирание сессии (01.2-02, пункт 6 ТЗ)
    expect(run.completedEpochs).toHaveLength(1)
    expect(run.runId).toBe(2)
    expect(run.sampleHistory).toHaveLength(1 + SAMPLE_COUNT + 1)
    expect(flatModelWeights()).toEqual(START_FLAT)
  })

  it('сводки эпох несут runId: сводка прошлого прогона отличима после Reset — не подпадает под LOSS-метрику текущего (ревью CodeRabbit PR #5)', () => {
    run.runEpoch()
    expect(run.completedEpochs[0]!.runId, 'сводка — текущий прогон 1').toBe(1)
    run.reset()
    expect(run.completedEpochs[0]!.runId, 'сводка осталась в истории сессии').toBe(1)
    expect(run.runId, 'прогон перезапущен').toBe(2)
    run.runEpoch()
    expect(run.completedEpochs).toHaveLength(2)
    expect(run.completedEpochs[1]!.runId, 'новая сводка — прогон 2').toBe(2)
    // LOSS-метрика App: fallback смотрит только runId === 2
    const currentRunSummaries = run.completedEpochs.filter((s) => s.runId === run.runId)
    expect(currentRunSummaries).toHaveLength(1)
    expect(currentRunSummaries[0]!.lossAfter).toBe(run.epochLossPoints.at(-1)!)
  })

  it('FF с середины эпохи досчитывает только остаток: результат идентичен чистому прогону', () => {
    // чистая пошаговая эпоха 1 — эталон весов
    for (let i = 0; i < SAMPLE_COUNT * STEPS; i++) run.advance()
    const stepwiseWeights = flatModelWeights()
    // смешанный путь: сэмпл 1 полностью + 2 клика сэмпла 2 пошагово, остаток — FF
    run.reset()
    for (let i = 0; i < STEPS + 2; i++) run.advance()
    expect(run.stepInSample, 'после 2 кликов сэмпла 2 (matvec, add) — 3-й шаг следующий').toBe(3)
    run.runEpoch()
    expect(run.epochLossPoints).toHaveLength(SAMPLE_COUNT)
    expect(flatModelWeights()).toEqual(stepwiseWeights)
  })

  describe('TrainingRun: stepInSample — клик = шаг цепочки (канон владельца 2026-12-18)', () => {
    it('последовательность позиций 1 → … → 9; кликов «Шаг» на сэмпл = 9', () => {
      const seq: number[] = []
      for (let i = 0; i < STEPS; i++) {
        seq.push(run.stepInSample)
        run.advance()
      }
      expect(seq, 'индикатор = номер следующего шага цепочки (hop-шаги — полноценные клики)').toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
      expect(run.sampleIndex, '9 кликов = весь сэмпл — курсор на примере 2').toBe(1)
      expect(run.stepInSample).toBe(1)
    })

    it('последовательность предъявляемых оп: matvec, add, hop(add), mse-grad, hop(mse-grad), add-grad, веер(matvec-grad), hop(приход), sgd', () => {
      const ops: (string | undefined)[] = []
      for (let i = 0; i < STEPS; i++) {
        run.advance()
        ops.push(run.currentRecord?.op)
      }
      expect(ops).toEqual([
        'matvec',
        'add',
        'add', // hop copy('ŷ')
        'mse-grad', // «∂» — последний forward-шаг, лосс молча
        'mse-grad', // hop приход на ŷ
        'add-grad',
        'matvec-grad', // веер «·»+b₁
        'matvec-grad', // hop прихода ∂w₁,₁/∂x
        'sgd',
      ])
    })

    it('фазы предъявляемых шагов ⊆ {forward, backward, update} — «loss» недостижима', () => {
      const phases = new Set<string>()
      for (let i = 0; i < SAMPLE_COUNT * STEPS; i++) {
        run.advance()
        if (run.currentRecord !== null) phases.add(run.currentRecord.phase)
      }
      expect([...phases].sort()).toEqual(['backward', 'forward', 'update'])
    })

    it('на завершённом сэмпле индикатор = STEPS (9) — панель остаётся на update', () => {
      for (let i = 0; i < SAMPLE_COUNT * STEPS; i++) run.advance()
      expect(run.stepInSample).toBe(STEPS)
    })
  })

  describe('TrainingRun: тихие прыжки nextSampleStart/nextEpochStart (D-64 п.7 — база футера плана 05)', () => {
    it('(а) nextSampleStart с середины сэмпла: остаток исполнен тихо — запись сэмпла в истории, лосс-точка записана, курсор на примере 2 позиции 1, currentRecord === null', () => {
      run.advance()
      run.advance()
      run.nextSampleStart()
      const rec = asSample(run.sampleHistory.at(-1)!)
      expect(rec.sampleIndex, 'остаток сэмпла 1 исполнен — запись истории на границе').toBe(0)
      expect(rec.loss).toBe(FIRST_LOSS)
      expect(run.epochLossPoints, 'лосс-точка записана в любом режиме (execOp)').toHaveLength(1)
      expect(run.sampleIndex).toBe(1)
      expect(run.stepInSample).toBe(1)
      expect(run.currentRecord, 'тихий прыжок ничего не предъявляет').toBeNull()
    })

    it('(б) nextEpochStart: FF остатка эпохи — сводка эпохи как у runEpoch, бесшовная эпоха 2, пример 1, позиция 1', () => {
      run.advance()
      run.nextEpochStart()
      expect(run.completedEpochs, 'завершённая эпоха попала в completedEpochs').toHaveLength(1)
      expect(run.completedEpochs[0]!.epoch).toBe(1)
      expect(run.epoch).toBe(2)
      expect(run.sampleIndex).toBe(0)
      expect(run.stepInSample).toBe(1)
      expect(run.currentRecord).toBeNull()
      expect(run.epochLossPoints).toHaveLength(0)
    })

    it('(в) эквивалентность: nextEpochStart и runEpoch→advance дают бит-идентичные веса, сводку и историю сессии', () => {
      const jumped = new TrainingRun(SPEC)
      jumped.advance()
      jumped.nextEpochStart()

      const ff = new TrainingRun(SPEC)
      ff.advance()
      ff.runEpoch()
      // завершённая эпоха → следующая эпоха
      ff.advance()

      expect(jumped.epoch).toBe(ff.epoch)
      expect(jumped.sampleIndex).toBe(ff.sampleIndex)
      expect(jumped.stepInSample).toBe(ff.stepInSample)
      expect(flatWeights(jumped.model), 'веса бит-идентичны (один код исполнения)').toEqual(flatWeights(ff.model))
      expect(jumped.completedEpochs).toEqual(ff.completedEpochs)
      expect(jumped.sampleHistory).toEqual(ff.sampleHistory)
    })
  })

  describe('TrainingRun: границы прогона на пределах эпохи (UAT 2026-12-03 №9 — прыжки продолжают прогон)', () => {
    it('(а) nextSampleStart на ПОСЛЕДНЕМ сэмпле: тихое добивание сэмпла → сводка эпохи ровно +1, эпоха 2 пример 1', () => {
      for (let i = 0; i < (SAMPLE_COUNT - 1) * STEPS; i++) run.advance()
      expect(run.sampleIndex).toBe(SAMPLE_COUNT - 1)
      const summariesBefore = run.completedEpochs.length
      run.nextSampleStart()
      expect(run.epoch).toBe(2)
      expect(run.sampleIndex, 'пример 1 эпохи N+1').toBe(0)
      expect(run.stepInSample, 'курсор на первом шаге').toBe(1)
      expect(run.currentRecord, 'тихий прыжок ничего не предъявляет').toBeNull()
      expect(run.completedEpochs, 'ровно ОДНА новая сводка завершённой эпохи').toHaveLength(summariesBefore + 1)
      expect(run.completedEpochs[0]!.epoch).toBe(1)
      expect(run.epochLossPoints, 'лосс-точки новой эпохи чисты').toHaveLength(0)
      expect(asSample(run.sampleHistory.at(-1)!).sampleIndex, 'последняя запись истории — последний сэмпл эпохи 1').toBe(SAMPLE_COUNT - 1)
    })

    it('(б) nextSampleStart на завершённой эпохе: мост к эпохе N+1 — сводка не дублируется', () => {
      for (let i = 0; i < SAMPLE_COUNT * STEPS; i++) run.advance()
      expect(run.completedEpochs).toHaveLength(1)
      run.nextSampleStart()
      expect(run.epoch).toBe(2)
      expect(run.sampleIndex).toBe(0)
      expect(run.stepInSample).toBe(1)
      expect(run.completedEpochs, 'сводка уже закрыта — дубля нет').toHaveLength(1)
    })

    it('(в) nextEpochStart на завершённой эпохе: сводка уже закрыта — ровно одна запись в completedEpochs', () => {
      for (let i = 0; i < SAMPLE_COUNT * STEPS; i++) run.advance()
      run.nextEpochStart()
      expect(run.epoch).toBe(2)
      expect(run.sampleIndex).toBe(0)
      expect(run.completedEpochs, 'повторный finalize НЕ задваивает сводку').toHaveLength(1)
    })

    it('(г) бит-эквивалентность на новой границе: тихий прыжок последнего сэмпла == пошаговое добивание эпохи + мост advance', () => {
      const jumped = new TrainingRun(SPEC)
      for (let i = 0; i < (SAMPLE_COUNT - 1) * STEPS; i++) jumped.advance()
      jumped.nextSampleStart()

      const stepwise = new TrainingRun(SPEC)
      for (let i = 0; i < SAMPLE_COUNT * STEPS; i++) stepwise.advance()
      // мост с завершённой эпохи → эпоха 2 пример 1 позиция 1
      stepwise.advance()

      expect(jumped.epoch).toBe(stepwise.epoch)
      expect(jumped.sampleIndex).toBe(stepwise.sampleIndex)
      expect(flatWeights(jumped.model), 'веса бит-идентичны («пошагово = fast-forward» на границе эпохи)').toEqual(flatWeights(stepwise.model))
      expect(jumped.completedEpochs, 'сводка эпохи идентична').toEqual(stepwise.completedEpochs)
      expect(jumped.sampleHistory, 'история сессии идентична').toEqual(stepwise.sampleHistory)
    })
  })
})

describe('TrainingRun: SampleRecord-история сессии (01.2-02)', () => {
  it('(а) полная эпоха: стартовая запись + по одной записи на каждый сэмпл', () => {
    run.runEpoch()
    expect(run.sampleHistory).toHaveLength(1 + SAMPLE_COUNT)
    const start = asStart(run.sampleHistory[0]!)
    expect(start.runId).toBe(1)
    expect(start.epoch).toBe(1)
    expect(start.weights).toEqual(START_FLAT)
    for (let i = 0; i < SAMPLE_COUNT; i++) {
      const rec = asSample(run.sampleHistory[i + 1]!)
      expect(rec.runId).toBe(1)
      expect(rec.epoch).toBe(1)
      expect(rec.sampleIndex).toBe(i)
      expect([...rec.x]).toEqual([...SPEC.samples[i]!.x])
      expect(rec.y).toBe(SPEC.samples[i]!.y)
      expect(Number.isFinite(rec.yhat)).toBe(true)
      expect(Number.isFinite(rec.loss)).toBe(true)
      expect(rec.loss).toBe(run.epochLossPoints[i])
      expect(rec.weights).toHaveLength(WEIGHT_COUNT)
      for (const w of rec.weights) expect(Number.isFinite(w)).toBe(true)
    }
    // первый сэмпл — MSE движка на стартовых весах; последний sgd сдвинул веса
    expect(asSample(run.sampleHistory[1]!).loss).toBe(FIRST_LOSS)
    expect(asSample(run.sampleHistory[SAMPLE_COUNT]!).weights).not.toEqual(START_FLAT)
  })

  it('(б) reset — перезапуск прогона: история живёт, runId+1, стартовые константы, шаг 1', () => {
    run.runEpoch()
    run.reset()
    expect(run.runId).toBe(2)
    expect(run.stepInSample).toBe(1)
    expect(run.sampleIndex).toBe(0)
    expect(run.currentRecord).toBeNull()
    expect(run.epochLossPoints).toHaveLength(0)
    expect(flatModelWeights()).toEqual(START_FLAT)
    // сводки завершённых эпох и история сессии живут до reload (пункт 6 ТЗ)
    expect(run.completedEpochs).toHaveLength(1)
    expect(run.sampleHistory).toHaveLength(1 + SAMPLE_COUNT + 1)
    const start2 = asStart(run.sampleHistory[1 + SAMPLE_COUNT]!)
    expect(start2.runId).toBe(2)
    expect(start2.epoch).toBe(1)
    expect(start2.weights).toEqual(START_FLAT)
    // обучение продолжает копить историю: эпоха 1 прогона 2 дописывается
    run.runEpoch()
    expect(run.sampleHistory).toHaveLength(1 + SAMPLE_COUNT * 2 + 1)
    expect(run.completedEpochs).toHaveLength(2)
  })

  it('(в) инвариант R3 на истории: две эпохи пошагово и FF — идентичные sampleHistory', () => {
    const stepwise = new TrainingRun(SPEC)
    for (let e = 0; e < 2; e++) {
      for (let i = 0; i < SAMPLE_COUNT * STEPS; i++) stepwise.advance()
      // завершённая эпоха → следующая эпоха
      stepwise.advance()
    }
    const ff = new TrainingRun(SPEC)
    for (let e = 0; e < 2; e++) {
      ff.runEpoch()
      ff.advance()
    }
    expect(ff.sampleHistory).toEqual(stepwise.sampleHistory)
  })

  it('(г) лосс-точки шагов презентации согласованы с FF: числа пилюль идентичны в обоих режимах', () => {
    const stepwise = new TrainingRun(SPEC)
    for (let i = 0; i < STEPS; i++) stepwise.advance()
    const stepwiseValues = [...stepwise.sampleOpValues]
    const ff = new TrainingRun(SPEC)
    ff.nextSampleStart()
    // FF записал те же числа по шагам цепочки (бэктол hop-шагов)
    ff.reset()
    for (let i = 0; i < STEPS; i++) ff.advance()
    // после полного шага-по-шагам сэмпла 1 значения совпадают с пошаговым прогоном
    expect(stepwiseValues).toEqual(stepwise.sampleOpValues)
    expect(ff.sampleOpValues).toEqual(stepwise.sampleOpValues)
  })
})

describe('TrainingRun: sampleStepRecords — замороженные записи шагов сэмпла (план 4.1-20)', () => {
  /** Носитель матрицы — урок 1: его эталон ETALON_LESSON1_SAMPLE_1. */
  const L1 = LESSON1_SCENARIO
  const L1_STEPS = L1.render.steps.length

  /** op-источник каждого слота цепочки (механика advance: op-шаг — последняя
   *  опа шага, hop — последняя исполненная до него). */
  function expectedSourceOps(spec: typeof L1): string[] {
    const out: string[] = []
    let prev = -1
    for (const step of spec.render.steps) {
      if (step.ops.length > 0) prev = step.ops[step.ops.length - 1]!
      out.push(spec.ops[prev]!.op)
    }
    return out
  }

  /** Ключевое число эталон-шага — тот же предикат, что firstOpValue (sgd — «после»). */
  function etalonKey(step: (typeof ETALON_LESSON1_SAMPLE_1)[number]): number {
    const flat = Array.isArray(step.outputs[0]) ? (step.outputs as number[][]).flat() : (step.outputs as number[])
    return step.op === 'sgd' ? flat[flat.length - 1]! : flat[0]!
  }

  /** Слот цепочки → индекс эталон-опы (hop-слоты — запись шага-источника). */
  const L1_SLOT_ETA = expectedSourceOps(L1).map((op) => ETALON_LESSON1_SAMPLE_1.findIndex((e) => e.op === op))

  function flatOutputs(rec: { outputs: { values: number[] | number[][] } }): number[] {
    return Array.isArray(rec.outputs.values[0]) ? (rec.outputs.values as number[][]).flat() : (rec.outputs.values as number[])
  }

  it('записи слотов заморожены в пределах сэмпла: op = источнику, число = эталону (9-й клик уже пересекает границу — полная выборка на FF-пути)', () => {
    const l1 = new TrainingRun(L1)
    for (let i = 0; i < L1_STEPS - 1; i++) l1.advance()
    expect(l1.sampleStepRecords).toHaveLength(L1_STEPS - 1)
    const sourceOps = expectedSourceOps(L1)
    for (let i = 0; i < L1_STEPS - 1; i++) {
      const rec = l1.sampleStepRecords[i]
      expect(rec, `слот ${String(i)} исполнен`).not.toBeNull()
      expect(rec!.op, `слот ${String(i)} — запись шага-источника`).toBe(sourceOps[i])
      const etaIdx = L1_SLOT_ETA[i]!
      expect(etaIdx, `слот ${String(i)} — эталон найден`).toBeGreaterThanOrEqual(0)
      expect(flatOutputs(rec!), `ключевое число слота ${String(i)} = эталону`).toContain(etalonKey(ETALON_LESSON1_SAMPLE_1[etaIdx]!))
    }
    // последний слот (update) предъявлен панелью после 9-го клика — его запись
    // несёт эталонное «после» sgd, хотя слоты нового сэмпла уже чисты
    l1.advance()
    expect(l1.currentRecord?.op).toBe('sgd')
    expect(flatOutputs(l1.currentRecord!)).toContain(etalonKey(ETALON_LESSON1_SAMPLE_1[ETALON_LESSON1_SAMPLE_1.length - 1]!))
  })

  it('презентационная обёртка: index/phase/formula/formulas/narrative — из meta шага (числа записи не пересчитаны)', () => {
    const l1 = new TrainingRun(L1)
    for (let i = 0; i < L1_STEPS - 1; i++) l1.advance()
    const steps = L1.render.steps
    for (let i = 0; i < L1_STEPS - 1; i++) {
      const rec = l1.sampleStepRecords[i]!
      expect(rec.index).toBe(i)
      expect(rec.phase).toBe(steps[i]!.phase)
      expect(rec.formula).toBe(steps[i]!.formula)
      expect(rec.formulas).toEqual(steps[i]!.formulas)
      expect(rec.narrative.ru).toBe(steps[i]!.narrative)
    }
  })

  it('resultSym: hop-copy s3 резолвит drill-реф ŷ в собственном шаге (override outputs.sym, числа эталона не тронуты)', () => {
    const l1 = new TrainingRun(L1)
    for (let i = 0; i < 3; i++) l1.advance()
    const rec = l1.sampleStepRecords[2]!
    expect(rec.op, 'запись-источник — add').toBe('add')
    expect(rec.outputs.sym, 'resultSym переименовал sym результата').toBe('ŷ')
    expect(rec.outputs.values, 'число — эталон add (ŷ = 1)').toEqual([(ETALON_LESSON1_SAMPLE_1[1]!.outputs as number[])[0]])
    expect(rec.inputs.some((i) => i.sym === 'z'), 'реф источника живёт во входах записи').toBe(true)
  })

  it('FF даёт ТЕ ЖЕ записи, что пошагово (R3): полная эпоха advance×(10·9) vs runEpoch — записи и числа бит-идентичны', () => {
    const stepwise = new TrainingRun(L1)
    for (let i = 0; i < L1.samples.length * L1_STEPS; i++) stepwise.advance()
    const ff = new TrainingRun(L1)
    ff.runEpoch()
    expect(ff.sampleIndex).toBe(stepwise.sampleIndex)
    expect(ff.sampleStepRecords, 'записи завершённого сэмпла идентичны в обоих режимах').toEqual(stepwise.sampleStepRecords)
    expect(ff.sampleOpValues, 'числа ленты идентичны в обоих режимах').toEqual(stepwise.sampleOpValues)
    for (let i = 0; i < L1_STEPS; i++) {
      expect(ff.sampleStepRecords[i], `hop-слот ${String(i)} добит бэктолом записей`).not.toBeNull()
    }
  })

  it('сброс на границе сэмпла чистит записи: слоты нового сэмпла не исполнены («н/д»-режим drill)', () => {
    const l1 = new TrainingRun(L1)
    for (let i = 0; i < L1_STEPS - 1; i++) l1.advance()
    expect(l1.sampleStepRecords).toHaveLength(L1_STEPS - 1)
    l1.advance()
    expect(l1.sampleIndex).toBe(1)
    expect(l1.sampleStepRecords, 'граница сэмпла — записи нового сэмпла не исполнены').toHaveLength(0)
  })

  it('reset() чистит записи; на бесшовной границе эпохи слоты нового сэмпла снова «н/д» (история записи — до reload/границы)', () => {
    const l1 = new TrainingRun(L1)
    l1.advance()
    expect(l1.sampleStepRecords).toHaveLength(1)
    l1.reset()
    expect(l1.sampleStepRecords, 'reset — чистый лист').toHaveLength(0)
    for (let i = 0; i < L1.samples.length * L1_STEPS; i++) l1.advance()
    expect(l1.sampleStepRecords, 'завершённый сэмпл эпохи — записи живы').toHaveLength(L1_STEPS)
    l1.advance()
    expect(l1.sampleStepRecords, 'бесшовная эпоха 2 — слоты не исполнены').toHaveLength(0)
  })

  it('provenance входов — в ПРЕЗЕНТАЦИОННОЙ нумерации (ревью CodeRabbit PR #5): sgd ссылается на s7 (matvec-grad), не на walked-опу 6', () => {
    const l1 = new TrainingRun(L1)
    for (let i = 0; i < L1_STEPS; i++) l1.advance()
    const sgd = l1.currentRecord!
    expect(sgd.op, 'панель на update').toBe('sgd')
    const dW = sgd.inputs.find((io) => io.sym.startsWith('∂L/∂W'))!
    // walk-оп matvec-grad = 5 → строка канона «шаг 6»; презентационный
    // matvec-grad — s7 (веер), s6 — add-grad. Ожидаем 7.
    expect(dW.provenance, 'презентационный шаг matvec-grad').toBe('шаг 7 (matvec-grad)')
    // hop-шаг (s3 — приход ŷ над add) — тоже презентационная нумерация
    const l1b = new TrainingRun(L1)
    l1b.advance()
    l1b.advance()
    l1b.advance()
    const hop = l1b.sampleStepRecords[2]!
    expect(hop.formula, 's3 — приход ŷ').toBe('ŷ = z + b')
    for (const io of hop.inputs) {
      if (io.provenance !== undefined && io.provenance.startsWith('шаг ')) {
        const n = Number(/^шаг (\d+)/.exec(io.provenance)![1])
        expect(n, `${io.sym}: номер — шагу презентации ≤ ${String(L1_STEPS)}`).toBeLessThanOrEqual(L1_STEPS)
        expect(
          L1.render.steps.some((s) => s.ops.includes(n - 1)),
          'номер указывает на шаг презентации, исполняющий опу',
        ).toBe(true)
      }
    }
  })

  it('hop-копия НЕ переписывает provenance повторно (ревью CodeRabbit PR #5, второй заход): приход z2 спирали — «шаг 6 (matvec)», не «шаг 9»', () => {
    const spiral = new TrainingRun(SPIRAL_SCENARIO)
    for (let i = 0; i < 8; i++) spiral.advance()
    const arrival = spiral.sampleStepRecords[7]!
    expect(arrival.formula, 's8 — приход z2 (источник — add2)').toBe('z2 = z2 + b2')
    // запись add2 (s7) несёт «шаг 6 (matvec)» (walk 3 → s6); hop-копия
    // сохраняет её: повторная конвертация трактовала 6 как walk-оп 5
    // (tanh2 → s9) — источник становился чужим
    const prov = arrival.inputs.map((io) => io.provenance ?? '').filter((p) => p.startsWith('шаг '))
    expect(prov, 'provenance прихода — от add2').toContain('шаг 6 (matvec)')
    expect(prov.every((p) => !p.startsWith('шаг 9')), 'двойной конвертации нет').toBe(true)
  })
})
