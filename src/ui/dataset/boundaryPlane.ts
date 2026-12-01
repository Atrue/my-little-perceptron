/**
 * boundaryPlane (4.1-06, D-64 п.11): ЗАГЛУШКА RED-фазы — типизированный
 * контракт (GRID_N / BoundaryNet / BoundaryGeometry / projectNet /
 * boundaryGeometry) с пустой реализацией; гейты boundaryPlane.test.ts
 * падают на ассертах планируемого поведения. Реализация — GREEN этого же
 * задания (tracer-цикл).
 */

import { SCATTER_VIEWBOX } from './scatterLayout'
import type { LayerSpec } from '../../tensor'

/** Константа coarse-сетки спирали (план: 24×24 = 576 тайлов). */
export const GRID_N = 0

/** Структурная проекция сети прогона (веса number[][], НЕ ScenarioNet). */
export interface BoundaryNet {
  readonly weights: readonly number[][]
  readonly biases: readonly number[]
  readonly layers: readonly LayerSpec[]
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

/** Заглушка RED: проекция пуста. */
export function projectNet(net: { weights: readonly unknown[]; biases: readonly unknown[]; layers: readonly LayerSpec[] }): BoundaryNet {
  return { weights: [], biases: [], layers: net.layers.slice(0, 0) }
}

/** Заглушка RED: линия-константа в углу канвы независимо от весов. */
export function boundaryGeometry(
  net: BoundaryNet,
  bounds: BoundaryBounds,
  viewBox: number = SCATTER_VIEWBOX,
): BoundaryGeometry {
  return {
    kind: 'line',
    x1: bounds.minX,
    y1: bounds.minY,
    x2: Math.min(viewBox, net.weights.length),
    y2: Math.min(net.biases.length, viewBox),
  }
}
