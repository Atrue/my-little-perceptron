import { describe, expect, it } from 'vitest'
import { LESSON1_SCENARIO, LESSON2_SCENARIO, SPIRAL_SCENARIO } from '../../run/scenario'
import { SCATTER_VIEWBOX, scatterLayout, type ScatterSample } from './scatterLayout'

/**
 * Поведение чистой раскладки scatter (04-05 Task 2): бит-идентичность
 * повторного прогона, границы данных ± 1 (точки строго внутри канвы),
 * вырожденные датасеты не бросают, целочисленные тики в границах,
 * классы точек per-урок (спираль pos/neg по y, линейные — нейтральные),
 * семантика осей per-урок (1 вход — цель y, 2 входа — координата x₂).
 */

describe('scatterLayout: детерминизм', () => {
  it('один и тот же датасет дважды → глубокое равенство (бит-идентичность координат)', () => {
    const a = scatterLayout(SPIRAL_SCENARIO.samples)
    const b = scatterLayout(SPIRAL_SCENARIO.samples)
    expect(a).toEqual(b)
  })
})

describe('scatterLayout: границы и семантика осей per-урок', () => {
  it('урок 1 (1 вход): ось Y — цель y (формула датасета видна глазами), границы данных ± 1', () => {
    const l = scatterLayout(LESSON1_SCENARIO.samples)
    // x ∈ {−4…5}, y = 2x+10 ∈ {2…20} → границы [−5, 6] × [1, 21]
    expect(l.bounds).toEqual({ minX: -5, maxX: 6, minY: 1, maxY: 21 })
  })

  it('урок 2 / спираль (2 входа): ось Y — вторая координата x₂, границы данных ± 1', () => {
    const l2 = scatterLayout(LESSON2_SCENARIO.samples)
    expect(l2.bounds).toEqual({ minX: -2, maxX: 2, minY: -2, maxY: 2 })
    const ys = SPIRAL_SCENARIO.samples.map((s) => s.x[1]!)
    const ls = scatterLayout(SPIRAL_SCENARIO.samples)
    expect(ls.bounds.minY).toBe(Math.min(...ys) - 1)
    expect(ls.bounds.maxY).toBe(Math.max(...ys) + 1)
  })

  it('все точки строго внутри канвы (паддинг границ ± 1)', () => {
    for (const samples of [LESSON1_SCENARIO.samples, LESSON2_SCENARIO.samples, SPIRAL_SCENARIO.samples]) {
      const l = scatterLayout(samples)
      expect(l.points).toHaveLength(samples.length)
      for (const p of l.points) {
        expect(p.x).toBeGreaterThan(0)
        expect(p.x).toBeLessThan(SCATTER_VIEWBOX)
        expect(p.y).toBeGreaterThan(0)
        expect(p.y).toBeLessThan(SCATTER_VIEWBOX)
      }
    }
  })

  it('урок 1: точки лежат на возрастающей прямой (px растёт, экранный py убывает — ось Y вверх)', () => {
    const l = scatterLayout(LESSON1_SCENARIO.samples)
    for (let i = 1; i < l.points.length; i++) {
      expect(l.points[i]!.x).toBeGreaterThan(l.points[i - 1]!.x)
      expect(l.points[i]!.y, 'математическая ось Y: больше цель — выше на экране').toBeLessThan(l.points[i - 1]!.y)
    }
  })

  it('перекрестие нулей: урок 2 — обе оси (0 в границах), урок 1 — только вертикаль', () => {
    const l2 = scatterLayout(LESSON2_SCENARIO.samples)
    expect(l2.axes.x0).not.toBeNull()
    expect(l2.axes.y0).not.toBeNull()
    const l1 = scatterLayout(LESSON1_SCENARIO.samples)
    expect(l1.axes.x0).not.toBeNull()
    expect(l1.axes.y0, 'y-цель урока 1 не содержит 0 — горизонтальной оси нет').toBeNull()
  })

  it('пустой и одноэлементный датасет не бросают (вырожденные границы клампятся)', () => {
    const empty: ScatterSample = []
    expect(() => scatterLayout(empty)).not.toThrow()
    const single = scatterLayout([{ x: [3], y: 4 }])
    expect(single.points).toHaveLength(1)
    expect(single.bounds).toEqual({ minX: 2, maxX: 4, minY: 3, maxY: 5 })
  })
})

describe('scatterLayout: тики', () => {
  it('целочисленные шаги в границах; отсортированы, без дублей; детерминированы', () => {
    for (const samples of [LESSON1_SCENARIO.samples, SPIRAL_SCENARIO.samples]) {
      const l = scatterLayout(samples)
      for (const axis of [l.ticks.x, l.ticks.y]) {
        expect(axis.length).toBeGreaterThan(0)
        for (const v of axis) expect(Number.isInteger(v), `тик ${String(v)} целый`).toBe(true)
      }
      for (const v of l.ticks.x) {
        expect(v).toBeGreaterThanOrEqual(l.bounds.minX)
        expect(v).toBeLessThanOrEqual(l.bounds.maxX)
      }
      for (const v of l.ticks.y) {
        expect(v).toBeGreaterThanOrEqual(l.bounds.minY)
        expect(v).toBeLessThanOrEqual(l.bounds.maxY)
      }
      const tx = l.ticks.x as number[]
      expect(tx).toEqual([...new Set(tx)].sort((a, b) => a - b))
      expect(scatterLayout(samples).ticks).toEqual(l.ticks)
    }
  })

  it('урок 1: тики оси Y из целых шагов 5 (границы [1, 21])', () => {
    const l = scatterLayout(LESSON1_SCENARIO.samples)
    expect(l.ticks.y).toEqual([5, 10, 15, 20])
  })
})

describe('scatterLayout: классы точек', () => {
  it('спираль: класс по y (y=1 → pos, y=0 → neg); метка «пример N» по порядку', () => {
    const l = scatterLayout(SPIRAL_SCENARIO.samples)
    expect(l.points).toHaveLength(50)
    SPIRAL_SCENARIO.samples.forEach((s, i) => {
      expect(l.points[i]!.pointClass).toBe(s.y === 1 ? 'pos' : 'neg')
      expect(l.points[i]!.label).toBe(`пример ${String(i + 1)}`)
    })
  })

  it('линейные уроки: все точки нейтральные', () => {
    for (const l of [scatterLayout(LESSON1_SCENARIO.samples), scatterLayout(LESSON2_SCENARIO.samples)]) {
      for (const p of l.points) expect(p.pointClass).toBe('neutral')
    }
  })
})
