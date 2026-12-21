import { describe, expect, it } from 'vitest'
import { LESSON1_SCENARIO, SPIRAL_SCENARIO } from '../run/scenario'
import { buildModel, expandScalar, SampleCursor, ScenarioNet, tensorValuesOf, Value, type Operand } from './index'
import { backward } from './value'
import { add, div, log, mul, sigmoid, tanh } from './value-ops'

/**
 * Инвариант «drill-down = движок» per-op (R1 §4.4 Р-1, NFR-02): ленивое
 * скалярное раскрытие экспандера совпадает с элементом векторного результата
 * ЖИВОГО движка (допуск ≤ 1e-12 — расхождение = ошибка порядка суммирования),
 * раскрытие строится только по запросу; формулы несут подстановку чисел
 * (данные тултипов 01.1-04). Числа — сэмпл 1 на стартовых весах.
 *
 * Носители (план 04-06, D-54 — библиотека ровно трёх уроков): спираль
 * 2-(3-3)-1 (tanh×2 + sigmoid + BCE — многослойный путь: все операции
 * forward и backward по слоям) и урок 1 «2x+10» (identity + MSE, D-51).
 */

const TOL = 1e-12

/** Снапшот-операнд с подсчётом чтений (ленивость: 0 чтений до запроса). */
function snapOp(sym: string, values: number[] | number[][]): { op: Operand; reads: () => number } {
  let reads = 0
  const op: Operand = {
    sym,
    get: () => {
      reads += 1
      return values
    },
  }
  return { op, reads: () => reads }
}

/**
 * Живой движок спирали: операции 0..opCount-1 сэмпла 1 (курсор с записью, как
 * в UI). Walk 6K+3 при K = 3 (21 оп, backward-опа слоя расщеплена — UAT
 * 2026-12-03 №8): matvec/add/tanh × слой (0–8), bce (9), bce-grad (10),
 * sigmoid-grad L3 (11), add-grad L3 (12), matvec-grad L3 (13), tanh-grad L2
 * (14), add-grad L2 (15), matvec-grad L2 (16), tanh-grad L1 (17), add-grad
 * L1 (18), matvec-grad L1 (19), sgd (20).
 */
function engineTo(opCount: number): { model: ScenarioNet; cursor: SampleCursor } {
  const model = buildModel(SPIRAL_SCENARIO)
  const sample = SPIRAL_SCENARIO.samples[0]!
  const cursor = new SampleCursor(model, sample.x, sample.y, SPIRAL_SCENARIO.lr)
  for (let k = 0; k < opCount; k++) cursor.advance()
  return { model, cursor }
}

/** Живой движок урока 1 (identity + mse, D-51): операции 0..opCount-1 сэмпла 1. */
function lesson1To(opCount: number): { model: ScenarioNet; cursor: SampleCursor } {
  const model = buildModel(LESSON1_SCENARIO)
  const sample = LESSON1_SCENARIO.samples[0]!
  const cursor = new SampleCursor(model, sample.x, sample.y, LESSON1_SCENARIO.lr)
  for (let k = 0; k < opCount; k++) cursor.advance()
  return { model, cursor }
}

function expectClose(actual: number, expected: number, ctx: string): void {
  expect(Math.abs(actual - expected), `${ctx}: |${String(actual)} − ${String(expected)}| ≤ ${String(TOL)}`).toBeLessThanOrEqual(TOL)
}

