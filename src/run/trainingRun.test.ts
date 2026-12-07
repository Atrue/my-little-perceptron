import { beforeEach, describe, expect, it } from 'vitest'
import { TrainingRun } from './trainingRun'
import { flatWeights } from './stepRecords'
import { isSampleRecord, type HistoryRecord, type SampleRecord, type StartRecord } from './types'
import { LESSON1_SCENARIO, LESSON2_SCENARIO, SPIRAL_SCENARIO } from './scenario'

/**
 * Корень прогона (R3/R4): курсор (эпоха/пример/шаг), границы сэмпла и эпохи,
 * детерминированный reset, сброс drill при смене операции, лосс-точки.
 *
 * Носитель механики прогона — урок 2 «Плоскость» (2 входа, identity + MSE,
 * 9 сэмплов × 6 оп walk / 6 кликов «Шаг»; числа первого сэмпла — из данных
 * спека: ŷ = −3, L = 64); bce-путь вердикта — спираль (план 04-06, D-54:
 * библиотека ровно трёх уроков). Спек пинится явно: прогон всегда строится
 * по переданному спеку.
 *
 * План 01.1-03: эпохи и fast-forward — runEpoch() исполняет остаток эпохи
 * пакетно (record:false), экран завершения эпохи открывается после последней
 * операции эпохи (в любом режиме) и продолжается следующей эпохой — бесконечно.
 * Инвариант: advance()×N === runEpoch() (веса и лосс-точки идентичны).
 *
 * 4.1-01 (D-64 п.7) + план 4.1-10 (UAT 2026-12-03 №7): каждая walked-опа —
 * один клик «Шаг» (лосс-шаг «до L» — полноценный шаг, механизм скрытых шагов
 * удалён); nextSampleStart/nextEpochStart — тихие прыжки на базе execOp(false).
 *
 * 01.2-02: reset() — перезапуск прогона, а не стирание сессии: sampleHistory
 * и completedEpochs живут до reload. Поэтому каждый тест работает с НОВЫМ
 * экземпляром TrainingRun (reload = честный сброс), а не синглтоном.
 */

const SPEC = LESSON2_SCENARIO
const OPS = SPEC.ops.length
const SAMPLE_COUNT = SPEC.samples.length
/** Лосс первого сэмпла на стартовых весах: (ŷ − y)² = (−3 − (−11))² = 64. */
const FIRST_LOSS = 64
/** Кликов «Шаг» на сэмпл = длина spec.ops (план 4.1-10, UAT 2026-12-03 №7:
 *  каждая walked-опа — один клик «Шаг», включая лосс-шаг «до L»). */
