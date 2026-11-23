import { describe, expect, it } from 'vitest'
import { buildModel, SampleCursor } from '../../tensor'
import { LESSON1_SCENARIO, NEURON_SCENARIO } from './index'

/**
 * Правило первого шага (Pitfall 6, D-31): стартовые константы нейрон-сценария
 * проверяются на ЖИВОМ движке ДО съёма эталон-констант (съём — план 02-09;
 * смена весов после фиксации = пересъём). Гейты: ŷ₀ ∈ [0.3, 0.7] на всех
 * примерах AND (лёгкая «неуверенность» сети), |∂L/∂ŷ| первого шага < 5
 * (полюса BCE не пугают студента), сходимость видна к 3-5 эпохе, точность
 * AND → 100% за разумное число эпох (один нейрон честно решает AND).
 */

const model = buildModel(NEURON_SCENARIO)

/** Полная эпоха на живом движке (per-sample SGD, порядок = движок). */
function runEpoch(): { losses: number[]; correct: boolean[] } {
  const losses: number[] = []
  const correct: boolean[] = []
  for (const s of NEURON_SCENARIO.samples) {
    const c = new SampleCursor(model, s.x, s.y, NEURON_SCENARIO.lr)
    while (!c.done) c.advance()
    const yhat = c.tensors.h[0]!.data[0]!
    losses.push(c.tensors.L!.data[0]!)
    correct.push((yhat >= 0.5) === (s.y >= 0.5))
  }
  return { losses, correct }
}

describe('NEURON_SCENARIO: состав (D-31/A4)', () => {
  it('id neuron; 2 входа → 1 нейрон σ; BCE; lr = 0.5', () => {
    expect(NEURON_SCENARIO.id).toBe('neuron')
    expect(NEURON_SCENARIO.net).toEqual([{ inputs: 2, units: 1, activation: 'sigmoid' }])
    expect(NEURON_SCENARIO.loss).toEqual({ kind: 'bce' })
    expect(NEURON_SCENARIO.lr).toBe(0.5)
  })

  it('датасет AND: 4 примера, первый [1,1]→1 (эталонный сэмпл)', () => {
    expect(NEURON_SCENARIO.samples).toEqual([
      { x: [1, 1], y: 1 },
      { x: [0, 1], y: 0 },
      { x: [1, 0], y: 0 },
      { x: [0, 0], y: 0 },
    ])
  })

  it('8 операций walkthrough: 3 forward + bce + 3 backward-группы + sgd; формулы/нарративы RU непустые', () => {
    expect(NEURON_SCENARIO.ops).toHaveLength(8)
    expect(NEURON_SCENARIO.ops.map((o) => o.op)).toEqual(['matvec', 'add', 'sigmoid', 'bce', 'bce-grad', 'sigmoid-grad', 'matvec-grad', 'sgd'])
    for (const o of NEURON_SCENARIO.ops) {
      expect(o.formula.trim().length, `формула ${o.op}`).toBeGreaterThan(0)
      expect(o.narrative.trim().length, `нарратив ${o.op}`).toBeGreaterThan(0)
    }
  })

  it('рамка-нейрон одна — «Нейрон 1»: члены = веса W, b и «·»/«+» (z/σ/ŷ вне); выход = z, drill z (2.1-03 + ревью UAT)', () => {
    const frame = NEURON_SCENARIO.render.frames[0]!
    expect(NEURON_SCENARIO.render.frames).toHaveLength(1)
    expect(frame.title).toBe('Нейрон 1')
    expect([...frame.nodes].sort()).toEqual(['W[0]', 'W[1]', 'b[0]', 'op:add', 'op:matvec'])
    expect(frame.output).toEqual({ kind: 'tensor', slot: 'zPost', layer: 0, index: 0, step: 1 })
    expect(frame.drill).toBe('z')
  })
})

describe('NEURON_SCENARIO: правило стартовых весов первого шага (Pitfall 6)', () => {
  it('стартовое ŷ = σ(W·x + b) ∈ [0.3, 0.7] на всех примерах AND', () => {
    for (const s of NEURON_SCENARIO.samples) {
      const c = new SampleCursor(buildModel(NEURON_SCENARIO), s.x, s.y, NEURON_SCENARIO.lr)
      c.advance() // matvec
      c.advance() // add
      c.advance() // sigmoid
      const yhat = c.tensors.h[0]!.data[0]!
      expect(yhat, `ŷ₀(${s.x.join(',')}) = ${String(yhat)}`).toBeGreaterThanOrEqual(0.3)
      expect(yhat, `ŷ₀(${s.x.join(',')}) = ${String(yhat)}`).toBeLessThanOrEqual(0.7)
    }
  })

  it('|∂L/∂ŷ| первого шага < 5 на всех примерах (полюса BCE далеко)', () => {
    for (const s of NEURON_SCENARIO.samples) {
      const c = new SampleCursor(buildModel(NEURON_SCENARIO), s.x, s.y, NEURON_SCENARIO.lr)
      for (let k = 0; k < 5; k++) c.advance() // … bce-grad (4-я оп = bce, 5-я = bce-grad)
      const d = c.tensors.h[0]!.grad![0]!
      expect(Math.abs(d), `|∂L/∂ŷ|(${s.x.join(',')}) = ${String(d)}`).toBeLessThan(5)
    }
  })

  it('сходимость: средний лосс 4-й эпохи ниже 1-й; точность AND → 100% за ≤10 эпох', () => {
    const first = runEpoch()
    for (let e = 2; e <= 10; e++) {
      const r = runEpoch()
      if (e === 4) {
        const avg1 = first.losses.reduce((a, b) => a + b, 0) / first.losses.length
        const avg4 = r.losses.reduce((a, b) => a + b, 0) / r.losses.length
        expect(avg4, 'лосс 4-й эпохи ниже 1-й').toBeLessThan(avg1)
      }
      if (r.correct.every(Boolean)) return
    }
    throw new Error('точность AND не достигла 100% за 10 эпох')
  })
})