describe('инвариант «drill-down = движок» per-op (спираль, forward)', () => {
  it('matvec (слой 1): z1[j] — все строки', () => {
    const { model, cursor } = engineTo(1)
    const w = snapOp('W1', tensorValuesOf(model.weights[0]!) as number[][])
    const x = snapOp('x', Array.from(cursor.x.data))
    for (let j = 0; j < 3; j++) {
      const exp = expandScalar({ kind: 'matvec', w: w.op, x: x.op, row: j })
      expectClose(exp.value, cursor.tensors.zPre[0]!.data[j]!, `z1[${String(j)}]`)
    }
  })

  it('add (слой 1): z1[i] = z1_pre[i] + b1[i]', () => {
    const { model, cursor } = engineTo(2)
    const a = snapOp('z1', Array.from(cursor.tensors.zPre[0]!.data))
    const b = snapOp('b1', tensorValuesOf(model.biases[0]!) as number[])
    for (let i = 0; i < 3; i++) {
      const exp = expandScalar({ kind: 'add', a: a.op, b: b.op, index: i })
      expectClose(exp.value, cursor.tensors.zPost[0]!.data[i]!, `z1[${String(i)}]`)
    }
  })

  it('tanh: a1[i] — все три активации', () => {
    const { cursor } = engineTo(3)
    const z = snapOp('z1', Array.from(cursor.tensors.zPost[0]!.data))
    for (let i = 0; i < 3; i++) {
      const exp = expandScalar({ kind: 'tanh', z: z.op, index: i })
      expectClose(exp.value, cursor.tensors.h[0]!.data[i]!, `a1[${String(i)}]`)
    }
  })

  it('matvec (слой 2): z2[j] = W2·a1 — все строки', () => {
    const { model, cursor } = engineTo(4)
    const w = snapOp('W2', tensorValuesOf(model.weights[1]!) as number[][])
    const a1 = snapOp('a1', Array.from(cursor.tensors.h[0]!.data))
    for (let j = 0; j < 3; j++) {
      const exp = expandScalar({ kind: 'matvec', w: w.op, x: a1.op, row: j })
      expectClose(exp.value, cursor.tensors.zPre[1]!.data[j]!, `z2[${String(j)}]`)
    }
  })

  it('add (слой 2): z2 = z2_pre + b2', () => {
    const { model, cursor } = engineTo(5)
    const a = snapOp('z2', Array.from(cursor.tensors.zPre[1]!.data))
    const b = snapOp('b2', tensorValuesOf(model.biases[1]!) as number[])
    for (let i = 0; i < 3; i++) {
      const exp = expandScalar({ kind: 'add', a: a.op, b: b.op, index: i })
      expectClose(exp.value, cursor.tensors.zPost[1]!.data[i]!, `z2[${String(i)}]`)
    }
  })

  it('tanh (слой 2): a2[i] — все три активации', () => {
    const { cursor } = engineTo(6)
    const z = snapOp('z2', Array.from(cursor.tensors.zPost[1]!.data))
    for (let i = 0; i < 3; i++) {
      const exp = expandScalar({ kind: 'tanh', z: z.op, index: i })
      expectClose(exp.value, cursor.tensors.h[1]!.data[i]!, `a2[${String(i)}]`)
    }
  })

  it('matvec (слой 3): z3 = W3·a2', () => {
    const { model, cursor } = engineTo(7)
    const w = snapOp('W3', tensorValuesOf(model.weights[2]!) as number[][])
    const a2 = snapOp('a2', Array.from(cursor.tensors.h[1]!.data))
    const exp = expandScalar({ kind: 'matvec', w: w.op, x: a2.op, row: 0 })
    expectClose(exp.value, cursor.tensors.zPre[2]!.data[0]!, 'z3')
  })

  it('add (слой 3): z3 = z3_pre + b3', () => {
    const { model, cursor } = engineTo(8)
    const a = snapOp('z3', Array.from(cursor.tensors.zPre[2]!.data))
    const b = snapOp('b3', tensorValuesOf(model.biases[2]!) as number[])
    const exp = expandScalar({ kind: 'add', a: a.op, b: b.op, index: 0 })
    expectClose(exp.value, cursor.tensors.zPost[2]!.data[0]!, 'z3')
  })

  it('sigmoid: ŷ = σ(z3)', () => {
    const { cursor } = engineTo(9)
    const z = snapOp('z3', Array.from(cursor.tensors.zPost[2]!.data))
    const exp = expandScalar({ kind: 'sigmoid', z: z.op, index: 0 })
    expectClose(exp.value, cursor.tensors.h[2]!.data[0]!, 'yhat')
  })

  it('bce: L = −[y·ln ŷ + (1−y)·ln(1−ŷ)]', () => {
    const { cursor } = engineTo(10)
    const p = snapOp('ŷ', Array.from(cursor.tensors.h[2]!.data))
    const t = snapOp('y', Array.from(cursor.y.data))
    const exp = expandScalar({ kind: 'bce', p: p.op, t: t.op })
    expectClose(exp.value, cursor.tensors.L!.data[0]!, 'L')
  })
})

