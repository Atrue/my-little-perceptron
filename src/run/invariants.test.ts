import { describe, expect, it } from 'vitest'
import { buildStepRecord } from './stepRecords'
import {
  activateScenario,
  activeScenario,
  LESSON1_SCENARIO,
  LESSON2_SCENARIO,
  NEURON_SCENARIO,
  XOR_SCENARIO,
  XOR_START_WEIGHTS,
  type ScenarioModel,
} from './scenario'
import { buildModel, SampleCursor, type StepRecord, type TensorValues } from '../tensor'
import { ETALON_SAMPLE_1 } from './etalon-constants'

/**
 * Инварианты движка в CI (R1 §6 вариант D, R3): (а) «пошагово = fast-forward»
 * — прогон эпохи с записью и без записи даёт идентичные веса и лосс-точки
 * (код исполнения один); (б) детерминизм — два независимых прогона от
 * стартовых констант идентичны; (в) per-op сверка типов операций с
 * контрольными константами (математика, а не обещание).
 */

const REL_TOL = 1e-6
const ABS_FLOOR = 1e-12

function flatten(values: TensorValues): number[] {
  const first = values[0]
  if (Array.isArray(first)) return (values as number[][]).flat()
  return [...(values as number[])]
}

function expectClose(actual: number, expected: number, ctx: string): void {
  const tol = Math.max(REL_TOL * Math.abs(expected), ABS_FLOOR)
  expect(Math.abs(actual - expected), ctx).toBeLessThanOrEqual(tol)
}

interface EpochResult {
  weights: Float64Array[]
  losses: number[]
  records: StepRecord[]
}

/** Прогон одной эпохи на свежей модели (сценарий-агностично: walked-опы из
 *  спека; loss-опа = 3·K, где K — слоёв).
 *  record:true — пошаговый режим UI (рекордер пишет StepRecord после каждой оп);
 *  record:false — пакетный fast-forward без записи. */
function runEpochOf(spec: ScenarioModel, record: boolean): EpochResult {
  const lossOp = 3 * spec.net.length
  const model = buildModel(spec)
  const losses: number[] = []
  const records: StepRecord[] = []
  for (const sample of spec.samples) {
    const recorder = record
      ? (cursor: SampleCursor, op: number) => {
          records.push(buildStepRecord(cursor, op, spec))
          if (op === lossOp) losses.push(cursor.tensors.L!.data[0]!)
        }
      : undefined
    const cursor = new SampleCursor(model, sample.x, sample.y, spec.lr, recorder)
    while (!cursor.done) {
      const op = cursor.opIndex
      cursor.advance()
      if (!record && op === lossOp) losses.push(cursor.tensors.L!.data[0]!)
    }
  }
  return { weights: model.params().map((p) => Float64Array.from(p.data)), losses, records }
}

function runEpoch(record: boolean): EpochResult {
  return runEpochOf(XOR_SCENARIO, record)
}

describe('инвариант «пошагово = fast-forward» (R1/R3)', () => {
  it('эпоха с record:true и с record:false даёт идентичные веса и лосс-точки', () => {
    const stepwise = runEpoch(true)
    const batch = runEpoch(false)
    expect(stepwise.weights).toHaveLength(batch.weights.length)
    for (let p = 0; p < batch.weights.length; p++) {
      expect(stepwise.weights[p]!, `параметр #${String(p)} идентичен бит-в-бит`).toEqual(batch.weights[p])
    }
    expect(stepwise.losses).toEqual(batch.losses)
    // лосс-точки: 4 сэмпла × 1 bce на сэмпл
    expect(stepwise.losses).toHaveLength(XOR_SCENARIO.samples.length)
  })

  it('запись шагов не возмущает числа: 52 StepRecord за эпоху', () => {
    const stepwise = runEpoch(true)
    expect(stepwise.records).toHaveLength(XOR_SCENARIO.samples.length * XOR_SCENARIO.ops.length)
  })
})

describe('детерминизм прогона (R3)', () => {
  it('два независимых прогона от стартовых констант дают идентичный результат', () => {
    const first = runEpoch(false)
    const second = runEpoch(false)
    for (let p = 0; p < first.weights.length; p++) {
      expect(first.weights[p]!, `прогон 1 vs 2, параметр #${String(p)}`).toEqual(second.weights[p])
    }
    expect(first.losses).toEqual(second.losses)
  })
})