describe('LESSON1_SCENARIO: состав (D-51/D-53, константы план-ревью 2026-11-20)', () => {
  it('id lesson-1-line; 1 вход → 1 нейрон identity; MSE; lr = 0.02; веса w1=[[1]], b1=[5]', () => {
    expect(LESSON1_SCENARIO.id).toBe('lesson-1-line')
    expect(LESSON1_SCENARIO.net).toEqual([{ inputs: 1, units: 1, activation: 'identity' }])
    expect(LESSON1_SCENARIO.loss).toEqual({ kind: 'mse' })
    expect(LESSON1_SCENARIO.lr).toBe(0.02)
    expect(LESSON1_SCENARIO.startWeights).toEqual({ w1: [[1]], b1: [5] })
  })

  it('датасет: 10 примеров x ∈ {−4…5} → y = 2x+10 без шума; первый [−4] → 2 (эталонный сэмпл)', () => {
    expect(LESSON1_SCENARIO.samples).toHaveLength(10)
    expect(LESSON1_SCENARIO.samples[0]).toEqual({ x: [-4], y: 2 })
    for (const s of LESSON1_SCENARIO.samples) {
      expect(s.y, `y(${s.x[0]}) = 2x+10`).toBe(2 * s.x[0]! + 10)
    }
  })

  it('8 операций walkthrough: matvec/add/identity/mse/mse-grad/identity-grad/affine-grad/sgd; формулы/нарративы RU непустые', () => {
    expect(LESSON1_SCENARIO.ops).toHaveLength(8)
    expect(LESSON1_SCENARIO.ops.map((o) => o.op)).toEqual([
      'matvec',
      'add',
      'identity',
      'mse',
      'mse-grad',
      'identity-grad',
      'affine-grad',
      'sgd',
    ])
    for (const o of LESSON1_SCENARIO.ops) {
      expect(o.formula.trim().length, `формула ${o.op}`).toBeGreaterThan(0)
      expect(o.narrative.trim().length, `нарратив ${o.op}`).toBeGreaterThan(0)
    }
  })
})

describe('LESSON1_SCENARIO: правило первого шага (эмпирика ресёрча — ДО съёма эталон-констант, 02-09)', () => {
  /** Курсор сэмпла 1 урока 1 на свежей модели, исполнено ops операций. */
  function lesson1Cursor(ops: number): { model: ReturnType<typeof buildModel>; cursor: SampleCursor } {
    const fresh = buildModel(LESSON1_SCENARIO)
    const sample = LESSON1_SCENARIO.samples[0]!
    const cursor = new SampleCursor(fresh, sample.x, sample.y, LESSON1_SCENARIO.lr)
    for (let k = 0; k < ops; k++) cursor.advance()
    return { model: fresh, cursor }
  }

  it('первый шаг читаемый: z = −4, ŷ = 1 (не NaN), L = 1 — однозначные числа урока 1', () => {
    const { cursor } = lesson1Cursor(1)
    expect(cursor.tensors.zPre[0]!.data[0]!, 'z = W·x = 1·(−4)').toBe(-4)
    const step2 = lesson1Cursor(2)
    expect(step2.cursor.tensors.zPost[0]!.data[0]!, 'z + b = −4 + 5').toBe(1)
    const step3 = lesson1Cursor(3)
    const yhat = step3.cursor.tensors.h[0]!.data[0]!
    expect(Number.isNaN(yhat), 'ŷ₀ не NaN').toBe(false)
    expect(yhat, 'identity: ŷ = z').toBe(1)
    const step4 = lesson1Cursor(4)
    expect(step4.cursor.tensors.L!.data[0]!, 'L = (1 − 2)²').toBe(1)
  })

  it('градиенты первого шага: ∂L/∂ŷ = −2, ∂L/∂W = +8, ∂L/∂b = −2 (знаки разнообразны)', () => {
    const { cursor } = lesson1Cursor(5)
    expect(cursor.tensors.h[0]!.grad![0]!, '∂L/∂ŷ = 2(ŷ−y)').toBe(-2)
    const done = lesson1Cursor(7)
    expect(done.model.weights[0]!.grad![0]!, '∂L/∂W = ∂L/∂z · x = −2·(−4)').toBe(8)
    expect(done.model.biases[0]!.grad![0]!, '∂L/∂b = ∂L/∂z').toBe(-2)
  })

  it('сходимость: средний MSE эпохи 8 ниже эпохи 1 (данные эмперики: < 0.01 к 11-й)', () => {
    const lesson1Model = buildModel(LESSON1_SCENARIO)
    const epochLoss = (): number[] => {
      const losses: number[] = []
      for (const s of LESSON1_SCENARIO.samples) {
        const c = new SampleCursor(lesson1Model, s.x, s.y, LESSON1_SCENARIO.lr)
        while (!c.done) c.advance()
        losses.push(c.tensors.L!.data[0]!)
      }
      return losses
    }
    const avg = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length
    const first = epochLoss()
    for (let e = 2; e <= 8; e++) {
      const losses = epochLoss()
      if (e === 8) {
        expect(avg(losses), 'MSE 8-й эпохи ниже 1-й').toBeLessThan(avg(first))
      }
    }
  })
})