describe('инвариант «drill-down = движок» per-op (урок 1: identity + mse, D-51)', () => {
  it('identity: ŷ = z — значение без изменения', () => {
    const { cursor } = lesson1To(3)
    const z = snapOp('z', Array.from(cursor.tensors.zPost[0]!.data))
    const exp = expandScalar({ kind: 'identity', z: z.op, index: 0 })
    expectClose(exp.value, cursor.tensors.h[0]!.data[0]!, 'yhat')
  })

  it('mse: L = (ŷ − y)²', () => {
    const { cursor } = lesson1To(4)
    const p = snapOp('ŷ', Array.from(cursor.tensors.h[0]!.data))
    const t = snapOp('y', Array.from(cursor.y.data))
    const exp = expandScalar({ kind: 'mse', p: p.op, t: t.op })
    expectClose(exp.value, cursor.tensors.L!.data[0]!, 'L')
  })

  it('mse-grad: ∂L/∂ŷ = 2(ŷ − y)', () => {
    const { cursor } = lesson1To(5)
    const p = snapOp('ŷ', Array.from(cursor.tensors.h[0]!.data))
    const t = snapOp('y', Array.from(cursor.y.data))
    const exp = expandScalar({ kind: 'mse-grad', p: p.op, t: t.op })
    expectClose(exp.value, cursor.tensors.h[0]!.grad![0]!, 'dyhat')
  })

  it('identity-grad: ∂L/∂z = ∂L/∂ŷ (проходная ∂ = 1)', () => {
    const { cursor } = lesson1To(6)
    const gOut = snapOp('∂L/∂ŷ', Array.from(cursor.tensors.h[0]!.grad!))
    const exp = expandScalar({ kind: 'identity-grad', gOut: gOut.op, index: 0 })
    expectClose(exp.value, cursor.tensors.zPost[0]!.grad![0]!, 'dz')
  })

  it('градиенты урока 1 по шагам: ∂L/∂b (add-grad), затем ∂L/∂W и обновление W (matvec-grad, sgd)', () => {
    // 4.1 (UAT 2026-12-03 №8): walk урока 1 = 7 оп — вес-градиент matvec-grad 6-й, sgd 7-й
    const { model, cursor } = lesson1To(6)
    const gOut = snapOp('∂L/∂z', Array.from(cursor.tensors.zPost[0]!.grad!))
    const x = snapOp('x', Array.from(cursor.x.data))
    const dW = expandScalar({ kind: 'matvec-grad-w', gOut: gOut.op, x: x.op, row: 0, col: 0 })
    expectClose(dW.value, model.weights[0]!.grad![0]!, 'dW')
    const db = expandScalar({ kind: 'add-grad', gOut: gOut.op, index: 0 })
    expectClose(db.value, model.biases[0]!.grad![0]!, 'db')
    const wBefore = snapOp('W', tensorValuesOf(model.weights[0]!) as number[][])
    const g = snapOp('∂L/∂W', Array.from(model.weights[0]!.grad!))
    cursor.advance()
    const upd = expandScalar({ kind: 'sgd', w: wBefore.op, g: g.op, lr: LESSON1_SCENARIO.lr, index: 0 })
    expectClose(upd.value, model.weights[0]!.data[0]!, 'W после sgd')
  })
})

