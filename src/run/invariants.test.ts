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

describe('инварианты урока 1 «2x+10» (D-51/D-64: walk 7 оп — backward расщеплён, UAT 2026-12-03 №8)', () => {
  it('«пошагово = fast-forward» бит-в-бит: веса и лосс-точки эпохи идентичны (10 сэмплов × 7 оп)', () => {
    const stepwise = runEpochOf(LESSON1_SCENARIO, true)
    const batch = runEpochOf(LESSON1_SCENARIO, false)
    expect(stepwise.weights).toHaveLength(batch.weights.length)
    for (let p = 0; p < batch.weights.length; p++) {
      expect(stepwise.weights[p]!, `параметр #${String(p)} идентичен бит-в-бит`).toEqual(batch.weights[p])
    }
    expect(stepwise.losses).toEqual(batch.losses)
    expect(stepwise.losses).toHaveLength(LESSON1_SCENARIO.samples.length)
    expect(stepwise.records, '10 сэмплов × 7 оп = 70 записей').toHaveLength(LESSON1_SCENARIO.samples.length * 7)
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

describe('инварианты урока 2 «10x+y» (D-51/D-64: walk 7 оп — backward расщеплён, UAT 2026-12-03 №8; 2 входа)', () => {
  it('«пошагово = fast-forward» бит-в-бит: веса и лосс-точки эпохи идентичны (9 сэмплов × 7 оп)', () => {
    const stepwise = runEpochOf(LESSON2_SCENARIO, true)
    const batch = runEpochOf(LESSON2_SCENARIO, false)
    expect(stepwise.weights).toHaveLength(batch.weights.length)
    for (let p = 0; p < batch.weights.length; p++) {
      expect(stepwise.weights[p]!, `параметр #${String(p)} идентичен бит-в-бит`).toEqual(batch.weights[p])
    }
    expect(stepwise.losses).toEqual(batch.losses)
    expect(stepwise.losses).toHaveLength(LESSON2_SCENARIO.samples.length)
    expect(stepwise.records, '9 сэмплов × 7 оп = 63 записи').toHaveLength(LESSON2_SCENARIO.samples.length * 7)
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
  it('«пошагово = fast-forward» бит-в-бит: веса и лосс-точки эпохи идентичны (50 сэмплов × 21 опа)', () => {
    const spiral = SPIRAL_SCENARIO
    const stepwise = runEpochOf(spiral, true)
    const batch = runEpochOf(spiral, false)
    expect(stepwise.weights).toHaveLength(batch.weights.length)
    for (let p = 0; p < batch.weights.length; p++) {
      expect(stepwise.weights[p]!, `параметр #${String(p)} идентичен бит-в-бит`).toEqual(batch.weights[p])
    }
    expect(stepwise.losses).toEqual(batch.losses)
    expect(stepwise.losses).toHaveLength(spiral.samples.length)
    expect(stepwise.records, '50 сэмплов × 21 опа = 1050 записей').toHaveLength(spiral.samples.length * spiral.ops.length)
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


/** Эталон-мостик урока 1 (NFR-02): outputs + grads операций сэмпла 1.
 *  Сверка — lookup контрольного шага ПО ИМЕНИ операции (не по индексу):
 *  форма walk зависит от активаций (identity-слой без шагов, D-64 п.4),
 *  индексы исполненных оп выводятся из cursor.walk. */
const ETALON = ETALON_LESSON1_SAMPLE_1

describe('per-op сверка с контрольными константами урока 1 (пакетный путь, без записи)', () => {
  const spec = LESSON1_SCENARIO
  const etalonByOp = new Map<string, (typeof ETALON)[number]>(ETALON.map((s) => [s.op, s]))

  /** Контрольный шаг по имени операции (lookup; нет — ошибка). */
  function etalonStep(op: string): (typeof ETALON)[number] {
    const s = etalonByOp.get(op)
    if (s === undefined) throw new Error(`etalon: нет контрольного шага ${op}`)
    return s
  }

  /** Курсор сэмпла 1 на свежей модели БЕЗ рекордера; исполнено ops операций. */
  function batchTo(ops: number): { model: ReturnType<typeof buildModel>; cursor: SampleCursor } {
    const sample = spec.samples[0]!
    const cursor = new SampleCursor(buildModel(spec), sample.x, sample.y, spec.lr)
    for (let op = 0; op < ops; op++) cursor.advance()
    return { model: cursor.model, cursor }
  }

  it('forward: z после matvec, z+b после add, L на скрытой loss-опе — значения совпадают (rel ≤ 1e-6)', () => {
    const cursor = batchTo(0).cursor
    const steps = [etalonStep('matvec'), etalonStep('add'), etalonStep('mse')]
    const readouts: ((c: SampleCursor) => TensorValues)[] = [
      (c) => Array.from(c.tensors.zPre[0]!.data),
      (c) => Array.from(c.tensors.zPost[0]!.data),
      (c) => Array.from(c.tensors.L!.data),
    ]
    for (let k = 0; k < 3; k++) {
      cursor.advance()
      flatten(readouts[k]!(cursor)).forEach((v, i) => {
        const e = flatten(steps[k]!.outputs)[i]!
        expectClose(v, e, `оп ${String(k)} (${steps[k]!.op})[${String(i)}]`)
      })
    }
  })

  it('backward: ∂L/∂ŷ после loss-grad; ∂L/∂b после add-grad; ∂L/∂W, ∂L/∂x после matvec-grad (rel ≤ 1e-6)', () => {
    const { model, cursor } = batchTo(3) // matvec, add, loss исполнены
    // op 3 = loss-grad (mse-grad): grad сеется на h = alias zPost
    cursor.advance()
    flatten(etalonStep('mse-grad').grads!['∂L/∂ŷ']!).forEach((e, i) => expectClose(cursor.tensors.h[0]!.grad![i]!, e, `dyhat[${String(i)}]`))
    // op 4 = add-grad: градиент биаса слоя (восходящий градиент ∂L/∂z — без изменений)
    cursor.advance()
    flatten(etalonStep('add-grad').grads!['∂L/∂b']!).forEach((e, i) => expectClose(model.biases[0]!.grad![i]!, e, `db[${String(i)}]`))
    // op 5 = matvec-grad: градиенты веса и входа
    cursor.advance()
    const g = etalonStep('matvec-grad').grads!
    flatten(g['∂L/∂W']!).forEach((e, i) => expectClose(model.weights[0]!.grad![i]!, e, `dW[${String(i)}]`))
    flatten(g['∂L/∂x']!).forEach((e, i) => expectClose(cursor.x.grad![i]!, e, `dx[${String(i)}]`))
  })

  it('sgd-оп: все параметры обновлены по W = W − η·∂L/∂W (из контрольных градиентов)', () => {
    const { model, cursor } = batchTo(0)
    while (!cursor.done) cursor.advance()
    const g = etalonStep('matvec-grad').grads!
    const gb = etalonStep('add-grad').grads!
    const lr = spec.lr
    const startW = (spec.startWeights.w1 as number[]).flat()
    const startB = spec.startWeights.b1 as number[]
    flatten(g['∂L/∂W']!).forEach((grad, i) => expectClose(model.weights[0]!.data[i]!, startW[i]! - lr * grad, `W[${String(i)}]`))
    flatten(gb['∂L/∂b']!).forEach((grad, i) => expectClose(model.biases[0]!.data[i]!, startB[i]! - lr * grad, `b[${String(i)}]`))
    // контрольное «до → после» W[0,0]: станция после update = последний элемент выхода sgd
    const sgd = etalonStep('sgd').outputs as number[]
    expectClose(model.weights[0]!.data[0]!, sgd.at(-1)!, 'W[0,0] после sgd')
  })
})
