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

/** Отступ границ канвы от данных (юниты данных): точки не выходят за канву. */
const BOUND_PAD = 1

/** Плоскость точки per-урок: 1 вход → (x, y-цель); 2 входа → (x₁, x₂). */
function planeOf(s: { readonly x: readonly number[]; readonly y: number }): { px: number; py: number } {
  return { px: s.x[0]!, py: s.x.length > 1 ? s.x[1]! : s.y }
}

/** Целочисленный «красивый» шаг тиков: 1/2/5×10^k (не меньше 1), ориентир ~6. */
function tickStepOf(span: number): number {
  const rough = span / 6
  const pow10 = 10 ** Math.floor(Math.log10(Math.max(rough, 1)))
  for (const m of [1, 2, 5, 10]) {
    if (m * pow10 >= rough) return m * pow10
  }
  return 10 * pow10
}

/** Кратные шагу целые значения в границах (округление гасит дрейф float). */
function ticksOf(min: number, max: number): number[] {
  const step = tickStepOf(max - min)
  const out: number[] = []
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) {
    out.push(Math.round(v * 1e6) / 1e6)
  }
  return out
}

/** Границы одной оси: min/max данных ± 1; пустой датасет — [−1, 1]. */
function boundsOf(values: readonly number[]): { min: number; max: number } {
  if (values.length === 0) return { min: -BOUND_PAD, max: BOUND_PAD }
  let min = values[0]!
  let max = values[0]!
  for (const v of values) {
    if (v < min) min = v
    if (v > max) max = v
  }
  return { min: min - BOUND_PAD, max: max + BOUND_PAD }
}

/** Маппинг данных в канву (единый для раскладки и рендера тиков): SVG-y
 *  растёт вниз — экранная координата переворачивается (верх канвы = maxY). */
export function scatterMap(
  bounds: { readonly minX: number; readonly maxX: number; readonly minY: number; readonly maxY: number },
  viewBox: number = SCATTER_VIEWBOX,
): { mapX: (v: number) => number; mapY: (v: number) => number } {
  return {
    mapX: (v) => ((v - bounds.minX) / (bounds.maxX - bounds.minX)) * viewBox,
    mapY: (v) => viewBox - ((v - bounds.minY) / (bounds.maxY - bounds.minY)) * viewBox,
  }
}

/** Бинарная ли метка датасета (классификация): все y ∈ {0,1} и есть оба класса. */
function isBinaryLabels(samples: ScatterSample): boolean {
  return samples.length > 1 && samples.every((s) => s.y === 0 || s.y === 1)
}

/** Раскладка датасета в квадратный viewBox — чистая функция (без DOM/окна). */
export function scatterLayout(samples: ScatterSample, viewBox: number = SCATTER_VIEWBOX): ScatterLayout {
  const planes = samples.map(planeOf)
  const bx = boundsOf(planes.map((p) => p.px))
  const by = boundsOf(planes.map((p) => p.py))
  const { mapX, mapY } = scatterMap({ minX: bx.min, maxX: bx.max, minY: by.min, maxY: by.max }, viewBox)
  const binary = isBinaryLabels(samples)
  return {
    points: planes.map((p, i) => ({
      x: mapX(p.px),
      y: mapY(p.py),
      label: `пример ${String(i + 1)}`,
      pointClass: binary ? (samples[i]!.y === 1 ? 'pos' : 'neg') : 'neutral',
    })),
    axes: {
      x0: bx.min <= 0 && 0 <= bx.max ? mapX(0) : null,
      y0: by.min <= 0 && 0 <= by.max ? mapY(0) : null,
    },
    bounds: { minX: bx.min, maxX: bx.max, minY: by.min, maxY: by.max },
    ticks: { x: ticksOf(bx.min, bx.max), y: ticksOf(by.min, by.max) },
  }
}
