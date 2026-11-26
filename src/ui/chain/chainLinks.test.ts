/**
 * Модель звеньев «формулы-хребта» (план 01.2-01; цепь-станций — 01.2-04;
 * граф вычислений — 01.2-06): цепь звеньев — спираль (D-52): x → z1 → a1 →
 * z2 → a2 → z3 → ŷ(yhat) → L → W; линейные уроки (D-51): x → z → ŷ(yhat) →
 * L → W. Каждый символ формулы сети отображается ровно в одно звено;
 * заголовки звеньев — символ формулы первым (Gap 6 UAT). Геометрия звена =
 * ГРУППА звеньев графа вычислений (inventory.segmentGroups): выбор символа
 * формулы подсвечивает группу графа. Формулы звеньев — из opMeta сценария
 * (z1 = matvec+add → «z1 = W1·x + b1»).
 *
 * 02-05: данные параметризованы спеком (chainOf/buildInventory); план 04-06
 * (D-54 — библиотека ровно трёх уроков): mapping-гейты прогоняются на всех
 * трёх уроках.
 */

import { describe, expect, it } from 'vitest'
import { chainOf } from './links'
import { geometryOf, type GeometryContext, type SegmentGeometry } from './geometry'
import { buildInventory } from '../graph/inventory'
import { LESSON1_SCENARIO, LESSON2_SCENARIO, SPIRAL_SCENARIO, type ScenarioModel } from '../../run/scenario'

/** Контекст геометрии спека (рёбра/группы + символы). */
function contextOf(spec: ScenarioModel): GeometryContext {
  const inv = buildInventory(spec)
  const chain = chainOf(spec)
  return { edges: inv.edges, segmentGroups: inv.segmentGroups, symbolToSegment: chain.symbolToSegment, symbolNodes: chain.symbolNodes }
}

function geometrySize(g: SegmentGeometry): number {
  return g.nodes.size + g.edges.size
}

/** Символ → звено: каждый ровно в одно звено и числится в нём (любой спек). */
function mappingGates(spec: ScenarioModel, label: string, formulaSymbols: readonly string[]): void {
  const chain = chainOf(spec)
  it(`${label}: каждый символ формулы отображается ровно в одно звено и числится в нём`, () => {
    expect(new Set(Object.keys(chain.symbolToSegment))).toEqual(new Set(formulaSymbols))
    for (const sym of formulaSymbols) {
      const segId = chain.symbolToSegment[sym] as unknown
      expect(segId, `${label}: символ «${sym}» отображается в звено`).toBeDefined()
      const segs = chain.segments.filter((s) => s.id === segId)
      expect(segs, `${label}: звено «${String(segId)}» существует и единственно`).toHaveLength(1)
      expect(segs[0]!.symbols, `${label}: символ «${sym}» числится в звене`).toContain(sym)
    }
  })
  it(`${label}: RU-строки и формулы всех звеньев непустые; заголовки начинаются с символа`, () => {
    for (const s of chain.segments) {
      expect(s.title.trim().length, `${label}: title звена ${s.id}`).toBeGreaterThan(0)
      expect(s.formula.trim().length, `${label}: formula звена ${s.id}`).toBeGreaterThan(0)
      const lead = s.id === 'yhat' ? 'ŷ' : s.id
      expect(s.title.startsWith(lead), `${label}: заголовок «${s.title}» начинается с «${lead}»`).toBe(true)
    }
  })
  it(`${label}: геометрия звена = группа графа; геометрия символа непуста и вложена в звено`, () => {
    const ctx = contextOf(spec)
    for (const s of chain.segments) {
      const g = geometryOf(s.id, undefined, ctx)
      const ref = ctx.segmentGroups[s.id]!
      expect([...g.nodes], `${label}: узлы звена ${s.id}`).toEqual([...ref.nodes])
      expect(geometrySize(g), `${label}: геометрия звена ${s.id} непуста`).toBeGreaterThan(0)
      for (const sym of s.symbols) {
        const part = geometryOf(s.id, sym, ctx)
        expect(geometrySize(part), `${label}: геометрия ${s.id}/${sym}`).toBeGreaterThan(0)
        for (const n of part.nodes) expect(g.nodes.has(n), `${label}: ${s.id}/${sym}: узел ${n} ∈ звену`).toBe(true)
      }
    }
  })
  it(`${label}: вся геометрия ссылается только на узлы контракта; каждый узел покрыт звеном`, () => {
    const ctx = contextOf(spec)
    const covered = new Set<string>()
    for (const s of chain.segments) geometryOf(s.id, undefined, ctx).nodes.forEach((n) => covered.add(n))
    expect([...covered].sort()).toEqual([...buildInventory(spec).nodes.map((n) => n.id)].sort())
  })
}