describe('инвариант «drill-down = движок» per-op (спираль, backward-градиенты)', () => {
  it('bce-grad: ∂L/∂ŷ = (ŷ−y)/(ŷ(1−ŷ))', () => {
    const { cursor } = engineTo(11)
    const p = snapOp('ŷ', Array.from(cursor.tensors.h[2]!.data))
    const t = snapOp('y', Array.from(cursor.y.data))
    const exp = expandScalar({ kind: 'bce-grad', p: p.op, t: t.op })
    expectClose(exp.value, cursor.tensors.h[2]!.grad![0]!, 'dyhat')
  })

  it('sigmoid-grad: ∂L/∂z3 = ∂L/∂ŷ · ŷ(1−ŷ)', () => {
    const { cursor } = engineTo(12)
    const out = snapOp('ŷ', Array.from(cursor.tensors.h[2]!.data))
    const gOut = snapOp('∂L/∂ŷ', Array.from(cursor.tensors.h[2]!.grad!))
    const exp = expandScalar({ kind: 'sigmoid-grad', out: out.op, gOut: gOut.op, index: 0 })
    expectClose(exp.value, cursor.tensors.zPost[2]!.grad![0]!, 'dz3')
  })

  it('matvec-grad (слой 3): ∂L/∂W3[0,i] = ∂L/∂z3·a2[i] — все 3 веса; add-grad: ∂L/∂b3', () => {
    const { model, cursor } = engineTo(14)
    const gOut = snapOp('∂L/∂z3', Array.from(cursor.tensors.zPost[2]!.grad!))
    const a2 = snapOp('a2', Array.from(cursor.tensors.h[1]!.data))
    for (let i = 0; i < 3; i++) {
      const exp = expandScalar({ kind: 'matvec-grad-w', gOut: gOut.op, x: a2.op, row: 0, col: i })
      expectClose(exp.value, model.weights[2]!.grad![i]!, `dW3[0,${String(i)}]`)
    }
    const db3 = expandScalar({ kind: 'add-grad', gOut: gOut.op, index: 0 })
    expectClose(db3.value, model.biases[2]!.grad![0]!, 'db3')
  })

  it('matvec-grad-x (слой 3): ∂L/∂a2[i] = Σ_j W3[j,i]·∂L/∂z3[j]', () => {
    const { model, cursor } = engineTo(14)
    const w = snapOp('W3', tensorValuesOf(model.weights[2]!) as number[][])
    const gOut = snapOp('∂L/∂z3', Array.from(cursor.tensors.zPost[2]!.grad!))
    for (let i = 0; i < 3; i++) {
      const exp = expandScalar({ kind: 'matvec-grad-x', w: w.op, gOut: gOut.op, col: i })
      expectClose(exp.value, cursor.tensors.h[1]!.grad![i]!, `da2[${String(i)}]`)
    }
  })

  it('tanh-grad (слой 2): ∂L/∂z2[i] = ∂L/∂a2[i]·(1−a2[i]²)', () => {
    const { cursor } = engineTo(15)
    const a = snapOp('a2', Array.from(cursor.tensors.h[1]!.data))
    const gOut = snapOp('∂L/∂a2', Array.from(cursor.tensors.h[1]!.grad!))
    for (let i = 0; i < 3; i++) {
      const exp = expandScalar({ kind: 'tanh-grad', a: a.op, gOut: gOut.op, index: i })
      expectClose(exp.value, cursor.tensors.zPost[1]!.grad![i]!, `dz2[${String(i)}]`)
    }
  })

  it('matvec-grad (слой 2): ∂L/∂W2 — все 9 весов; ∂L/∂b2', () => {
    const { model, cursor } = engineTo(17)
    const gOut = snapOp('∂L/∂z2', Array.from(cursor.tensors.zPost[1]!.grad!))
    const a1 = snapOp('a1', Array.from(cursor.tensors.h[0]!.data))
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 3; i++) {
        const exp = expandScalar({ kind: 'matvec-grad-w', gOut: gOut.op, x: a1.op, row: j, col: i })
        expectClose(exp.value, model.weights[1]!.grad![j * 3 + i]!, `dW2[${String(j)},${String(i)}]`)
      }
      const db2 = expandScalar({ kind: 'add-grad', gOut: gOut.op, index: j })
      expectClose(db2.value, model.biases[1]!.grad![j]!, `db2[${String(j)}]`)
    }
  })

  it('matvec-grad-x (слой 2): ∂L/∂a1[i] = Σ_j W2[j,i]·∂L/∂z2[j]', () => {
    const { model, cursor } = engineTo(17)
    const w = snapOp('W2', tensorValuesOf(model.weights[1]!) as number[][])
    const gOut = snapOp('∂L/∂z2', Array.from(cursor.tensors.zPost[1]!.grad!))
    for (let i = 0; i < 3; i++) {
      const exp = expandScalar({ kind: 'matvec-grad-x', w: w.op, gOut: gOut.op, col: i })
      expectClose(exp.value, cursor.tensors.h[0]!.grad![i]!, `da1[${String(i)}]`)
    }
  })

  it('tanh-grad (слой 1): ∂L/∂z1[i] = ∂L/∂a1[i]·(1−a1[i]²)', () => {
    const { cursor } = engineTo(18)
    const a = snapOp('a1', Array.from(cursor.tensors.h[0]!.data))
    const gOut = snapOp('∂L/∂a1', Array.from(cursor.tensors.h[0]!.grad!))
    for (let i = 0; i < 3; i++) {
      const exp = expandScalar({ kind: 'tanh-grad', a: a.op, gOut: gOut.op, index: i })
      expectClose(exp.value, cursor.tensors.zPost[0]!.grad![i]!, `dz1[${String(i)}]`)
    }
  })

  it('matvec-grad (слой 1): ∂L/∂W1 — все 6 весов; ∂L/∂b1', () => {
    const { model, cursor } = engineTo(20)
    const gOut = snapOp('∂L/∂z1', Array.from(cursor.tensors.zPost[0]!.grad!))
    const x = snapOp('x', Array.from(cursor.x.data))
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 2; i++) {
        const exp = expandScalar({ kind: 'matvec-grad-w', gOut: gOut.op, x: x.op, row: j, col: i })
        expectClose(exp.value, model.weights[0]!.grad![j * 2 + i]!, `dW1[${String(j)},${String(i)}]`)
      }
      const db1 = expandScalar({ kind: 'add-grad', gOut: gOut.op, index: j })
      expectClose(db1.value, model.biases[0]!.grad![j]!, `db1[${String(j)}]`)
    }
  })

  it('matvec-grad-x (слой 1): ∂L/∂x[i] = Σ_j W1[j,i]·∂L/∂z1[j]', () => {
    const { model, cursor } = engineTo(20)
    const w = snapOp('W1', tensorValuesOf(model.weights[0]!) as number[][])
    const gOut = snapOp('∂L/∂z1', Array.from(cursor.tensors.zPost[0]!.grad!))
    for (let i = 0; i < 2; i++) {
      const exp = expandScalar({ kind: 'matvec-grad-x', w: w.op, gOut: gOut.op, col: i })
      expectClose(exp.value, cursor.x.grad![i]!, `dx[${String(i)}]`)
    }
  })

  it('sgd: W3[i] после = W3[i] − η·∂L/∂W3[i] (снапшоты «до» + градиенты)', () => {
    // sgd ещё не исполнена
    const { model, cursor } = engineTo(20)
    const wBefore = snapOp('W3', tensorValuesOf(model.weights[2]!) as number[][])
    const g = snapOp('∂L/∂W3', Array.from(model.weights[2]!.grad!))
    const wBeforeValues = Array.from(model.weights[2]!.data)
    // оп 20: sgd мутирует веса
    cursor.advance()
    expect(cursor.done, 'sgd — последняя операция сэмпла').toBe(true)
    for (let i = 0; i < 3; i++) {
      const exp = expandScalar({ kind: 'sgd', w: wBefore.op, g: g.op, lr: cursor.lr, index: i })
      expectClose(exp.value, model.weights[2]!.data[i]!, `W3[${String(i)}] после sgd`)
    }
    // «до»-снапшот не совпадает с «после» — раскрытие действительно пересчитывает update
    expect(wBeforeValues[0]).not.toBe(model.weights[2]!.data[0]!)
  })
})