describe('инварианты сценария «один нейрон» (D-31)', () => {
  it('«пошагово = fast-forward» бит-в-бит: веса и лосс-точки эпохи идентичны', () => {
    const stepwise = runEpochOf(NEURON_SCENARIO, true)
    const batch = runEpochOf(NEURON_SCENARIO, false)
    expect(stepwise.weights).toHaveLength(batch.weights.length)
    for (let p = 0; p < batch.weights.length; p++) {
      expect(stepwise.weights[p]!, `параметр #${String(p)} идентичен бит-в-бит`).toEqual(batch.weights[p])
    }
    expect(stepwise.losses).toEqual(batch.losses)
    expect(stepwise.losses).toHaveLength(NEURON_SCENARIO.samples.length)
    expect(stepwise.records, '4 сэмпла × 8 оп = 32 записи').toHaveLength(NEURON_SCENARIO.samples.length * NEURON_SCENARIO.ops.length)
  })

  it('детерминизм: два независимых прогона идентичны', () => {
    const first = runEpochOf(NEURON_SCENARIO, false)
    const second = runEpochOf(NEURON_SCENARIO, false)
    for (let p = 0; p < first.weights.length; p++) {
      expect(first.weights[p]!, `прогон 1 vs 2, параметр #${String(p)}`).toEqual(second.weights[p])
    }
    expect(first.losses).toEqual(second.losses)
  })
})

describe('инварианты урока 1 «2x+10» (D-51: identity + MSE)', () => {
  it('«пошагово = fast-forward» бит-в-бит: веса и лосс-точки эпохи идентичны (10 сэмплов × 8 оп)', () => {
    const stepwise = runEpochOf(LESSON1_SCENARIO, true)
    const batch = runEpochOf(LESSON1_SCENARIO, false)
    expect(stepwise.weights).toHaveLength(batch.weights.length)
    for (let p = 0; p < batch.weights.length; p++) {
      expect(stepwise.weights[p]!, `параметр #${String(p)} идентичен бит-в-бит`).toEqual(batch.weights[p])
    }
    expect(stepwise.losses).toEqual(batch.losses)
    expect(stepwise.losses).toHaveLength(LESSON1_SCENARIO.samples.length)
    expect(stepwise.records, '10 сэмплов × 8 оп = 80 записей').toHaveLength(
      LESSON1_SCENARIO.samples.length * LESSON1_SCENARIO.ops.length,
    )
  })

  it('детерминизм: два независимых прогона идентичны', () => {
    const first = runEpochOf(LESSON1_SCENARIO, false)
    const second = runEpochOf(LESSON1_SCENARIO, false)
    for (let p = 0; p < first.weights.length; p++) {
      expect(first.weights[p]!, `прогон 1 vs 2, параметр #${String(p)}`).toEqual(second.weights[p])
    }
    expect(first.losses).toEqual(second.losses)
  })
})

describe('инварианты урока 2 «10x+y» (D-51: identity + MSE, 2 входа)', () => {
  it('«пошагово = fast-forward» бит-в-бит: веса и лосс-точки эпохи идентичны (9 сэмплов × 8 оп)', () => {
    const stepwise = runEpochOf(LESSON2_SCENARIO, true)
    const batch = runEpochOf(LESSON2_SCENARIO, false)
    expect(stepwise.weights).toHaveLength(batch.weights.length)
    for (let p = 0; p < batch.weights.length; p++) {
      expect(stepwise.weights[p]!, `параметр #${String(p)} идентичен бит-в-бит`).toEqual(batch.weights[p])
    }
    expect(stepwise.losses).toEqual(batch.losses)
    expect(stepwise.losses).toHaveLength(LESSON2_SCENARIO.samples.length)
    expect(stepwise.records, '9 сэмплов × 8 оп = 72 записи').toHaveLength(
      LESSON2_SCENARIO.samples.length * LESSON2_SCENARIO.ops.length,
    )
  })

  it('детерминизм: два независимых прогона идентичны', () => {
    const first = runEpochOf(LESSON2_SCENARIO, false)
    const second = runEpochOf(LESSON2_SCENARIO, false)
    for (let p = 0; p < first.weights.length; p++) {
      expect(first.weights[p]!, `прогон 1 vs 2, параметр #${String(p)}`).toEqual(second.weights[p])
    }
    expect(first.losses).toEqual(second.losses)
  })
})