describe('chainLinks спирали: 9 звеньев в порядке цепи (x → z1 → a1 → z2 → a2 → z3 → ŷ → L → W)', () => {
  const spec = SPIRAL_SCENARIO
  const chain = chainOf(spec)

  it('порядок цепи: x → z1 → a1 → z2 → a2 → z3 → yhat → L → W', () => {
    expect(chain.segments.map((s) => s.id)).toEqual(['x', 'z1', 'a1', 'z2', 'a2', 'z3', 'yhat', 'L', 'W'])
  })

  it('формулы звеньев собираются из opMeta: z1/z2/z3 — склейка matvec+add, остальные — формулы оп', () => {
    const byId = new Map(chain.segments.map((s) => [s.id, s]))
    expect(byId.get('z1')!.formula).toBe('z1 = W1·x + b1')
    expect(byId.get('z2')!.formula).toBe('z2 = W2·a1 + b2')
    expect(byId.get('z3')!.formula).toBe('z3 = W3·a2 + b3')
    // a1 = tanh(z1), a2 = tanh(z2)
    expect(byId.get('a1')!.formula).toBe(spec.ops[2]!.formula)
    expect(byId.get('a2')!.formula).toBe(spec.ops[5]!.formula)
    // ŷ = σ(z3)
    expect(byId.get('yhat')!.formula).toBe(spec.ops[8]!.formula)
    // bce
    expect(byId.get('L')!.formula).toBe(spec.ops[9]!.formula)
  })

  it('symbolToSegment: две активации tanh1/tanh2 различимы — каждый символ ровно в одно звено', () => {
    expect(chain.symbolToSegment).toEqual({
      x: 'x',
      W1: 'z1',
      b1: 'z1',
      tanh1: 'a1',
      W2: 'z2',
      b2: 'z2',
      tanh2: 'a2',
      W3: 'z3',
      b3: 'z3',
      σ: 'yhat',
      ŷ: 'yhat',
      y: 'L',
      L: 'L',
      η: 'W',
      '∂L/∂W': 'W',
    })
  })

  it('звено a1 = tanh-опы + a1-значения (3 + 3); звено W — все 25 параметров, update-узла нет (2.1-01)', () => {
    const ctx = contextOf(spec)
    const a1 = geometryOf('a1', undefined, ctx)
    expect(a1.nodes.size).toBe(6)
    expect([...a1.nodes].filter((id) => id.startsWith('op:tanh1'))).toHaveLength(3)
    expect([...a1.nodes].filter((id) => id.startsWith('a1['))).toHaveLength(3)
    const w = geometryOf('W', undefined, ctx)
    expect(w.nodes.has('op:update')).toBe(false)
    expect([...w.nodes].filter((id) => /^W[123]\[|^b[123]\[/.test(id))).toHaveLength(25)
  })
})

describe('chainLinks урока 1: цепь из 5 звеньев x → z → ŷ → L → W (D-51)', () => {
  const spec = LESSON1_SCENARIO
  const chain = chainOf(spec)

  it('порядок цепи: x → z → yhat → L → W; звено W — 2 параметра, update-узла нет (2.1-01)', () => {
    expect(chain.segments.map((s) => s.id)).toEqual(['x', 'z', 'yhat', 'L', 'W'])
    const ctx = contextOf(spec)
    const w = geometryOf('W', undefined, ctx)
    expect(w.nodes.has('op:update')).toBe(false)
    expect([...w.nodes].filter((id) => id === 'W[0]' || id === 'b[0]')).toHaveLength(2)
  })

  it('формула звена z — склейка matvec+add: «z = W·x + b»; ŷ — проходная (без активации), L — формула mse-опы', () => {
    const byId = new Map(chain.segments.map((s) => [s.id, s]))
    expect(byId.get('z')!.formula).toBe('z = W·x + b')
    expect(byId.get('yhat')!.formula).toBe('ŷ = z')
    expect(byId.get('L')!.formula).toBe(spec.ops[2]!.formula)
  })

  it('symbolToSegment урока 1: W и b выбирают z; ŷ — прогноз (без активации)', () => {
    expect(chain.symbolToSegment).toEqual({
      x: 'x',
      W: 'z',
      b: 'z',
      ŷ: 'yhat',
      y: 'L',
      L: 'L',
      η: 'W',
      '∂L/∂W': 'W',
    })
  })
})

const SPIRAL_SYMBOLS = ['x', 'W1', 'b1', 'tanh1', 'W2', 'b2', 'tanh2', 'W3', 'b3', 'σ', 'ŷ', 'y', 'L', 'η', '∂L/∂W'] as const
const LINEAR_SYMBOLS = ['x', 'W', 'b', 'ŷ', 'y', 'L', 'η', '∂L/∂W'] as const

mappingGates(SPIRAL_SCENARIO, 'спираль', SPIRAL_SYMBOLS)
mappingGates(LESSON1_SCENARIO, 'урок 1', LINEAR_SYMBOLS)
mappingGates(LESSON2_SCENARIO, 'урок 2', LINEAR_SYMBOLS)
