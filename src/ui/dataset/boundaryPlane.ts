/**
 * boundaryPlane (4.1-06, D-64 п.11): чистая геометрия разделяющей плоскости
 * модели по ТЕКУЩИМ весам живого прогона (супрессия D-62 отменена D-64).
 * Per-урок по форме сети: 1 вход — прямая ŷ(x) = w·x + b в плоскости
 * (x, цель); 2 входа + один нейрон — прямая w1·x1 + w2·x2 + b = 0 в
 * плоскости (x₁, x₂); 2 входа + глубокая сеть (спираль) — coarse-сетка
 * GRID_N×GRID_N: центр тайла → forward → знак σ выхода (h[K−1] ≥ 0.5 →
 * 'pos'), TF Playground-подложка. Отрезки честно отсекаются по границам
 * канвы (Liang–Barsky — наклон сохраняется, «кламп к bounds»).
 *
 * Вход — структурная проекция (weights: number[][], biases: number[][],
 * layers — НЕ сам ScenarioNet): чистота и тестируемость; ScatterView
 * снимает проекцию с run.model через projectNet() на смену version прогона.
 * Одинаковые веса → бит-идентичная геометрия (дисциплина двойных прогонов).
 * Инвариант «график = движок»: числа плоскости — из весов модели прогона,
 * прочитанных на месте (без копий модели и пересборки); eval-сеть gridOf
 * построена из тех же чисел и исполняет те же тензорные опы движка —
 * ScenarioNet.forward получает первого внешнего потребителя, бит-в-бит
 * соответствие геометрии весам доказывает юнит-гейт boundaryPlane.test.ts (г).
 */

import { buildModel, Tensor, type LayerSpec, type ScenarioNet } from '../../tensor'
import { SCATTER_VIEWBOX, scatterMap } from './scatterLayout'

/** Константа coarse-сетки спирали (план: 24×24 = 576 тайлов, A5). */
export const GRID_N = 24

/** Структурная проекция сети прогона (НЕ ScenarioNet): weights[k] — матрица
 *  Wk (число[][] — строки-нейроны), biases[k] — вектор биасов слоя k;
 *  version — поколение весов, срезом которого является проекция. */
export interface BoundaryNet {
  readonly weights: readonly number[][][]
  readonly biases: readonly number[][]
  readonly layers: readonly LayerSpec[]
  readonly version?: number
}

/** Тайл coarse-сетки: левый-верхний угол в юнитах viewBox + класс знака. */
export interface BoundaryCell {
  readonly x: number
  readonly y: number
  readonly cls: 'pos' | 'neg'
}

/** Геометрия разделяющей плоскости: линия (линейные уроки) или сетка (спираль). */
export type BoundaryGeometry =
  | { readonly kind: 'line'; readonly x1: number; readonly y1: number; readonly x2: number; readonly y2: number }
  | { readonly kind: 'grid'; readonly cells: readonly BoundaryCell[] }

/** Границы канвы в координатах данных (структурно = scatterLayout.bounds). */
export interface BoundaryBounds {
  readonly minX: number
  readonly maxX: number
  readonly minY: number
  readonly maxY: number
}

/** Точка/прямоугольник в координатах данных плоскости урока. */
interface Vec {
  readonly x: number
  readonly y: number
}

/** Прямая a·u + c·v + d = 0 в координатах данных плоскости. */
interface LineCoeff {
  readonly a: number
  readonly c: number
  readonly d: number
}

/** Срез матрицы весов [units, inputs] → number[][] (row-major Float64Array). */
function rowsOf(t: { readonly data: Float64Array; readonly shape: readonly number[] }): number[][] {
  const rows = t.shape[0]!
  const cols = t.shape[1]!
  const out: number[][] = []
  for (let j = 0; j < rows; j++) out.push(Array.from(t.data.subarray(j * cols, (j + 1) * cols)))
  return out
}

/** Проекция сети прогона в структурный вход геометрии: веса читаются на
 *  месте (Array.from Float64Array — копия малого размера, useMemo по version
 *  в ScatterView), сама модель не пересобирается. version — поколение весов
 *  прогона (счётчик мутаций Float64Array): не читается телом, несёт смену
 *  записи шага в мемо-зависимостях потребителя и в самой проекции. */
export function projectNet(net: ScenarioNet, version: number): BoundaryNet {
  return {
    weights: net.weights.map((w) => rowsOf(w)),
    biases: net.biases.map((b) => Array.from(b.data)),
    layers: net.layers,
    version,
  }
}

/** Коэффициенты прямой модели per-урок: 1 вход — ŷ = w·x + b → w·u − v + b = 0;
 *  2 входа (один нейрон) — w1·x1 + w2·x2 + b = 0. weights[k] — матрица Wk
 *  (строки = нейроны), первая строка — нейрон 1: [w1, w2, …]. */
function lineCoefficients(net: BoundaryNet): LineCoeff {
  const row0 = net.weights[0]?.[0]
  const b0 = net.biases[0]?.[0] ?? 0
  if ((net.layers[0]?.inputs ?? 1) === 1) return { a: row0?.[0] ?? 0, c: -1, d: b0 }
  return { a: row0?.[0] ?? 0, c: row0?.[1] ?? 0, d: b0 }
}

/** Две опорные точки прямой с запасом за границы канвы (параметризация по
 *  менее крутой оси — вертикаль/горизонталь не вырождаются). */