describe('ленивость экспандеров (R1 §4.4 Р-4)', () => {
  it('цепочка не строится до первого запроса .value; снапшоты читаются один раз и кэшируются', () => {
    const { model, cursor } = engineTo(1)
    const w = snapOp('W1', tensorValuesOf(model.weights[0]!) as number[][])
    const x = snapOp('x', Array.from(cursor.x.data))
    const exp = expandScalar({ kind: 'matvec', w: w.op, x: x.op, row: 1 })
    expect(exp.computed, 'запрос раскрытия ничего не вычисляет').toBe(false)
    expect(w.reads(), 'операнд W1 не читается до запроса').toBe(0)
    expect(x.reads(), 'операнд x не читается до запроса').toBe(0)
    const value = exp.value
    expect(exp.computed, 'первое обращение строит цепочку').toBe(true)
    expect(w.reads(), 'снапшот W1 прочитан ровно один раз').toBe(1)
    expect(x.reads(), 'снапшот x прочитан ровно один раз').toBe(1)
    expect(exp.value, 'повторное обращение — из кэша').toBe(value)
    expect(w.reads(), 'кэш не перечитывает операнды').toBe(1)
    expect(exp.formula, 'формула тоже из кэша').toContain('W1[1,0]·x[0]')
    expect(w.reads()).toBe(1)
  })
})

