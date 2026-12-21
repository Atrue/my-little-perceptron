import { describe, expect, it } from 'vitest'
import { buildModel, Tensor } from '../../tensor'
import { TrainingRun } from '../../run/trainingRun'
import { LESSON1_SCENARIO, LESSON2_SCENARIO, SPIRAL_SCENARIO } from '../../run/scenario'
import { SCATTER_VIEWBOX, scatterLayout, scatterMap } from './scatterLayout'
import { GRID_N, boundaryGeometry, projectNet } from './boundaryPlane'

/**
 * Юнит-гейты boundaryPlane (4.1-06 Task 1, D-64 п.11): per-урок геометрия
 * по весам проекции — линия урока 1/2, coarse-сетка 24×24 спирали;
 * детерминизм двух вызовов; инвариант «график = движок» — геометрия из
 * проекции живого прогона == ручной пересчёт из run.model.weights/biases.
 */

/** Обратное отображение viewBox → данные (зеркало scatterMap). */
function inverseMap(bounds: { minX: number; maxX: number; minY: number; maxY: number }, v: number, axis: 'x' | 'y'): number {
  if (axis === 'x') return bounds.minX + (v / SCATTER_VIEWBOX) * (bounds.maxX - bounds.minX)
  return bounds.minY + (1 - v / SCATTER_VIEWBOX) * (bounds.maxY - bounds.minY)
}

const LESSON1_BOUNDS = scatterLayout(LESSON1_SCENARIO.samples).bounds
const LESSON2_BOUNDS = scatterLayout(LESSON2_SCENARIO.samples).bounds
const SPIRAL_BOUNDS = scatterLayout(SPIRAL_SCENARIO.samples).bounds

describe('boundaryPlane: линия линейных уроков', () => {
  it('урок 1 — веса (2, 10): обе точки на прямой ŷ = 2x + 10, кламп по y-границам канвы', () => {
    const g = boundaryGeometry({ weights: [[[2]]], biases: [[10]], layers: LESSON1_SCENARIO.net }, LESSON1_BOUNDS)
    expect(g.kind, 'урок 1 — линия').toBe('line')
    if (g.kind !== 'line') return
    const ends = [
      { x: inverseMap(LESSON1_BOUNDS, g.x1, 'x'), y: inverseMap(LESSON1_BOUNDS, g.y1, 'y') },
      { x: inverseMap(LESSON1_BOUNDS, g.x2, 'x'), y: inverseMap(LESSON1_BOUNDS, g.y2, 'y') },
    ]
    for (const p of ends) {
      expect(Math.abs(2 * p.x + 10 - p.y), `точка (${String(p.x)}) на прямой ŷ = 2x + 10`).toBeLessThanOrEqual(1e-9)
      expect(p.x, 'конец внутри x-границ').toBeGreaterThanOrEqual(LESSON1_BOUNDS.minX)
      expect(p.x, 'конец внутри x-границ').toBeLessThanOrEqual(LESSON1_BOUNDS.maxX)
      expect(p.y, 'конец внутри y-границ').toBeGreaterThanOrEqual(LESSON1_BOUNDS.minY)
      expect(p.y, 'конец внутри y-границ').toBeLessThanOrEqual(LESSON1_BOUNDS.maxY)
    }
    // продолжение за канву срезано: 2·minX+10 = 0 < minY → левый конец на minY,
    // 2·maxX+10 = 22 > maxY → правый на maxY
    const onBorder = ends.filter(
      (p) => Math.abs(p.y - LESSON1_BOUNDS.minY) < 1e-9 || Math.abs(p.y - LESSON1_BOUNDS.maxY) < 1e-9,
    )
    expect(onBorder, 'оба конца на y-границах (кламп)').toHaveLength(2)
  })

  it('урок 2 — веса (10, 1, 0): прямая x2 = −10·x1, концы — пересечения с границами канвы', () => {
    const g = boundaryGeometry({ weights: [[[10, 1]]], biases: [[0]], layers: LESSON2_SCENARIO.net }, LESSON2_BOUNDS)
    expect(g.kind, 'урок 2 — линия').toBe('line')
    if (g.kind !== 'line') return
    const ends = [
      { x: inverseMap(LESSON2_BOUNDS, g.x1, 'x'), y: inverseMap(LESSON2_BOUNDS, g.y1, 'y') },
      { x: inverseMap(LESSON2_BOUNDS, g.x2, 'x'), y: inverseMap(LESSON2_BOUNDS, g.y2, 'y') },
    ]
    let slope = 0
    for (const p of ends) {
      expect(Math.abs(10 * p.x + p.y), `точка (${String(p.x)}, ${String(p.y)}) на прямой 10·x1 + x2 = 0`).toBeLessThanOrEqual(1e-9)
      expect(p.x).toBeGreaterThanOrEqual(LESSON2_BOUNDS.minX)
      expect(p.x).toBeLessThanOrEqual(LESSON2_BOUNDS.maxX)
      expect(p.y).toBeGreaterThanOrEqual(LESSON2_BOUNDS.minY)
      expect(p.y).toBeLessThanOrEqual(LESSON2_BOUNDS.maxY)
    }
    slope = (ends[1]!.y - ends[0]!.y) / (ends[1]!.x - ends[0]!.x)
    expect(slope, 'наклон отрезка = −10 (пересечения с y-границами, без кламп-искажения)').toBeCloseTo(-10, 6)
  })
})

