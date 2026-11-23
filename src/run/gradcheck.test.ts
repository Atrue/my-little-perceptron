import { describe, expect, it } from 'vitest'
import { LESSON1_SCENARIO, LESSON2_SCENARIO, NEURON_SCENARIO, type ScenarioModel } from './scenario'
import { flatWeights } from './stepRecords'
import { buildModel, SampleCursor, type ModelSpec } from '../tensor'

/**
 * Central-difference gradcheck (NFR-02, методология torch.autograd.gradcheck):
 * численная производная ∂L/∂θ = (L(θ+h) − L(θ−h)) / 2h НЕ использует
 * аналитические формулы движка — независимая проверка знаков и формул
 * градиентов. Исполняется ДО фиксации эталон-констант: двухступенчатая
 * честность против самозамкнутого эталона (снял с движка → сверил движком).
 *
 * Параметризована спеком (оба — один слой, walk 3K+2+2K+1, loss-опа
 * LOSS_OP = 3·net.length): neuron (σ+BCE) и урок 1 «2x+10» (identity+MSE,
 * D-51) — численная производная проверяет новые ops mse/identity без
 * аналитики движка.
 */

const H = 1e-6
const TOL = 1e-4

/** Спецы с персёрбированным плоским весом первого слоя (раскладка flatWeights: W1, b1). */
function specWithFlatWeight(spec: ScenarioModel, flatIndex: number, value: number): ModelSpec {
  const flat = flatWeights(buildModel(spec))
  flat[flatIndex] = value
  const units = spec.net[0]!.units
  const inputs = spec.net[0]!.inputs
  const w1: number[][] = []
  for (let j = 0; j < units; j++) w1.push(flat.slice(j * inputs, (j + 1) * inputs))
  return {
    net: spec.net,
    loss: spec.loss,
    startWeights: { w1, b1: flat.slice(units * inputs) },
  }
}

/** Лосс сэмпла 1 на пересобранном графе (прогон до лосс-опы включительно). */
function lossOf(spec: ScenarioModel, perturbed: ModelSpec): number {
  const model = buildModel(perturbed)
  const sample = spec.samples[0]!
  const cursor = new SampleCursor(model, sample.x, sample.y, spec.lr)
  for (let op = 0; op <= 3 * spec.net.length; op++) cursor.advance()
  return cursor.tensors.L!.data[0]!
}

/** Численная ∂L/∂θ central difference (без аналитических формул движка). */
function numGrad(spec: ScenarioModel, flatIndex: number, orig: number): number {
  return (lossOf(spec, specWithFlatWeight(spec, flatIndex, orig + H)) - lossOf(spec, specWithFlatWeight(spec, flatIndex, orig - H))) / (2 * H)
}

/** Аналитические градиенты параметров первого слоя после полного backward сэмпла 1. */
function analyticGrads(spec: ScenarioModel): { analytic: number[]; orig: number[] } {
  const model = buildModel(spec)
  const sample = spec.samples[0]!
  const cursor = new SampleCursor(model, sample.x, sample.y, spec.lr)
  const gradsDoneOp = spec.ops.length - 2
  for (let op = 0; op <= gradsDoneOp; op++) cursor.advance()
  expect(model.weights[0]!.grad, '∂L/∂W вычислены').not.toBeNull()
  expect(model.biases[0]!.grad, '∂L/∂b вычислены').not.toBeNull()
  return {
    analytic: [...Array.from(model.weights[0]!.grad!), ...Array.from(model.biases[0]!.grad!)],
    orig: flatWeights(model),
  }
}

const CASES: readonly { spec: ScenarioModel; label: string; params: number }[] = [
  { spec: NEURON_SCENARIO, label: 'один нейрон, сэмпл 1', params: 3 },
  { spec: LESSON1_SCENARIO, label: 'урок 1 «2x+10» (mse + identity), сэмпл 1', params: 2 },
  { spec: LESSON2_SCENARIO, label: 'урок 2 «10x+y» (mse + identity, 2 входа), сэмпл 1', params: 3 },
]

for (const { spec, label, params } of CASES) {
  describe(`gradcheck: численная vs аналитическая производная (${label})`, () => {
    it('∂L/∂W[..], ∂L/∂b: |аналитическая − численная| ≤ 1e-4·max(1, |численная|)', () => {
      const { analytic, orig } = analyticGrads(spec)
      expect(analytic).toHaveLength(orig.length)
      expect(orig.length, `${label}: веса + биас`).toBe(params)
      for (let i = 0; i < orig.length; i++) {
        const numeric = numGrad(spec, i, orig[i]!)
        expect(
          Math.abs(analytic[i]! - numeric),
          `параметр #${String(i)}: |${String(analytic[i])} − ${String(numeric)}| ≤ ${String(TOL * Math.max(1, Math.abs(numeric)))}`,
        ).toBeLessThanOrEqual(TOL * Math.max(1, Math.abs(numeric)))
      }
    })

    it('знаки согласованы: численная и аналитическая производные одного знака (ненулевые)', () => {
      const { analytic, orig } = analyticGrads(spec)
      for (let i = 0; i < orig.length; i++) {
        const numeric = numGrad(spec, i, orig[i]!)
        expect(numeric, `параметр #${String(i)}: численная производная ненулевая`).not.toBe(0)
        expect(Math.sign(analytic[i]!), `параметр #${String(i)}: знаки совпадают`).toBe(Math.sign(numeric))
      }
    })
  })
}
