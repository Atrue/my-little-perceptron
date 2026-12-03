import { useMemo } from 'react'
import { useRunSlice } from '../../run/useRunSlice'
import { formatKey } from '../../format'
import { NumberHint } from '../numbers/NumberHint'
import type { HintData } from '../numbers/hint'
import { SCATTER_VIEWBOX, scatterLayout, scatterMap } from './scatterLayout'
import { GRID_N, boundaryGeometry, projectNet } from './boundaryPlane'
import { useScenario } from '../scenario/ScenarioProvider'

/**
 * Карточка «График» (4.1-05, п.10): SVG-scatter датасета урока — квадратная
 * канва container-lowest («экран»), раскладка — чистая функция scatterLayout
 * (без DOM-измерений: одинаковый датасет → бит-идентичная картина, дисциплина
 * двойных прогонов). Перекрестие x=0/y=0 hairline (если ноль в границах),
 * тики — целые шаги JBM 10px × --diag-scale (подписи графа §9a). Точки r=4:
 * линейные уроки — нейтральный, спираль — классы pos/neg Okabe-Ito (класс
 * продублирован текстом тултипа — не только цветом).
 *
 * Разделяющая плоскость модели (4.1-06, п.11 — супрессия D-62 отменена D-64):
 * под точками данных рисуется модель по ТЕКУЩИМ весам живого прогона —
 * линия у линейных уроков (урок 1: ŷ(x) = w·x + b на оси цели; урок 2:
 * w1·x1 + w2·x2 + b = 0), coarse-сетка GRID_N×GRID_N у спирали (знак σ
 * выхода живой сети, TF Playground-подложка pos/neg fillOpacity 0.14).
 * Инвариант «график = движок»: числа плоскости — из весов run.model,
 * прочитанных на месте (projectNet — проекция без пересборки модели);
 * мемоизация по [version, spec.id] — перерисовка на смену записи шага,
 * не на каждый кадр (вне критического пути шага; полный замер NFR-01
 * «шаг < 100 мс вместе с плоскостью» — план 07). Лекционный масштаб
 * (--diag-scale) — плоскость масштабируется viewBox'ом; print/reduced-motion
 * — статична между шагами. data-boundary-version = version прогона на
 * момент отрисовки (e2e-якорь конечного состояния).
 *
 * Travel-гало текущего примера — единый SVG-элемент .sample-scatter-halo
 * (кольцо r=8, stroke primary 2px + тинт 10%) с CSS-transition transform
 * 250 мс (паттерн .samples-row-halo / .g-step-halo, interrupt-restart при
 * быстрой смене сэмплов); таблица и scatter подсвечивают ОДИН и тот же
 * пример. Тултипы — NumberHint tier-1 (портал z-50, задержка 200): метка
 * «пример N», координаты моно, цель y, живое ŷ и вердикт, если пример
 * пройден в текущей эпохе. Клик/тап по точке НЕ выбирает пример (D-62 —
 * forward-only прогрессия): якорь не имеет обработчика выбора.
 *
 * Размеры канвы — от контейнера (UAT 2026-12-03 №1: канва умещается в
 * экран карточки без обрезки/переполнения): пиксельные width/height у
 * svg-корня сняты, viewBox 320 сохранён — вся геометрия
 * ticks/points/boundary в юнитах viewBox, масштабирует контейнер
 * (preserveAspectRatio по умолчанию — квадрат вписан без искажения);
 * CSS .samples-scatter (width/height 100%). DOM-замеров в рендере нет.
 */