function anchorsOf({ a, c, d }: LineCoeff, bounds: BoundaryBounds): [Vec, Vec] {
  const pad = 1
  if (Math.abs(c) >= Math.abs(a)) {
    const u0 = bounds.minX - pad
    const u1 = bounds.maxX + pad
    return [
      { x: u0, y: -(a * u0 + d) / c },
      { x: u1, y: -(a * u1 + d) / c },
    ]
  }
  const v0 = bounds.minY - pad
  const v1 = bounds.maxY + pad
  return [
    { x: -(c * v0 + d) / a, y: v0 },
    { x: -(c * v1 + d) / a, y: v1 },
  ]
}

/** Liang–Barsky: отсечение отрезка по прямоугольнику (наклон сохраняется —
 *  концы ложатся ровно на пересечения с границами); null — отрезок мимо. */
function clipToRect(p0: Vec, p1: Vec, r: BoundaryBounds): [Vec, Vec] | null {
  let t0 = 0
  let t1 = 1
  const dx = p1.x - p0.x
  const dy = p1.y - p0.y
  const edges: readonly (readonly [number, number])[] = [
    [-dx, p0.x - r.minX],
    [dx, r.maxX - p0.x],
    [-dy, p0.y - r.minY],
    [dy, r.maxY - p0.y],
  ]
  for (const [p, q] of edges) {
    if (p === 0) {
      if (q < 0) return null
      continue
    }
    const t = q / p
    if (p < 0) {
      if (t > t1) return null
      if (t > t0) t0 = t
    } else {
      if (t < t0) return null
      if (t < t1) t1 = t
    }
  }
  return [
    { x: p0.x + t0 * dx, y: p0.y + t0 * dy },
    { x: p0.x + t1 * dx, y: p0.y + t1 * dy },
  ]
}

/** Прямая линейного урока: линия модели, отсечённая по границам канвы,
 *  в юнитах viewBox через ЕДИНЫЙ маппинг scatterMap (без второго масштаба). */
function lineOf(net: BoundaryNet, bounds: BoundaryBounds, viewBox: number): BoundaryGeometry {
  const { mapX, mapY } = scatterMap(bounds, viewBox)
  // вырожденная прямая (веса и биас = 0) — граница по нижнему краю канвы;
  // недостижимо для библиотечных уроков, защита от NaN в SVG
  const fallback = (): BoundaryGeometry => ({
    kind: 'line',
    x1: mapX(bounds.minX),
    y1: mapY(bounds.minY),
    x2: mapX(bounds.maxX),
    y2: mapY(bounds.minY),
  })
  const coeff = lineCoefficients(net)
  if (coeff.a === 0 && coeff.c === 0) return fallback()
  const clipped = clipToRect(...anchorsOf(coeff, bounds), bounds)
  if (clipped === null) return fallback()
  const [q0, q1] = clipped
  return { kind: 'line', x1: mapX(q0.x), y1: mapY(q0.y), x2: mapX(q1.x), y2: mapY(q1.y) }
}

/** Coarse-сетка глубокой сети: центр каждого тайла GRID_N×GRID_N → forward
 *  → знак σ выхода (h[K−1] ≥ 0.5 → 'pos'); eval-сеть — из ТЕХ ЖЕ чисел
 *  весов прогона, тензорные опы движка (ScenarioNet.forward) — геометрия
 *  бит-в-бит соответствует весам модели (юнит-гейт (г)/(д)). */
function gridOf(net: BoundaryNet, bounds: BoundaryBounds, viewBox: number): BoundaryGeometry {
  const startWeights: Record<string, number[][] | number[]> = {}
  net.layers.forEach((_, k) => {
    startWeights[`w${String(k + 1)}`] = net.weights[k] ?? []
    startWeights[`b${String(k + 1)}`] = net.biases[k] ?? []
  })
  const evalNet = buildModel({ net: net.layers, loss: { kind: 'bce' }, startWeights })
  const outLayer = evalNet.layers.length - 1
  const spanX = bounds.maxX - bounds.minX
  const spanY = bounds.maxY - bounds.minY
  const cell = viewBox / GRID_N
  const cells: BoundaryCell[] = []
  for (let j = 0; j < GRID_N; j++) {
    // экранная строка j сверху вниз: верх канвы = maxY (ось Y данных вверх)
    const cy = bounds.maxY - ((j + 0.5) * spanY) / GRID_N
    for (let i = 0; i < GRID_N; i++) {
      const cx = bounds.minX + ((i + 0.5) * spanX) / GRID_N
      const out = evalNet.forward(Tensor.of([cx, cy])).h[outLayer]!.data[0]!
      cells.push({ x: i * cell, y: j * cell, cls: out >= 0.5 ? 'pos' : 'neg' })
    }
  }
  return { kind: 'grid', cells }
}

/** Геометрия разделяющей плоскости per-урок по форме сети: 1 вход — линия;
 *  2 входа + один нейрон — линия; 2 входа + глубокая сеть — сетка. */
export function boundaryGeometry(
  net: BoundaryNet,
  bounds: BoundaryBounds,
  viewBox: number = SCATTER_VIEWBOX,
): BoundaryGeometry {
  const inputCount = net.layers[0]?.inputs ?? 1
  if (inputCount === 1) return lineOf(net, bounds, viewBox)
  if (inputCount === 2) {
    if (net.layers.length === 1 && (net.layers[0]?.units ?? 0) === 1) return lineOf(net, bounds, viewBox)
    return gridOf(net, bounds, viewBox)
  }
  throw new Error(`boundaryPlane: плоскость определена для 1–2 входов, получено ${String(inputCount)}`)
}
