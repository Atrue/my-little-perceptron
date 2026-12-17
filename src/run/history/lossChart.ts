/**
 * График лосса (UX-05; перенос из history.ts телом, D-34): геометрия данных
 * на единой оси сэмплов сессии из точек лосса текущей эпохи и сводок
 * завершённых эпох.
 */

import type { EpochSummaryData } from '../types'
import type { ScenarioModel } from '../scenario'
import type { SessionGeometry } from './session'

export interface LossPoint {
  x: number
  y: number
}

export interface LossChartData {
  /** Непрерывная полилиния всей лосс-истории (блок 7.2 re-ревью 2026-12-15):
   *  точки завершённых эпох, соединённые рёбрами, продолженные линией
   *  текущей эпохи. Производное от dots+line (тех же чисел прогона) — новых
   *  вычислений нет (инвариант «график = движок»). */
  historyLine: readonly LossPoint[]
  /** Линия лосса текущей эпохи (по сэмплам, от базы сессии). */
  line: readonly LossPoint[]
  /** Точки завершённых эпох (lossAfter на накопительной границе сессии). */
  dots: readonly LossPoint[]
  /** x-позиции вертикальных разделителей прогонов (сэмплы сессии). */
  runBounds: readonly number[]
  yMin: number
  yMax: number
}

/**
 * Геометрия графика лосса на единой оси сэмплов сессии: точка завершённой
 * эпохи стоит на её накопительной позиции (не (k+1)·SAMPLE_COUNT — сбросы
 * сдвигают ось), линия текущей эпохи продолжает вправо от базы сессии,
 * границы прогонов (runBounds) рисуются вертикальными разделителями. Спек —
 * спек прогона, для которого построена геометрия (04-08): запасная позиция
 * точки эпохи кратна числу сэмплов его эпохи.
 */
export function buildLossChartData(
  lossPoints: readonly number[],
  summaries: readonly EpochSummaryData[],
  geometry: SessionGeometry,
  spec: ScenarioModel,
): LossChartData {
  const dots: LossPoint[] = summaries.map((s, k) => ({
    x: geometry.epochEndXs[k] ?? (k + 1) * spec.samples.length,
    y: s.lossAfter,
  }))
  const base = geometry.samplesBefore
  const line: LossPoint[] = lossPoints.map((y, i) => ({ x: base + i + 1, y }))
  // Непрерывная полилиния истории (блок 7.2): точки эпох соединены рёбрами
  // между собой и с линией текущей эпохи — сортированное слияние dots+line
  // (stable sort: при равных x на стыке эпох dot предшествует сэмплу линии).
  // Числа — только lossAfter summaries и lossPoints: второго источника нет.
  const historyLine = [...dots, ...line].sort((a, b) => a.x - b.x)
  const ys = [...dots.map((p) => p.y), ...line.map((p) => p.y)]
  if (ys.length === 0) {
    return { historyLine, line, dots, runBounds: geometry.runBounds, yMin: 0, yMax: 0 }
  }
  return {
    historyLine,
    line,
    dots,
    runBounds: geometry.runBounds,
    yMin: Math.min(...ys),
    yMax: Math.max(...ys),
  }
}
