import { describe, expect, it } from 'vitest'
import { ETALON_LESSON1_SAMPLE_1 } from '../../run/etalon-constants'
import { getRun, swapLesson } from '../../run/run'
import { LESSON1_SCENARIO, LESSON2_SCENARIO, SPIRAL_SCENARIO, type NodeBinding, type ScenarioModel } from '../../run/scenario'
import type { SampleCursor } from '../../tensor'
import { bindingGrad, bindingValue } from './graphHint'

/**
 * Юнит-гейты lossChain-биндинга (план 4.1-10, UAT 2026-12-03 №7/№10): значения
 * станций рамки «Лосс» resolve'ятся через существующий expander-конвейер
 * движка — тот же путь, что drill-down (инвариант «drill-down = движок»
 * распространён на граф; T-4.1-05: запрет вью-арифметики, расхождение с
 * ручным пересчётом роняет сборку). Числа — против эталон-констант сэмпла 1
 * (урок 1) и ручного пересчёта формул mse/bce из тех же ŷ/y (rel ≤ 1e-12 —
 * TOL экспандеров, expanders.test.ts).
 *
 * Прогон — через фасад run (синглтон): биндинг читает курсор и
 * sampleOpValues именно текущего прогона; гейт step — до исполненной
 * лосс-опы значения нет («н/д» — стабильный слот).
 */

const TOL = 1e-12

/** Индекс лосс-опы спека (гейт step биндинга; уроки 1–2 — 2, спираль — 9). */
function lossIndexOf(spec: ScenarioModel): number {
  const i = spec.ops.findIndex((o) => o.phase === 'loss')
  if (i < 0) throw new Error(`в ${spec.id} нет лосс-опы`)
  return i
}

/** Биндинг станции лосса: index в плоском списке цепи, step = лосс-опа спека. */
const lossChainB = (spec: ScenarioModel, index: number): NodeBinding => ({
  kind: 'lossChain',
  index,
  step: lossIndexOf(spec),
})

/** Свежий прогон спека; курсор сэмпла 1 после исполненной лосс-опы. */
function cursorAfterLoss(spec: ScenarioModel): SampleCursor {
  swapLesson(spec.id)
  const cursor = getRun().activeCursor
  for (let k = 0; k <= lossIndexOf(spec); k++) cursor.advance()
  return cursor
}

/** rel-гейт NFR-02: |actual − expected| ≤ 1e-12·max(1, |expected|). */
function expectRel(actual: number | undefined, expected: number, ctx: string): void {
  expect(actual, `${ctx}: значение определено`).toBeDefined()
  expect(
    Math.abs(actual! - expected),
    `${ctx}: |${String(actual)} − ${String(expected)}| ≤ 1e-12 (rel)`,
  ).toBeLessThanOrEqual(TOL * Math.max(1, Math.abs(expected)))
}

describe('lossChain: значения станций лосса из expander-цепи (план 4.1-10, UAT 2026-12-03 №7/№10)', () => {
  it('(а) mse, урок 1: lossChain[0] = ŷ−y и [1] = L по эталон-константам сэмпла 1; список — ровно пара станций', () => {
    const spec = LESSON1_SCENARIO
    cursorAfterLoss(spec)
    const out = (op: number): number => (ETALON_LESSON1_SAMPLE_1[op]!.outputs as number[])[0]!
    // привязка к эталон-константам сэмпла 1 (x = −4): ŷ = 1 (add), y = 2, L = 1 (mse)
    expect([out(1), spec.samples[0]!.y, out(2)]).toEqual([1, 2, 1])
    expectRel(bindingValue(lossChainB(spec, 0)), out(1) - spec.samples[0]!.y, 'урок 1: станция «−» = ŷ−y')
    expectRel(bindingValue(lossChainB(spec, 1)), out(2), 'урок 1: станция «²» = L')
    expect(bindingValue(lossChainB(spec, 2)), 'плоский список mse — ровно [ŷ−y, L]').toBeUndefined()
  })

  it('(а) mse, урок 2: ŷ−y и L == ручной пересчёт из живых тензоров того же курсора (rel ≤ 1e-12)', () => {
    const spec = LESSON2_SCENARIO
    const cursor = cursorAfterLoss(spec)
    const yhat = cursor.tensors.h[0]!.data[0]!
    const y = cursor.y.data[0]!
    expectRel(bindingValue(lossChainB(spec, 0)), yhat - y, 'урок 2: станция «−» = ŷ−y')
    expectRel(bindingValue(lossChainB(spec, 1)), (yhat - y) * (yhat - y), 'урок 2: станция «²» = L')
  })

  it('(б) bce, спираль: все шесть значений цепи == ручной пересчёт формулы BCE из тех же ŷ/y (rel ≤ 1e-12)', () => {
    const spec = SPIRAL_SCENARIO
    const cursor = cursorAfterLoss(spec)
    const yhat = cursor.tensors.h[2]!.data[0]!
    const y = cursor.y.data[0]!
    const t1 = y * Math.log(yhat)
    const t2 = (1 - y) * Math.log(1 - yhat)
    // контракт порядка: ln ŷ, y·ln ŷ, ln(1−ŷ), (1−y)·ln(1−ŷ), сумма слагаемых, L
    const expected = [Math.log(yhat), t1, Math.log(1 - yhat), t2, t1 + t2, -(t1 + t2)]
    for (const [i, exp] of expected.entries()) {
      expectRel(bindingValue(lossChainB(spec, i)), exp, `спираль: lossChain[${String(i)}]`)
    }
  })

  it('(в) гейт step: до исполненной лосс-опы — undefined («н/д»), после — число', () => {
    const spec = LESSON1_SCENARIO
    // свежий прогон: ни одной исполненной опы
    swapLesson(spec.id)
    expect(getRun().sampleOpValues[lossIndexOf(spec)], 'лосс-опа ещё не исполнена').toBeUndefined()
    expect(bindingValue(lossChainB(spec, 0)), 'до лосс-опы — «н/д» в стабильном слоте').toBeUndefined()
    cursorAfterLoss(spec)
    expect(bindingValue(lossChainB(spec, 0)), 'после лосс-опы значение доступно').toBeDefined()
  })

  it('(г) детерминизм: два вызова на том же курсоре — бит-идентичны', () => {
    const spec = SPIRAL_SCENARIO
    cursorAfterLoss(spec)
    const first = bindingValue(lossChainB(spec, 3))
    const second = bindingValue(lossChainB(spec, 3))
    expect(first, 'значение станции «·» цепи BCE определено').toBeDefined()
    expect(second, 'повторный вызов — то же число (без пересчёта цепи)').toBe(first)
  })

  it('(д) bindingGrad lossChain → undefined: станция несёт значение, ∂-текста под ней нет', () => {
    cursorAfterLoss(LESSON1_SCENARIO)
    expect(bindingGrad(lossChainB(LESSON1_SCENARIO, 0)), 'mse-станция без ∂').toBeUndefined()
    cursorAfterLoss(SPIRAL_SCENARIO)
    expect(bindingGrad(lossChainB(SPIRAL_SCENARIO, 4)), 'bce-станция без ∂').toBeUndefined()
  })
})