export function ScatterView() {
  const sampleIndex = useRunSlice((r) => r.sampleIndex)
  const runId = useRunSlice((r) => r.runId)
  const epoch = useRunSlice((r) => r.epoch)
  const history = useRunSlice((r) => r.sampleHistory)
  const model = useRunSlice((r) => r.model)
  const version = useRunSlice((r) => r.version)
  const { spec } = useScenario()

  const layout = useMemo(() => scatterLayout(spec.samples), [spec])
  const { mapX, mapY } = scatterMap(layout.bounds)

  // плоскость модели: проекция весов на смену version (Array.from Float64Array —
  // копия малого размера), геометрия — мемо по записи шага, не на кадр (NFR-01)
  const net = useMemo(() => projectNet(model, version), [model, version])
  const boundary = useMemo(() => boundaryGeometry(net, layout.bounds), [net, layout])

  // пройденные примеры текущей эпохи текущего прогона — живое ŷ/вердикт
  // тултипов (тот же срез, что питает таблицу «Примеров»)
  const done = new Map<number, { yhat: number; correct: boolean }>()
  for (const rec of history) {
    if (rec.kind !== 'sample' || rec.runId !== runId || rec.epoch !== epoch) continue
    done.set(rec.sampleIndex, { yhat: rec.yhat, correct: rec.correct })
  }

  // координаты моно per-урок: 1 вход — «x = …», 2 входа — «x₁ = … · x₂ = …»
  const twoInputs = spec.samples[0] !== undefined && spec.samples[0].x.length > 1
  const coordLine = (i: number): string => {
    const s = spec.samples[i]!
    return twoInputs
      ? `x1 = ${formatKey(s.x[0]!)} · x2 = ${formatKey(s.x[1]!)}`
      : `x = ${formatKey(s.x[0]!)}`
  }

  const hintOf = (i: number): HintData => {
    const s = spec.samples[i]!
    const rec = done.get(i)
    const cls = layout.points[i]!.pointClass
    const clsText = cls === 'neutral' ? '' : ` · класс ${cls}`
    return {
      // метка цели из спека урока (ревью PR #3): урок 2 — «z», уроки 1/3 — «y»
      sym: columns.target,
      value: s.y,
      formula: coordLine(i),
      gradient: null,
      note:
        rec === undefined
          ? `пример ${String(i + 1)}${clsText}`
          : `пример ${String(i + 1)}${clsText} · ŷ = ${formatKey(rec.yhat)} · ${rec.correct ? '✓ верно' : '✗ не сошлось'}`,
    }
  }

  // тик-подписи: вдоль перекрестия нулей; ноль вне границ — вдоль края канвы;
  // baseline клампится к viewBox — 320+12 клипался браузером (ревью PR #3)
  const xTickY = Math.min((layout.axes.y0 ?? SCATTER_VIEWBOX - 8) + 12, SCATTER_VIEWBOX)
  const yTickX = layout.axes.x0 !== null ? layout.axes.x0 - 6 : 6
  const yTickAnchor = layout.axes.x0 !== null ? 'end' : 'start'

  const halo = layout.points[sampleIndex] ?? null

  return (
    <svg
      data-testid="samples-scatter"
      data-boundary-version={String(version)}
      viewBox={`0 0 ${String(SCATTER_VIEWBOX)} ${String(SCATTER_VIEWBOX)}`}
      className="samples-scatter"
      role="img"
      aria-label={`${spec.datasetMeta?.note ?? 'график датасета урока'} · разделяющая плоскость модели`}
    >
      {/* перекрестие x=0 / y=0 — hairline (если ноль в границах данных) */}
      {layout.axes.x0 !== null && (
        <line x1={layout.axes.x0} y1={0} x2={layout.axes.x0} y2={SCATTER_VIEWBOX} className="scatter-axis" />
      )}
      {layout.axes.y0 !== null && (
        <line x1={0} y1={layout.axes.y0} x2={SCATTER_VIEWBOX} y2={layout.axes.y0} className="scatter-axis" />
      )}
      {/* тиковые подписи целыми шагами (значения — из раскладки) */}
      <g aria-hidden="true">
        {layout.ticks.x.map((t) => (
          <text key={`tx-${String(t)}`} x={mapX(t)} y={xTickY} className="scatter-tick" textAnchor="middle">
            {formatKey(t)}
          </text>
        ))}
        {layout.ticks.y.map((t) => (
          <text key={`ty-${String(t)}`} x={yTickX} y={mapY(t)} className="scatter-tick" textAnchor={yTickAnchor}>
            {formatKey(t)}
          </text>
        ))}
      </g>
      {/* разделяющая плоскость модели (п.11): ПОД точками — линия линейных
          уроков / coarse-сетка спирали по ТЕКУЩИМ весам прогона; inline SVG
          со стилевыми переменными (прецедент рёбер ComputationGraph) */}
      {boundary.kind === 'line' ? (
        <line
          data-testid="boundary-line"
          x1={boundary.x1}
          y1={boundary.y1}
          x2={boundary.x2}
          y2={boundary.y2}
          style={{ stroke: 'var(--color-primary)' }}
          strokeWidth={2}
        />
      ) : (
        <g data-testid="boundary-grid" aria-hidden="true">
          {boundary.cells.map((cell) => (
            <rect
              key={`${String(cell.x)}x${String(cell.y)}`}
              x={cell.x}
              y={cell.y}
              width={SCATTER_VIEWBOX / GRID_N}
              height={SCATTER_VIEWBOX / GRID_N}
              fill={cell.cls === 'pos' ? 'var(--color-pos)' : 'var(--color-neg)'}
              fillOpacity={0.14}
              data-class={cell.cls}
            />
          ))}
        </g>
      )}
      {/* точки: класс спирали — заливкой Okabe-Ito и текстом тултипа */}
      {layout.points.map((p, i) => (
        <g key={p.label}>
          <circle
            cx={p.x}
            cy={p.y}
            data-testid="scatter-point"
            data-class={p.pointClass}
            className={`scatter-dot-${p.pointClass}`}
            style={{ r: 'calc(4px * var(--diag-scale, 1))' }}
          />
          {/* focusable-якорь тултипа (hit-зона ≥ 16px); клик НЕ выбирает пример (D-62) */}
          <NumberHint hint={hintOf(i)}>
            <circle
              cx={p.x}
              cy={p.y}
              className="scatter-dot-hit"
              style={{ r: 'calc(8px * var(--diag-scale, 1))' }}
              tabIndex={0}
              aria-label={`${p.label}: ${coordLine(i)}`}
            />
          </NumberHint>
        </g>
      ))}
      {/* travel-гало текущего примера: единый элемент, transform-transition
          (цель из структуры; reduced-motion/print — глобальные гейты) */}
      {halo !== null && (
        <g
          className="sample-scatter-halo"
          data-testid="sample-scatter-halo"
          aria-hidden="true"
          style={{ transform: `translate(${String(halo.x)}px, ${String(halo.y)}px)` }}
        >
          <circle style={{ r: 'calc(8px * var(--diag-scale, 1))' }} />
        </g>
      )}
    </svg>
  )
}