const VISIBLE_CLICKS = OPS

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

  it('advance() исполняет операцию движка и двигает шаг на 1 (каждая walked-опа — один клик, план 4.1-10)', () => {
    run.advance()
    expect(run.stepInSample).toBe(2)
    expect(run.currentRecord?.op).toBe('matvec')
    // z = W·x = 2·(−1) + 1·(−1) = −3
    expect(run.currentRecord?.outputs.values).toEqual([-3])
    run.advance()
    // индикатор = номер следующей опы: лосс-шаг (3-я) — полноценный шаг (UAT 2026-12-03 №7)
    expect(run.stepInSample).toBe(3)
    expect(run.currentRecord?.op).toBe('add')
  })

  it('пересекает границу сэмпла: 6 кликов (все опы сэмпла) → пример 2, шаг 1', () => {
    for (let i = 0; i < VISIBLE_CLICKS; i++) run.advance()
    expect(run.epoch).toBe(1)
    expect(run.sampleIndex).toBe(1)
    expect(run.stepInSample).toBe(1)
    // последняя запись — sgd; следующая операция уже нового сэмпла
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

  it('смена операции сбрасывает drill', () => {
    run.advance()
    run.openDrill('z')
    expect(run.drill).not.toBeNull()
    run.advance()
    expect(run.drill).toBeNull()
  })

  it('лосс-шаг — полноценный шаг: клик 3 исполняет mse движка и предъявляет его (UAT 2026-12-03 №7)', () => {
    for (let i = 0; i < 2; i++) run.advance()
    expect(run.epochLossPoints).toHaveLength(0)
    // клик 3: лосс-опа mse — шаг «до L»
    run.advance()
    expect(run.epochLossPoints).toHaveLength(1)
    expect(run.epochLossPoints[0]).toBe(FIRST_LOSS)
    expect(run.currentRecord?.op, 'предъявлена лосс-опа mse (шаг «до L»)').toBe('mse')
    expect(run.stepInSample, 'после лосс-шага индикатор на 4-й опе (mse-grad)').toBe(4)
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
  it('runEpoch() доводит прогон до экрана завершения эпохи и пишет лосс-точки всех сэмплов', () => {
    run.runEpoch()
    expect(run.screen).toBe('epoch-end')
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
    expect(summary.accuracy).toBeGreaterThanOrEqual(0)
    expect(summary.accuracy).toBeLessThanOrEqual(1)
  })

  it('advance() после экрана эпохи открывает следующую эпоху (счётчик +1, курсор на первой операции)', () => {
    run.runEpoch()
    run.advance()
    expect(run.screen).toBe('walkthrough')
    expect(run.epoch).toBe(2)
    expect(run.sampleIndex).toBe(0)
    expect(run.stepInSample).toBe(1)
    expect(run.epochLossPoints).toHaveLength(0)
    // обучение продолжается: эпохи бесконечны
    run.advance()
    expect(run.stepInSample).toBe(2)
  })

  it('инвариант: прогон эпохи по-операционно и runEpoch() дают идентичные веса и лосс-точки', () => {
    for (let i = 0; i < SAMPLE_COUNT * VISIBLE_CLICKS; i++) run.advance()
    const stepwiseWeights = flatModelWeights()
    const stepwisePoints = [...run.epochLossPoints]
    const stepwiseSummary = run.completedEpochs[0]

    run.reset()
    run.runEpoch()
    expect(flatModelWeights()).toEqual(stepwiseWeights)
    expect([...run.epochLossPoints]).toEqual(stepwisePoints)
    expect(run.completedEpochs.at(-1)).toEqual(stepwiseSummary)
    // веса границы эпохи 1 = последняя запись сэмпла истории (per-sample срез)
    const boundary = run.sampleHistory.filter(isSampleRecord).at(-1)!
    expect([...boundary.weights]).toEqual(stepwiseWeights)
  })

  it('пошаговое завершение эпохи открывает экран: 9 сэмплов × 5 кликов, счётчик эпохи ещё не двинулся', () => {
    for (let i = 0; i < SAMPLE_COUNT * VISIBLE_CLICKS; i++) run.advance()
    expect(run.screen).toBe('epoch-end')
    expect(run.epoch).toBe(1)
    expect(run.sampleIndex).toBe(SAMPLE_COUNT - 1)
    expect(run.stepInSample).toBe(OPS)
    expect(run.completedEpochs).toHaveLength(1)
  })

  it('reset() с экрана завершения эпохи: стартовые константы, текущая эпоха чиста, история сессии живёт', () => {
    run.runEpoch()
    expect(run.screen).toBe('epoch-end')
    run.reset()
    expect(run.screen).toBe('walkthrough')
    expect(run.epoch).toBe(1)
    expect(run.epochLossPoints).toHaveLength(0)
    // перезапуск прогона, не стирание сессии (01.2-02, пункт 6 ТЗ)
    expect(run.completedEpochs).toHaveLength(1)
    expect(run.runId).toBe(2)
    expect(run.sampleHistory).toHaveLength(1 + SAMPLE_COUNT + 1)
    expect(flatModelWeights()).toEqual(START_FLAT)
  })

  it('FF с середины эпохи досчитывает только остаток: результат идентичен чистому прогону', () => {
    // чистая пошаговая эпоха 1 — эталон весов
    for (let i = 0; i < SAMPLE_COUNT * VISIBLE_CLICKS; i++) run.advance()
    const stepwiseWeights = flatModelWeights()
    // смешанный путь: сэмпл 1 полностью + 2 клика сэмпла 2 пошагово, остаток — FF
    run.reset()
    for (let i = 0; i < VISIBLE_CLICKS + 2; i++) run.advance()
    expect(run.stepInSample, 'после 2 кликов сэмпла 2 (matvec, add) — 3-я опа следующая').toBe(3)
    run.runEpoch()
    expect(run.screen).toBe('epoch-end')
    expect(run.epochLossPoints).toHaveLength(SAMPLE_COUNT)
    expect(flatModelWeights()).toEqual(stepwiseWeights)
  })

  describe('TrainingRun: stepInSample — каждая walked-опа один клик (план 4.1-10, UAT 2026-12-03 №7)', () => {
    it('последовательность позиций 1 → 2 → 3 → 4 → 5 → 6; кликов «Шаг» на сэмпл = 6', () => {
      const seq: number[] = []
      for (let i = 0; i < VISIBLE_CLICKS; i++) {
        seq.push(run.stepInSample)
        run.advance()
      }
      expect(seq, 'индикатор = номер следующей опы (лосс-шаг 3-й — полноценный шаг)').toEqual([1, 2, 3, 4, 5, 6])
      expect(run.sampleIndex, '6 кликов = весь сэмпл — курсор на примере 2').toBe(1)
      expect(run.stepInSample).toBe(1)
    })

    it('после 2 кликов (add) индикатор = 3 (лосс-шаг следующий); клик 3 исполняет mse, клик 4 — mse-grad', () => {
      run.advance()
      run.advance()
      expect(run.stepInSample, 'после add — 3 (лосс-шаг «до L» — UAT №7)').toBe(3)
      run.advance()
      expect(run.currentRecord?.op, 'клик 3 — лосс-опа mse').toBe('mse')
      run.advance()
      expect(run.currentRecord?.op, 'клик 4 предъявляет mse-grad').toBe('mse-grad')
      expect(run.stepInSample).toBe(5)
    })

    it('на завершённом сэмпле (экран эпохи) индикатор = opsCount (6)', () => {
      for (let i = 0; i < SAMPLE_COUNT * VISIBLE_CLICKS; i++) run.advance()
      expect(run.screen).toBe('epoch-end')
      expect(run.stepInSample).toBe(OPS)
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
      expect(run.screen).toBe('walkthrough')
    })

    it('(б) nextEpochStart: FF остатка эпохи — сводка эпохи как у runEpoch, экран walkthrough, эпоха 2, пример 1, позиция 1', () => {
      run.advance()
      run.nextEpochStart()
      expect(run.completedEpochs, 'завершённая эпоха попала в completedEpochs').toHaveLength(1)
      expect(run.completedEpochs[0]!.epoch).toBe(1)
      expect(run.screen, 'сразу walkthrough новой эпохи (не экран эпохи)').toBe('walkthrough')
      expect(run.epoch).toBe(2)
      expect(run.sampleIndex).toBe(0)
      expect(run.stepInSample).toBe(1)
      expect(run.currentRecord).toBeNull()
      expect(run.epochLossPoints).toHaveLength(0)
      expect(run.epochCorrect).toHaveLength(0)
    })

    it('(в) эквивалентность: nextEpochStart и runEpoch→advance дают бит-идентичные веса, сводку и историю сессии', () => {
      const jumped = new TrainingRun(SPEC)
      jumped.advance()
      jumped.nextEpochStart()

      const ff = new TrainingRun(SPEC)
      ff.advance()
      ff.runEpoch()
      // экран эпохи → эпоха 2
      ff.advance()

      expect(jumped.screen).toBe('walkthrough')
      expect(ff.screen).toBe('walkthrough')
      expect(jumped.epoch).toBe(ff.epoch)
      expect(flatWeights(jumped.model), 'веса бит-идентичны (один код исполнения)').toEqual(flatWeights(ff.model))
      expect(jumped.completedEpochs).toEqual(ff.completedEpochs)
      expect(jumped.sampleHistory).toEqual(ff.sampleHistory)
    })
  })

  describe('TrainingRun: границы прогона на пределах эпохи (UAT 2026-12-03 №9 — прыжки продолжают прогон)', () => {
    it('(а) nextSampleStart на ПОСЛЕДНЕМ сэмпле walkthrough: тихое добивание сэмпла → сводка эпохи ровно +1, walkthrough эпохи 2 пример 1', () => {
      for (let i = 0; i < (SAMPLE_COUNT - 1) * VISIBLE_CLICKS; i++) run.advance()
      expect(run.sampleIndex).toBe(SAMPLE_COUNT - 1)
      expect(run.screen, 'доехали до последнего сэмпла в walkthrough').toBe('walkthrough')
      const summariesBefore = run.completedEpochs.length
      run.nextSampleStart()
      expect(run.screen, 'следующего примера нет — прыжок приводит в walkthrough следующей эпохи').toBe('walkthrough')
      expect(run.epoch).toBe(2)
      expect(run.sampleIndex, 'пример 1 эпохи N+1').toBe(0)
      expect(run.stepInSample, 'курсор на первой опе').toBe(1)
      expect(run.currentRecord, 'тихий прыжок ничего не предъявляет').toBeNull()
      expect(run.completedEpochs, 'ровно ОДНА новая сводка завершённой эпохи').toHaveLength(summariesBefore + 1)
      expect(run.completedEpochs[0]!.epoch).toBe(1)
      expect(run.epochLossPoints, 'лосс-точки новой эпохи чисты (непрерывность истории — точки эпохи 1 в сводке)').toHaveLength(0)
      expect(asSample(run.sampleHistory.at(-1)!).sampleIndex, 'последняя запись истории — последний сэмпл эпохи 1').toBe(SAMPLE_COUNT - 1)
    })

    it('(б) nextSampleStart на экране эпохи: мост к эпохе N+1 — сводка не дублируется', () => {
      for (let i = 0; i < SAMPLE_COUNT * VISIBLE_CLICKS; i++) run.advance()
      expect(run.screen).toBe('epoch-end')
      expect(run.completedEpochs).toHaveLength(1)
      run.nextSampleStart()
      expect(run.screen, 'экран эпохи → walkthrough (как мост advance)').toBe('walkthrough')
      expect(run.epoch).toBe(2)
      expect(run.sampleIndex).toBe(0)
      expect(run.stepInSample).toBe(1)
      expect(run.completedEpochs, 'сводка уже закрыта — дубля нет').toHaveLength(1)
    })

    it('(в) nextEpochStart на экране эпохи: сводка уже закрыта — ровно одна запись в completedEpochs', () => {
      for (let i = 0; i < SAMPLE_COUNT * VISIBLE_CLICKS; i++) run.advance()
      expect(run.screen).toBe('epoch-end')
      run.nextEpochStart()
      expect(run.screen).toBe('walkthrough')
      expect(run.epoch).toBe(2)
      expect(run.sampleIndex).toBe(0)
      expect(run.completedEpochs, 'повторный finalize НЕ задваивает сводку').toHaveLength(1)
    })

    it('(г) бит-эквивалентность на новой границе: тихий прыжок последнего сэмпла == пошаговое добивание эпохи + мост advance', () => {
      const jumped = new TrainingRun(SPEC)
      for (let i = 0; i < (SAMPLE_COUNT - 1) * VISIBLE_CLICKS; i++) jumped.advance()
      jumped.nextSampleStart()

      const stepwise = new TrainingRun(SPEC)
      for (let i = 0; i < SAMPLE_COUNT * VISIBLE_CLICKS; i++) stepwise.advance()
      // мост с экрана эпохи → эпоха 2 пример 1 позиция 1
      stepwise.advance()

      expect(jumped.screen).toBe('walkthrough')
      expect(stepwise.screen).toBe('walkthrough')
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
      // вердикт per-loss (04-05): mse — порог близости |ŷ−y| ≤ 0.5
      expect(rec.correct).toBe(Math.abs(rec.yhat - rec.y) <= 0.5)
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
    expect(run.screen).toBe('walkthrough')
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
      for (let i = 0; i < SAMPLE_COUNT * VISIBLE_CLICKS; i++) stepwise.advance()
      // экран завершения эпохи → следующая эпоха
      stepwise.advance()
    }
    const ff = new TrainingRun(SPEC)
    for (let e = 0; e < 2; e++) {
      ff.runEpoch()
      ff.advance()
    }
    expect(ff.sampleHistory).toEqual(stepwise.sampleHistory)
  })
})

describe('TrainingRun: вердикт correct per-loss (04-05)', () => {
  it('mse вне порога: первая эпоха урока 1 — есть примеры с |ŷ−y| > 0.5 и correct=false', () => {
    const mse = new TrainingRun(LESSON1_SCENARIO)
    mse.runEpoch()
    const records = mse.sampleHistory.filter(isSampleRecord)
    expect(records).toHaveLength(LESSON1_SCENARIO.samples.length)
    const outside = records.filter((rec) => Math.abs(rec.yhat - rec.y) > 0.5)
    expect(outside.length, 'стартовые веса дают промахи порога близости').toBeGreaterThan(0)
    for (const rec of outside) {
      expect(rec.correct, `пример ${String(rec.sampleIndex + 1)} вне порога — ✗`).toBe(false)
    }
  })

  it('mse в пороге: к 25-й эпохе урок 1 сошёлся — все |ŷ−y| ≤ 0.5, correct=true, точность эпохи из того же поля', () => {
    const mse = new TrainingRun(LESSON1_SCENARIO)
    for (let e = 0; e < 24; e++) {
      mse.runEpoch()
      // экран эпохи → следующая эпоха
      mse.advance()
    }
    mse.runEpoch()
    const records = mse.sampleHistory.filter(isSampleRecord).slice(-LESSON1_SCENARIO.samples.length)
    for (const rec of records) {
      expect(Math.abs(rec.yhat - rec.y), `пример ${String(rec.sampleIndex + 1)} в пороге близости`).toBeLessThanOrEqual(0.5)
      expect(rec.correct).toBe(true)
    }
    // точность эпохи — доля примеров в пороге (то же поле epochCorrect)
    const summary = mse.completedEpochs.at(-1)!
    expect(summary.epoch).toBe(25)
    expect(summary.correct).toBe(LESSON1_SCENARIO.samples.length)
    expect(summary.accuracy).toBe(1)
    expect([...mse.epochCorrect]).toEqual(records.map((rec) => rec.correct))
  })

  it('mse-путь на носителе: первый сэмпл урока 2 промахивается на 8 — correct=false', () => {
    run.runEpoch()
    const first = asSample(run.sampleHistory[1]!)
    expect(first.yhat).toBe(-3)
    expect(Math.abs(first.yhat - first.y)).toBe(8)
    expect(first.correct, '|ŷ−y| = 8 > 0.5 — ✗').toBe(false)
    expect(run.epochCorrect[0]).toBe(false)
  })

  it('bce не тронут: спираль — прежний порог 0.5 вероятности в истории и epochCorrect', () => {
    const bce = new TrainingRun(SPIRAL_SCENARIO)
    bce.runEpoch()
    const records = bce.sampleHistory.filter(isSampleRecord)
    expect(records, 'запись на каждый сэмпл спирали').toHaveLength(SPIRAL_SCENARIO.samples.length)
    for (const rec of records) expect(rec.correct).toBe((rec.yhat >= 0.5) === (rec.y >= 0.5))
    expect([...bce.epochCorrect]).toEqual(records.map((rec) => (rec.yhat >= 0.5) === (rec.y >= 0.5)))
  })
})
