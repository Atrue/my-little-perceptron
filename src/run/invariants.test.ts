import { describe, expect, it } from 'vitest'
import { buildStepRecord } from './stepRecords'
import { LESSON1_SCENARIO, LESSON2_SCENARIO, SPIRAL_SCENARIO, type ScenarioModel } from './scenario'
import { buildModel, SampleCursor, type StepRecord, type TensorValues } from '../tensor'
import { ETALON_LESSON1_SAMPLE_1 } from './etalon-constants'

/**
 * Инварианты движка в CI (R1 §6 вариант D, R3): (а) «пошагово = fast-forward»
 * — прогон эпохи с записью и без записи даёт идентичные веса и лосс-точки
 * (код исполнения один); (б) детерминизм — два независимых прогона от
 * стартовых констант идентичны; (в) per-op сверка типов операций с
 * контрольными константами (математика, а не обещание).
 *
 * Носители — три урока библиотеки (DOCS-03; план 04-06, D-54): инварианты
 * (а)/(б) — на каждом уроке; per-op сверка (в) — на эталон-мостике урока 1
 * (ETALON_LESSON1_SAMPLE_1) пакетным путём, без рекордера.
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
 * Инварианты урока 3 — GREEN-форма: прямой импорт SPIRAL_SCENARIO (RED-форма
 * 9804a3a резолвила спек через реестр и краснела на утверждении id до
 * появления спека).
 */
describe('инварианты урока 3 «спираль» (D-52: tanh×2 + sigmoid + BCE)', () => {
  it('«пошагово = fast-forward» бит-в-бит: веса и лосс-точки эпохи идентичны (50 сэмплов × 18 оп)', () => {
    const spiral = SPIRAL_SCENARIO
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
    const spiral = SPIRAL_SCENARIO
    const first = runEpochOf(spiral, false)
    const second = runEpochOf(spiral, false)
    for (let p = 0; p < first.weights.length; p++) {
      expect(first.weights[p]!, `прогон 1 vs 2, параметр #${String(p)}`).toEqual(second.weights[p])
    }
    expect(first.losses).toEqual(second.losses)
  })
})


/** Эталон-мостик урока 1 (NFR-02): outputs + grads всех 8 операций сэмпла 1. */
const ETALON = ETALON_LESSON1_SAMPLE_1

describe('per-op сверка с контрольными константами урока 1 (пакетный путь, без записи)', () => {
  /** Курсор сэмпла 1 на свежей модели БЕЗ рекордера; исполнено ops операций. */
  function batchTo(ops: number): { model: ReturnType<typeof buildModel>; cursor: SampleCursor } {
    const spec = LESSON1_SCENARIO
    const sample = spec.samples[0]!
    const cursor = new SampleCursor(buildModel(spec), sample.x, sample.y, spec.lr)
    for (let op = 0; op < ops; op++) cursor.advance()
    return { model: cursor.model, cursor }
  }

  it('forward-опы 0..3: промежуточные тензоры совпадают (rel ≤ 1e-6)', () => {
    const { cursor } = batchTo(0)
    const t = cursor.tensors
    const forwardChecks: (() => void)[] = [
      () => flatten(ETALON[0]!.outputs as number[]).forEach((e, i) => expectClose(t.zPre[0]!.data[i]!, e, `оп 0 z[${String(i)}]`)),
      () => flatten(ETALON[1]!.outputs as number[]).forEach((e, i) => expectClose(t.zPost[0]!.data[i]!, e, `оп 1 z[${String(i)}]`)),
      () => flatten(ETALON[2]!.outputs as number[]).forEach((e, i) => expectClose(t.h[0]!.data[i]!, e, `оп 2 ŷ[${String(i)}]`)),
      () => expectClose(t.L!.data[0]!, (ETALON[3]!.outputs as number[])[0]!, 'оп 3 L'),
    ]
    for (const check of forwardChecks) {
      cursor.advance()
      check()
    }
  })

  it('backward-опы 4..6: градиенты живых тензоров совпадают (rel ≤ 1e-6)', () => {
    const { model, cursor } = batchTo(3 * LESSON1_SCENARIO.net.length + 1)
    const t = cursor.tensors
    // 4: mse-grad
    cursor.advance()
    flatten(ETALON[4]!.grads!['∂L/∂ŷ']!).forEach((e, i) => expectClose(t.h[0]!.grad![i]!, e, `оп 4 dyhat[${String(i)}]`))
    // 5: identity-grad
    cursor.advance()
    flatten(ETALON[5]!.grads!['∂L/∂z']!).forEach((e, i) => expectClose(t.zPost[0]!.grad![i]!, e, `оп 5 dz[${String(i)}]`))
    // 6: affine-grad
    cursor.advance()
    const g6 = ETALON[6]!.grads!
    flatten(g6['∂L/∂W']!).forEach((e, i) => expectClose(model.weights[0]!.grad![i]!, e, `оп 6 dW[${String(i)}]`))
    flatten(g6['∂L/∂b']!).forEach((e, i) => expectClose(model.biases[0]!.grad![i]!, e, `оп 6 db[${String(i)}]`))
    flatten(g6['∂L/∂x']!).forEach((e, i) => expectClose(cursor.x.grad![i]!, e, `оп 6 dx[${String(i)}]`))
  })

  it('sgd-оп 7: все параметры обновлены по W = W − η·∂L/∂W (из контрольных градиентов)', () => {
    const spec = LESSON1_SCENARIO
    const { model, cursor } = batchTo(0)
    while (!cursor.done) cursor.advance()
    const g6 = ETALON[6]!.grads!
    const lr = spec.lr
    const startW = (spec.startWeights.w1 as number[]).flat()
    const startB = spec.startWeights.b1 as number[]
    flatten(g6['∂L/∂W']!).forEach((g, i) => expectClose(model.weights[0]!.data[i]!, startW[i]! - lr * g, `W[${String(i)}]`))
    flatten(g6['∂L/∂b']!).forEach((g, i) => expectClose(model.biases[0]!.data[i]!, startB[i]! - lr * g, `b[${String(i)}]`))
    // контрольное «до → после» W[0,0]: станция после update = последний элемент выхода sgd
    const sgd = ETALON[7]!.outputs as number[]
    expectClose(model.weights[0]!.data[0]!, sgd.at(-1)!, 'W[0,0] после sgd')
  })
})
