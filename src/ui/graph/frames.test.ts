import { describe, expect, it } from 'vitest'
import { LESSON1_SCENARIO, LESSON2_SCENARIO, SPIRAL_SCENARIO } from '../../run/scenario'
import { buildGraph, graphBounds, NODE_H, NODE_W } from './geometry'
import { FRAME_OP_HALF, FRAME_PAD, frameGeometry, frameOfNode } from './frames'

/**
 * Гейты рамок-нейронов (2.1-03, фикс 4; ревизия ревью UAT 2026-11-17; план
 * 4.1-10 — UAT 2026-12-03 №10): рамка охватывает внутренние веса и вычисления
 * нейрона — параметры (w, b) и операции взвешенной суммы («·», «+») — и НЕ
 * охватывает последующие вычисления (z, a1, ŷ), активации (σ/tanh) и входы;
 * рамка «Лосс» — станции вычисления лосса (lossChain-цепь), итог на слоте L.
 * Геометрия — чистая функция структуры (детерминизм), каждый член существует
 * и принадлежит ровно одной рамке, коробка вмещает членов, не-члены вне
 * коробок. Носители — три урока библиотеки (план 04-06, D-54): уроки 1/2 —
 * нейрон + «Лосс», спираль — семь нейронов + «Лосс».
 */
const LESSONS: readonly (readonly [string, typeof LESSON1_SCENARIO])[] = [
  ['урок 1', LESSON1_SCENARIO],
  ['урок 2', LESSON2_SCENARIO],
  ['спираль', SPIRAL_SCENARIO],
]