/**
 * Спек урока 3 для гейтов ниже. RED-форма (tdd, T-04-07): спека ещё нет —
 * реестр клампит 'lesson-3-spiral' к neuron, первый же гейт (id) краснеет;
 * GREEN-коммит спека заменяет резолв на прямой импорт SPIRAL_SCENARIO.
 */
function spiralSpec(): ScenarioModel {
  activateScenario('lesson-3-spiral')
  const spec = activeScenario()
  expect(spec.id, 'слаг lesson-3-spiral резолвится спеком').toBe('lesson-3-spiral')
  return spec
}

describe('инварианты урока 3 «спираль» (D-52: tanh×2 + sigmoid + BCE)', () => {
  it('«пошагово = fast-forward» бит-в-бит: веса и лосс-точки эпохи идентичны (50 сэмплов × 18 оп)', () => {
    const spiral = spiralSpec()
    const stepwise = runEpochOf(spiral, true)
    const batch = runEpochOf(spiral, false)
    expect(stepwise.weights).toHaveLength(batch.weights.length)
    for (let p = 0; p < batch.weights.length; p++) {
      expect(stepwise.weights[p]!, `параметр #${String(p)} идентичен бит-в-бит`).toEqual(batch.weights[p])
    }
    expect(stepwise.losses).toEqual(batch.losses)
    expect(stepwise.losses).toHaveLength(spiral.samples.length)
    expect(stepwise.records, '50 сэмплов × 18 оп = 900 записей').toHaveLength(spiral.samples.length * spiral.ops.length)
  })

  it('детерминизм: два независимых прогона идентичны', () => {
    const spiral = spiralSpec()
    const first = runEpochOf(spiral, false)
    const second = runEpochOf(spiral, false)
    for (let p = 0; p < first.weights.length; p++) {
      expect(first.weights[p]!, `прогон 1 vs 2, параметр #${String(p)}`).toEqual(second.weights[p])
    }
    expect(first.losses).toEqual(second.losses)
  })
})