describe('boundaryPlane: детерминизм', () => {
  it('два вызова с одинаковыми весами → глубокое равенство (линия и сетка)', () => {
    const l1 = { weights: [[[2]]], biases: [[10]], layers: LESSON1_SCENARIO.net }
    expect(boundaryGeometry(l1, LESSON1_BOUNDS)).toEqual(boundaryGeometry(l1, LESSON1_BOUNDS))
    const spiral = projectNet(buildModel(SPIRAL_SCENARIO), 0)
    expect(boundaryGeometry(spiral, SPIRAL_BOUNDS)).toEqual(boundaryGeometry(spiral, SPIRAL_BOUNDS))
  })
})

describe('boundaryPlane: инвариант «график = движок»', () => {
  it('живой прогон + полный сэмпл (8 шагов цепочки, backward расщеплён): геометрия из проекции run.model == ручной пересчёт весов', () => {
    const run = new TrainingRun(LESSON1_SCENARIO)
    const before = boundaryGeometry(projectNet(run.model, run.version), LESSON1_BOUNDS)
    for (let i = 0; i < LESSON1_SCENARIO.render.steps.length; i++) run.advance()
    const g = boundaryGeometry(projectNet(run.model, run.version), LESSON1_BOUNDS)
    expect(g.kind).toBe('line')
    if (g.kind !== 'line') return
    expect(g, 'линия сдвинулась с шагами sgd').not.toEqual(before)
    // веса после полного сэмпла 1 (эталон 4.1-01: ∂L/∂W = 8, ∂L/∂b = −2, lr 0.02)
    const w = run.model.weights[0]!.data[0]!
    const b = run.model.biases[0]!.data[0]!
    expect([w, b], 'run.model после sgd — (0.84, 5.04)').toEqual([0.84, 5.04])
    // ручной пересчёт: кламп по y = minY → x = (minY − b)/w; справа x = maxX
    // (w·maxX + b = 10.08 внутри [1, 21]); координаты бит-в-бит из весов модели
    const { mapX, mapY } = scatterMap(LESSON1_BOUNDS)
    const xLeft = (LESSON1_BOUNDS.minY - b) / w
    const yRight = w * LESSON1_BOUNDS.maxX + b
    expect(Math.abs(g.x1 - mapX(xLeft)), 'левый конец из run.model.weights бит-в-бит').toBeLessThanOrEqual(1e-9)
    expect(Math.abs(g.y1 - mapY(LESSON1_BOUNDS.minY)), 'левый конец клампнут по y = minY').toBeLessThanOrEqual(1e-9)
    expect(Math.abs(g.x2 - mapX(LESSON1_BOUNDS.maxX)), 'правый конец на x = maxX').toBeLessThanOrEqual(1e-9)
    expect(Math.abs(g.y2 - mapY(yRight)), 'правый конец по ŷ(maxX) из весов модели').toBeLessThanOrEqual(1e-9)
  })
})

describe('boundaryPlane: coarse-сетка спирали', () => {
  it('сетка 24×24 = 576 тайлов; классы согласованы со знаками forward живой сети; подложка двухцветная', () => {
    expect(GRID_N, 'константа coarse-сетки').toBe(24)
    const spiral = projectNet(buildModel(SPIRAL_SCENARIO), 0)
    const g = boundaryGeometry(spiral, SPIRAL_BOUNDS)
    expect(g.kind, 'спираль — граница-сетка').toBe('grid')
    if (g.kind !== 'grid') return
    expect(g.cells, '24×24 = 576 тайлов').toHaveLength(GRID_N * GRID_N)
    const cell = SCATTER_VIEWBOX / GRID_N
    const evalNet = buildModel(SPIRAL_SCENARIO)
    const probe: readonly (readonly [number, number])[] = [
      [0, 0],
      [7, 3],
      [12, 12],
      [23, 23],
      [5, 18],
      [18, 5],
    ]
    for (const [i, j] of probe) {
      // центр тайла (i, j) в данных: экранная строка j сверху вниз, столбец i слева направо
      const cx = SPIRAL_BOUNDS.minX + ((i + 0.5) * (SPIRAL_BOUNDS.maxX - SPIRAL_BOUNDS.minX)) / GRID_N
      const cy = SPIRAL_BOUNDS.maxY - ((j + 0.5) * (SPIRAL_BOUNDS.maxY - SPIRAL_BOUNDS.minY)) / GRID_N
      const out = evalNet.forward(Tensor.of([cx, cy])).h[2]!.data[0]!
      const tile = g.cells[j * GRID_N + i]!
      expect(tile.cls, `класс тайла (${String(i)}, ${String(j)}) = знак σ выхода сети`).toBe(out >= 0.5 ? 'pos' : 'neg')
      expect(tile.x, 'левый-верхний угол тайла на сетке viewBox/GRID_N').toBe(i * cell)
      expect(tile.y).toBe(j * cell)
    }
    // подложка умеет два класса: при выраженных весах выхода знак σ меняется
    // по пространству (стартовые веса спирали дают один класс везде —
    // необученная сеть, это честное поведение)
    const rigged = {
      weights: [spiral.weights[0]!, spiral.weights[1]!, [[8, 8, 8]]],
      biases: [spiral.biases[0]!, spiral.biases[1]!, [0]],
      layers: SPIRAL_SCENARIO.net,
    }
    const gr = boundaryGeometry(rigged, SPIRAL_BOUNDS)
    expect(gr.kind).toBe('grid')
    if (gr.kind !== 'grid') return
    const rigClasses = new Set(gr.cells.map((c) => c.cls))
    expect(rigClasses.has('pos') && rigClasses.has('neg'), 'подложка двухцветная (pos и neg присутствуют)').toBe(true)
  })
})
