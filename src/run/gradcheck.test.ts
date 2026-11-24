import { describe, expect, it } from 'vitest'
import { activateScenario, activeScenario, LESSON1_SCENARIO, LESSON2_SCENARIO, NEURON_SCENARIO, type ScenarioModel } from './scenario'
import { flatWeights } from './stepRecords'
import { buildModel, SampleCursor, type ModelSpec } from '../tensor'

/**
 * Central-difference gradcheck (NFR-02, методология torch.autograd.gradcheck):
 * численная производная ∂L/∂θ = (L(θ+h) − L(θ−h)) / 2h НЕ использует
 * аналитические формулы движка — независимая проверка знаков и формул
 * градиентов. Исполняется ДО фиксации эталон-констант: двухступенчатая
 * честность против самозамкнутого эталона (снял с движка → сверил движком).
 *
 * Параметризована спеком (walk 3K+2+2K+1, loss-опа LOSS_OP = 3·net.length):
 * neuron (σ+BCE), урок 1 «2x+10» и урок 2 «10x+y» (identity+MSE, D-51) —
 * первый слой; спираль (tanh×2 + sigmoid+BCE, D-52) — отдельным блоком с
 * пертурбацией каждого веса w1..b3 (многослойность).
 */

const H = 1e-6
const TOL = 1e-4

/** Спец с персёрбированным плоским параметром (раскладка flatWeights: W1, b1, W2, b2…). */
function specWithFlatWeight(spec: ScenarioModel, flatIndex: number, value: number): ModelSpec {
  const flat = flatWeights(buildModel(spec))
  flat[flatIndex] = value
  const startWeights: Record<string, number[][] | number[]> = {}
  let at = 0
  for (let k = 0; k < spec.net.length; k++) {
    const units = spec.net[k]!.units
    const inputs = spec.net[k]!.inputs
    const w: number[][] = []
    for (let j = 0; j < units; j++) w.push(flat.slice(at + j * inputs, at + (j + 1) * inputs))
    at += units * inputs
    startWeights[`w${String(k + 1)}`] = w
    startWeights[`b${String(k + 1)}`] = flat.slice(at, at + units)
    at += units
  }
  return { net: spec.net, loss: spec.loss, startWeights }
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

/** Аналитические градиенты всех параметров после полного backward сэмпла 1. */
function analyticGrads(spec: ScenarioModel): { analytic: number[]; orig: number[] } {
  const model = buildModel(spec)
  const sample = spec.samples[0]!
  const cursor = new SampleCursor(model, sample.x, sample.y, spec.lr)
  const gradsDoneOp = spec.ops.length - 2
  for (let op = 0; op <= gradsDoneOp; op++) cursor.advance()
  const analytic: number[] = []
  for (let k = 0; k < model.weights.length; k++) {
    expect(model.weights[k]!.grad, `∂L/∂W${String(k + 1)} вычислены`).not.toBeNull()
    expect(model.biases[k]!.grad, `∂L/∂b${String(k + 1)} вычислены`).not.toBeNull()
    analytic.push(...Array.from(model.weights[k]!.grad!), ...Array.from(model.biases[k]!.grad!))
  }
  return { analytic, orig: flatWeights(model) }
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

describe('gradcheck: спираль — bce-путь, многослойность (пертурбация каждого веса w1..b3, D-52)', () => {
  it('∂L/∂θ всех 25 параметров (W1×6, b1×3, W2×9, b2×3, W3×3, b3): |аналитическая − численная| ≤ 1e-4·max(1, |численная|)', () => {
    const spec = spiralSpec()
    const { analytic, orig } = analyticGrads(spec)
    expect(orig.length, '6+3+9+3+3+1 = 25 плоских параметров').toBe(25)
    expect(analytic).toHaveLength(orig.length)
    for (let i = 0; i < orig.length; i++) {
      const numeric = numGrad(spec, i, orig[i]!)
      expect(
        Math.abs(analytic[i]! - numeric),
        `параметр #${String(i)}: |${String(analytic[i])} − ${String(numeric)}| ≤ ${String(TOL * Math.max(1, Math.abs(numeric)))}`,
      ).toBeLessThanOrEqual(TOL * Math.max(1, Math.abs(numeric)))
    }
  })

  it('знаки согласованы на всех слоях: численная и аналитическая производные одного знака (ненулевые)', () => {
    const spec = spiralSpec()
    const { analytic, orig } = analyticGrads(spec)
    for (let i = 0; i < orig.length; i++) {
      const numeric = numGrad(spec, i, orig[i]!)
      expect(numeric, `параметр #${String(i)}: численная производная ненулевая`).not.toBe(0)
      expect(Math.sign(analytic[i]!), `параметр #${String(i)}: знаки совпадают`).toBe(Math.sign(numeric))
    }
  })
})