describe('per-op сверка с контрольными константами (пакетный путь, без записи)', () => {
  it('forward-опы 0..6: промежуточные тензоры совпадают (rel ≤ 1e-6)', () => {
    const model = buildModel(XOR_SCENARIO)
    const sample = XOR_SCENARIO.samples[0]!
    const cursor = new SampleCursor(model, sample.x, sample.y, XOR_SCENARIO.lr)
    const t = cursor.tensors
    const forwardChecks: (() => void)[] = [
      () => flatten(ETALON_SAMPLE_1[0]!.outputs as number[]).forEach((e, i) => expectClose(t.zPre[0]!.data[i]!, e, `оп 0 z1[${String(i)}]`)),
      () => flatten(ETALON_SAMPLE_1[1]!.outputs as number[]).forEach((e, i) => expectClose(t.zPost[0]!.data[i]!, e, `оп 1 z1[${String(i)}]`)),
      () => flatten(ETALON_SAMPLE_1[2]!.outputs as number[]).forEach((e, i) => expectClose(t.h[0]!.data[i]!, e, `оп 2 a1[${String(i)}]`)),
      () => expectClose(t.zPre[1]!.data[0]!, (ETALON_SAMPLE_1[3]!.outputs as number[])[0]!, 'оп 3 z2'),
      () => expectClose(t.zPost[1]!.data[0]!, (ETALON_SAMPLE_1[4]!.outputs as number[])[0]!, 'оп 4 z2'),
      () => expectClose(t.h[1]!.data[0]!, (ETALON_SAMPLE_1[5]!.outputs as number[])[0]!, 'оп 5 yhat'),
      () => expectClose(t.L!.data[0]!, (ETALON_SAMPLE_1[6]!.outputs as number[])[0]!, 'оп 6 L'),
    ]
    for (const check of forwardChecks) {
      cursor.advance()
      check()
    }
  })

  it('backward-опы 7..11: градиенты живых тензоров совпадают (rel ≤ 1e-6)', () => {
    const model = buildModel(XOR_SCENARIO)
    const sample = XOR_SCENARIO.samples[0]!
    const cursor = new SampleCursor(model, sample.x, sample.y, XOR_SCENARIO.lr)
    for (let op = 0; op <= 6; op++) cursor.advance()
    const t = cursor.tensors
    // 7: bce-grad
    cursor.advance()
    flatten(ETALON_SAMPLE_1[7]!.outputs as number[]).forEach((e, i) => expectClose(t.h[1]!.grad![i]!, e, 'оп 7 dyhat'))
    // 8: sigmoid-grad
    cursor.advance()
    flatten(ETALON_SAMPLE_1[8]!.outputs as number[]).forEach((e, i) => expectClose(t.zPost[1]!.grad![i]!, e, 'оп 8 dz2'))
    // 9: matvec-grad L2
    cursor.advance()
    const g9 = ETALON_SAMPLE_1[9]!.grads!
    flatten(g9['∂L/∂W2']!).forEach((e, i) => expectClose(model.weights[1]!.grad![i]!, e, `оп 9 dW2[${String(i)}]`))
    flatten(g9['∂L/∂b2']!).forEach((e, i) => expectClose(model.biases[1]!.grad![i]!, e, `оп 9 db2[${String(i)}]`))
    flatten(g9['∂L/∂a1']!).forEach((e, i) => expectClose(t.h[0]!.grad![i]!, e, `оп 9 da1[${String(i)}]`))
    // 10: tanh-grad
    cursor.advance()
    flatten(ETALON_SAMPLE_1[10]!.outputs as number[]).forEach((e, i) => expectClose(t.zPost[0]!.grad![i]!, e, `оп 10 dz1[${String(i)}]`))
    // 11: matvec-grad L1
    cursor.advance()
    const g11 = ETALON_SAMPLE_1[11]!.grads!
    flatten(g11['∂L/∂W1']!).forEach((e, i) => expectClose(model.weights[0]!.grad![i]!, e, `оп 11 dW1[${String(i)}]`))
    flatten(g11['∂L/∂b1']!).forEach((e, i) => expectClose(model.biases[0]!.grad![i]!, e, `оп 11 db1[${String(i)}]`))
    flatten(g11['∂L/∂x']!).forEach((e, i) => expectClose(cursor.x.grad![i]!, e, `оп 11 dx[${String(i)}]`))
  })

  it('sgd-оп 12: все параметры обновлены по W = W − η·∂L/∂W (из контрольных градиентов)', () => {
    const model = buildModel(XOR_SCENARIO)
    const sample = XOR_SCENARIO.samples[0]!
    const cursor = new SampleCursor(model, sample.x, sample.y, XOR_SCENARIO.lr)
    while (!cursor.done) cursor.advance()
    const g11 = ETALON_SAMPLE_1[11]!.grads!
    const g9 = ETALON_SAMPLE_1[9]!.grads!
    const lr = XOR_SCENARIO.lr
    flatten(g11['∂L/∂W1']!).forEach((g, i) => expectClose(model.weights[0]!.data[i]!, XOR_START_WEIGHTS.w1.flat()[i]! - lr * g, `W1[${String(i)}]`))
    flatten(g11['∂L/∂b1']!).forEach((g, i) => expectClose(model.biases[0]!.data[i]!, XOR_START_WEIGHTS.b1[i]! - lr * g, `b1[${String(i)}]`))
    flatten(g9['∂L/∂W2']!).forEach((g, i) => expectClose(model.weights[1]!.data[i]!, XOR_START_WEIGHTS.w2.flat()[i]! - lr * g, `W2[${String(i)}]`))
    flatten(g9['∂L/∂b2']!).forEach((g, i) => expectClose(model.biases[1]!.data[i]!, XOR_START_WEIGHTS.b2[i]! - lr * g, `b2[${String(i)}]`))
    // контрольное «до → после» W2[0,0]
    const sgd = ETALON_SAMPLE_1[12]!.outputs as number[]
    expectClose(model.weights[1]!.data[0]!, sgd[1]!, 'W2[0,0] после sgd')
  })
})