describe('frames: рамки трёх уроков (уроки 1/2 — нейрон + «Лосс»; спираль — 7 нейронов + «Лосс»)', () => {
  it('урок 1 и урок 2 — рамки «Нейрон 1, Лосс»; спираль — 8 (нейроны 1–7 + «Лосс», UAT 2026-12-03 №10)', () => {
    expect(LESSON1_SCENARIO.render.frames.map((f) => f.title)).toEqual(['Нейрон 1', 'Лосс'])
    expect(LESSON2_SCENARIO.render.frames.map((f) => f.title)).toEqual(['Нейрон 1', 'Лосс'])
    expect(SPIRAL_SCENARIO.render.frames).toHaveLength(8)
    expect(SPIRAL_SCENARIO.render.frames.map((f) => f.title)).toEqual([
      'Нейрон 1',
      'Нейрон 2',
      'Нейрон 3',
      'Нейрон 4',
      'Нейрон 5',
      'Нейрон 6',
      'Нейрон 7',
      'Лосс',
    ])
  })

  for (const [label, spec] of LESSONS) {
    it(`${label}: каждый член рамки существует в узлах спека; член принадлежит ровно одной рамке`, () => {
      const known = new Set(spec.render.nodes.map((n) => n.id))
      const owner = new Map<string, string>()
      for (const f of spec.render.frames) {
        expect(f.nodes.length, `${f.id}: члены непусты`).toBeGreaterThan(0)
        for (const id of f.nodes) {
          expect(known.has(id), `${f.id}: член ${id} существует`).toBe(true)
          expect(owner.has(id), `${id} не в двух рамках`).toBe(false)
          owner.set(id, f.id)
        }
      }
    })

    it(`${label}: члены — только внутренние веса и вычисления (w, b, «·», «+») и станции лосс-цепи; значения/активации/входы — не члены (ревью UAT; «Лосс» — план 4.1-10)`, () => {
      const members = new Set(spec.render.frames.flatMap((f) => f.nodes))
      for (const n of spec.render.nodes) {
        const internal =
          n.role === 'param' || (n.kind === 'op' && (n.label === '·' || n.label === '+' || n.id.startsWith('op:loss-')))
        if (internal) {
          expect(members.has(n.id), `${n.id} — внутренний вес/вычисление нейрона — член рамки`).toBe(true)
        } else {
          expect(members.has(n.id), `${n.id} (${n.role}${n.kind === 'op' ? ` ${n.label}` : ''}) — последующее вычисление — вне рамки`).toBe(false)
        }
      }
    })

    it(`${label}: output-биндинг и drill у каждой рамки валидны`, () => {
      for (const f of spec.render.frames) {
        expect(f.output.kind, `${f.id}: output-биндинг задан`).toBeTruthy()
        expect(f.drill.length, `${f.id}: drill-реф непуст`).toBeGreaterThan(0)
      }
    })

    it(`${label}: frameGeometry: коробка вмещает всех членов (bbox + PAD); два вызова бит-идентичны`, () => {
      const a = frameGeometry(spec)
      const b = frameGeometry(spec)
      expect(JSON.stringify(a), 'детерминизм геометрии').toBe(JSON.stringify(b))
      const nodes = new Map(buildGraph(spec).nodes.map((n) => [n.id, n]))
      for (const box of a) {
        const frame = spec.render.frames.find((f) => f.id === box.id)!
        for (const id of frame.nodes) {
          const n = nodes.get(id)!
          expect(n.x, `${id} внутри рамки ${box.id} по x`).toBeGreaterThanOrEqual(box.x)
          expect(n.x, `${id} внутри рамки ${box.id} по x`).toBeLessThanOrEqual(box.x + box.w)
          expect(n.y, `${id} внутри рамки ${box.id} по y`).toBeGreaterThanOrEqual(box.y)
          expect(n.y, `${id} внутри рамки ${box.id} по y`).toBeLessThanOrEqual(box.y + box.h)
        }
      }
    })

    it(`${label}: коробки рамок не выходят за канву и не пересекаются между собой`, () => {
      const { w, h } = graphBounds(spec)
      const boxes = frameGeometry(spec)
      for (const box of boxes) {
        expect(box.x, `${box.id}: лево в канве`).toBeGreaterThanOrEqual(0)
        expect(box.y, `${box.id}: верх в канве`).toBeGreaterThanOrEqual(0)
        expect(box.x + box.w, `${box.id}: право в канве`).toBeLessThanOrEqual(w)
        expect(box.y + box.h, `${box.id}: низ в канве`).toBeLessThanOrEqual(h)
      }
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i]!
          const b = boxes[j]!
          const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
          expect(overlap, `рамки ${a.id} и ${b.id} не пересекаются`).toBe(false)
        }
      }
    })

    it(`${label}: не-члены геометрически вне коробок: рамка не накрывает последующие вычисления (z, a1, ŷ, σ/tanh, входы)`, () => {
      const members = new Set(spec.render.frames.flatMap((f) => f.nodes))
      const nodes = buildGraph(spec).nodes
      for (const box of frameGeometry(spec)) {
        for (const n of nodes) {
          if (members.has(n.id)) continue
          const hx = n.kind === 'op' ? FRAME_OP_HALF : NODE_W / 2
          const hy = n.kind === 'op' ? FRAME_OP_HALF : NODE_H / 2
          const overlap = n.x + hx > box.x && n.x - hx < box.x + box.w && n.y + hy > box.y && n.y - hy < box.y + box.h
          expect(overlap, `${n.id} не накрыт коробкой рамки ${box.id}`).toBe(false)
        }
      }
    })
  }

  it('frameOfNode: параметры и «·»/«+» — члены; входы/значения/активации — нет (урок 1)', () => {
    const owner = frameOfNode(LESSON1_SCENARIO)
    expect(owner.get('W[0]'), 'вес — внутри рамки (ревью UAT)').toBe('n1')
    expect(owner.get('b[0]'), 'биас — внутри рамки').toBe('n1')
    expect(owner.get('op:matvec')).toBe('n1')
    expect(owner.get('op:add')).toBe('n1')
    expect(owner.has('x[0]'), 'входы вне рамки').toBe(false)
    expect(owner.has('z'), 'z — последующее вычисление — вне рамки').toBe(false)
    expect(owner.has('op:identity'), 'активация (identity) вне рамки').toBe(false)
    expect(owner.has('ŷ'), 'ŷ вне рамки').toBe(false)
    expect(FRAME_PAD).toBe(12)
    expect(NODE_W).toBe(NODE_H) // квадратные блоки (фикс 5)
  })

  it('frameOfNode спирали: каждый нейрон — своя рамка (n1…n7), лосс-станции — рамка loss; члены не пересекаются', () => {
    const owner = frameOfNode(SPIRAL_SCENARIO)
    expect(owner.size, 'членов рамок — параметры + «·»/«+» нейронов + станции BCE-цепи').toBe(25 + 14 + 6)
    expect(owner.get('W1[0]')).toBe('n1')
    expect(owner.get('op:add1[1]')).toBe('n2')
    expect(owner.get('W2[8]'), 'третий нейрон второго слоя').toBe('n6')
    expect(owner.get('op:matvec3'), 'выходной нейрон').toBe('n7')
    expect(owner.get('b3[0]')).toBe('n7')
    expect(owner.get('op:loss-log'), 'рамка «Лосс» (UAT 2026-12-03 №10)').toBe('loss')
    expect(owner.get('op:loss-neg')).toBe('loss')
    expect(owner.has('op:tanh1[0]'), 'активации вне рамок').toBe(false)
    expect(owner.has('a2[2]'), 'значения активаций вне рамок').toBe(false)
  })
})
