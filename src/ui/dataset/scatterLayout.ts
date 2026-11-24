/**
 * Чистая раскладка SVG-scatter «Примеров» (04-05, D-62): датасет урока →
 * координаты/оси/тики в фикс-рованном квадратном viewBox. Никакого DOM/окна —
 * одинаковый датасет даёт бит-идентичную картину (дисциплина двойных прогонов,
 * Pitfall 8; образец — ui/graph/geometry.ts). Per-урок семантика осей:
 * 1 вход — плоскость (x, y-цель) — «формула датасета видна глазами»;
 * 2 входа — плоскость (x₁, x₂). Границы = min/max данных ± 1 единица
 * (паддинг: точки не выходят за канву). Тики — целочисленные шаги.
 * Класс точки: датасет с бинарными метками y ∈ {0,1} → pos/neg (Okabe-Ito),
 * иначе нейтральный (линейные уроки — данные, не акцент).
 */

/** Квадратная канва в юнитах SVG (константа: CSS растягивает по ширине карточки). */
export const SCATTER_VIEWBOX = 320

export type ScatterClass = 'neutral' | 'pos' | 'neg'

export interface ScatterPoint {
  /** Координаты центра точки в юнитах viewBox (строго внутри канвы). */
  readonly x: number
  readonly y: number
  /** Метка точки («пример N»). */
  readonly label: string
  /** Класс точки (спираль pos/neg; линейные — нейтральный). */
  readonly pointClass: ScatterClass
}

/** Перекрестие x=0 / y=0 в юнитах viewBox; null — ноль вне границ. */
export interface ScatterAxes {
  readonly x0: number | null
  readonly y0: number | null
}

export interface ScatterLayout {
  readonly points: readonly ScatterPoint[]
  readonly axes: ScatterAxes
  /** Границы данных ± 1 (канва покрывает ровно их). */
  readonly bounds: { readonly minX: number; readonly maxX: number; readonly minY: number; readonly maxY: number }
  /** Тиковые значения осей (целые, внутри границ; подписи — формат тиков). */
  readonly ticks: { readonly x: readonly number[]; readonly y: readonly number[] }
}

/** Сэмпл датасета урока (подмножество ScenarioModel.samples). */
export type ScatterSample = readonly { readonly x: readonly number[]; readonly y: number }[]

/** Раскладка датасета в квадратный viewBox — чистая функция (RED-скелет). */
export function scatterLayout(samples: ScatterSample, viewBox: number = SCATTER_VIEWBOX): ScatterLayout {
  void samples
  void viewBox
  return {
    points: [],
    axes: { x0: null, y0: null },
    bounds: { minX: 0, maxX: 0, minY: 0, maxY: 0 },
    ticks: { x: [], y: [] },
  }
}