describe('формулы с подстановкой чисел (данные тултипов 01.1-04)', () => {
  it('matvec: символы + подставленные числа в порядке суммирования + результат', () => {
    const { model, cursor } = engineTo(1)
    const w = snapOp('W1', tensorValuesOf(model.weights[0]!) as number[][])
    const x = snapOp('x', Array.from(cursor.x.data))
    const exp = expandScalar({ kind: 'matvec', w: w.op, x: x.op, row: 1 })
    expect(exp.formula).toBe('W1[1,0]·x[0] + W1[1,1]·x[1] = −0.1401·0.02022 + 0.06159·−0.01034 = −0.00347')
  })

  it('градиент matvec: цепочка «∂L/∂W1[j,i] = ∂L/∂z1[j] · x[i]» с числами', () => {
    const { cursor } = engineTo(20)
    const gOut = snapOp('∂L/∂z1', Array.from(cursor.tensors.zPost[0]!.grad!))
    const x = snapOp('x', Array.from(cursor.x.data))
    const exp = expandScalar({ kind: 'matvec-grad-w', gOut: gOut.op, x: x.op, row: 0, col: 0 })
    expect(exp.formula).toBe('∂L/∂z1[0]·x[0] = −0.03002·0.02022 = −0.000607')
  })

  it('sgd: W = W − η·∂L/∂W с числами (η = 0.3)', () => {
    const { model } = engineTo(20)
    const w = snapOp('W3', tensorValuesOf(model.weights[2]!) as number[][])
    const g = snapOp('∂L/∂W3', Array.from(model.weights[2]!.grad!))
    const exp = expandScalar({ kind: 'sgd', w: w.op, g: g.op, lr: SPIRAL_SCENARIO.lr, index: 0 })
    expect(exp.formula).toBe('W3[0] − η·∂L/∂W3[0] = −0.2405 − 0.3·−0.06949 = −0.2196')
  })
})

describe('скалярное ядро Value (micrograd-механика)', () => {
  it('backward топологически раскручивает граф; повторное использование узла даёт сумму путей', () => {
    const a = new Value(2, { label: 'a' })
    const b = new Value(-3, { label: 'b' })
    // c = a·b + a = −4
    const c = add(mul(a, b), a)
    backward(c)
    expect(c.data).toBe(-4)
    expect(a.grad, 'dc/da = b + 1').toBe(-2)
    expect(b.grad, 'dc/db = a').toBe(2)
  })

  it('tanh/sigmoid/log/div: локальные производные против аналитических', () => {
    const z = new Value(0.7, { label: 'z' })
    backward(div(tanh(z), new Value(2, { label: '2' })))
    expect(z.grad).toBeCloseTo((1 - Math.tanh(0.7) ** 2) / 2, 15)

    const u = new Value(0.5, { label: 'u' })
    backward(log(sigmoid(u)))
    // d/du ln(σ(u)) = 1−σ(u)
    expect(u.grad).toBeCloseTo(1 - 1 / (1 + Math.exp(-0.5)), 15)
  })
})
