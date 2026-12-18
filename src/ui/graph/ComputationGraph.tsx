import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { run } from '../../run/run'
import { useRunSlice } from '../../run/useRunSlice'
import { netShapeOf } from '../../run/scenario'
import type { StepRecord } from '../../tensor'
import { formatKey } from '../../format'
import { NODE_H, NODE_W, valueOverY, type GraphNode } from './geometry'
import { visibleRepresentative } from './inventory'
import { FRAME_TITLE_H } from './frames'
import { bindingGrad, bindingValue, nodeGrad, nodeValue, renderNodeOf, type RenderNodeLookup } from './graphHint'
import { drillTargetOf } from '../numbers/drillOwnership'
import { Button } from '../kit'
import { useScenario } from '../scenario/ScenarioProvider'

/**
 * Граф вычислений (01.2-06, правила владельца; 2.1-01/D-35): диаграмма =
 * буквальный граф движка — сеть без update-узла (2.1-01: SGD-шаг живёт в
 * панели операции и drill-down; на графе — только узлы-значения и операции,
 * рёбра «·» → «+» без промежуточных пересадок); лосс — рамка-нейрон «Лосс»
 * со станциями вычисления и коллапсом в блок L (план 4.1-10, UAT 2026-12-03
 * №10). Узел-значение — закруглённый квадрат (константа — белая рамка,
 * параметр — зелёная --color-pos, вычисленное — нейтральная), узел-операция —
 * круг (операции по-элементно); текущее живое значение — НАД каждым узлом
 * на стабильной позиции (D-64 п.2/9: «н/д» — тот же слот, позиция не прыгает;
 * внутри квадрата — только метка символа), после backward-шагов под узлом —
 * градиент (∂L/∂·). Рёбра операнд→оп→результат показывают движение значения.
 * Тултипов на графе нет (блок 2.3 re-ревью 2026-12-15): ни узлы, ни рёбра не
 * открывают всплывающих слоёв — числа живут НАД/ПОД узлами и в drill по
 * клику; ховеры символов формулы панели не затронуты (D-64 п.8). На шаге sgd
 * амбером подсвечиваются
 * параметры (значения обновляются живым прогоном). Автоскролл (D-64 п.12):
 * якорь группы вне видимой области канвы — плавная прокрутка к узлу.
 *
 * КЛИКАБЕЛЬНО ВСЁ — ВСЕГДА (план 4.1-20, ответ владельца 3 от 2026-12-18 —
 * суперседит «drill недоступен без ошибки»): каждый узел с drill-рефом
 * открывает drill с НАЧАЛЬНОГО ЭКРАНА до первого шага; владелец клика —
 * drillTargetOf (собственный шаг элемента / константа сэмпла), исполненность
 * шага различает режимы рендера drill («н/д»-разбор из спека / замороженная
 * запись), не кликабельность. Коллапс-блок рамки — drill значения своего
 * нейрона (шаг гейта output-биндинга). Узел без click в спеке —
 * некликабелен (спек-данные, не гейт).
 *
 * Значения — live-срезы прогона (инвариант «граф = drill-down = движок»):
 * узел показывает число тогда, когда его операция исполнена в текущем сэмпле,
 * до этого — «н/д». Подсветки: активный шаг ленты — группа амбер (.active +
 * бегущий пунктир .diag-flow, направление по фазе — data-flow корня; классы
 * диаграммных рёбер сохранены — контракт e2e 1/2). Подсветки выбранного
 * звена цепи удалены вместе с звеньевым слоем (D-64 п.1). Раскладка
 * детерминирована compGraph (ранг×строка, рамки канвы); карточка даёт скролл по обеим осям (канва не сжимается). Клик: узел с
 * drill-рефом → drill числа (панель операции); узел без click — некликабелен.
 *
 * Таблицы урока (инвентарь, рамки, render-узлы) — из контекста
 * ScenarioProvider (04-08): они собраны из спека прогона и живут столько же,
 * сколько урок. Зум/hover/коллапс — локальное состояние компонента; при
 * смене урока поддерево перемонтируется по ключу провайдера, и оно
 * сбрасывается (семантика reload, D-59).
 */

const OP_LABEL_RADIUS: Record<string, number> = { tanh: 17, σ: 15, '∂': 15, ln: 15 }


/** Индекс шага ленты — index записи (walked-опа спека; для групп шагов инвентаря). */
function stepIndexOf(record: StepRecord | null): number | null {
  return record === null ? null : record.index
}

/** Направление потока по фазе шага (контракт e2e 1/2: data-flow корня). */
function flowOf(record: StepRecord | null): 'forward' | 'backward' | undefined {
  if (record === null) return undefined
  switch (record.phase) {
    case 'forward':
    case 'loss':
      return 'forward'
    case 'backward':
      return 'backward'
    default:
      return undefined
  }
}

/** Куда смотрит клик узла: drill-ref числа или нет (данные спека; D-64 п.1). */
type ClickAction = { kind: 'drill'; ref: string } | null

function clickOf(nodes: RenderNodeLookup, node: GraphNode): ClickAction {
  const click = renderNodeOf(nodes, node.id)?.click
  if (click === undefined) return null
  return { kind: 'drill', ref: click.drill }
}

/** aria-метка узла (контракт e2e: биасы — «Биас b1[0] = …»; роль — по биндингу). */
function ariaOf(nodes: RenderNodeLookup, node: GraphNode, value: number | undefined): string {
  const v = value === undefined ? 'н/д' : formatKey(value)
  if (node.kind === 'op') return `Операция ${node.label}`
  const b = renderNodeOf(nodes, node.id)?.value
  if (b?.kind === 'target') return `Метка y = ${v}`
  if (node.role === 'const') return `Вход ${node.label} = ${v}`
  if (b?.kind === 'bias') return `Биас ${node.id} = ${v}`
  if (node.role === 'param') return `Параметр ${node.label} = ${v}`
  return `Значение ${node.label} = ${v}`
}

/** Подпись ∂ под узлом — цель-именованная (блок 2.4 re-ревью 2026-12-15,
 *  план 4.1-14): спек-данные gradLabel; дефолт value-узлов — «∂» + label
 *  (∂x, ∂w1,1, ∂ŷ). У op-узлов с grad-биндингом gradLabel обязателен в спеке
 *  (гейт сценарных тестов) — здесь читается как есть. */
function gradLabelOf(nodes: RenderNodeLookup, node: GraphNode): string {
  return renderNodeOf(nodes, node.id)?.gradLabel ?? `∂${node.label}`
}

/** Сабскрипт-содержимое подписи (tspan-фрагменты для вставки внутрь <text>).
 *  Группа индекса — цифры с запятыми между ними (план 4.1-14, блок 2.4:
 *  w1,1 → w + sub «1,1»); хвостовая запятая не входит (список «x1, x2»).
 *  Опциональный префикс ∂ — подписи ∂ именуются целью (∂w1,1 → «∂w» +
 *  sub «1,1»). */
function subLabelContent(text: string): React.ReactNode {
  const m = /^([∂]?[A-Za-zŷη])(\d+(?:,\d+)*)(.*)$/.exec(text)
  if (!m) return text
  return (
    <>
      {m[1]}
      <tspan dy="3" fontSize="72%">
        {m[2]}
      </tspan>
      <tspan dy="-3">{m[3]}</tspan>
    </>
  )
}

/** Подпись с <tspan>-сабскриптом (план Б §5.5: z1 → z₁; портирован из диаграммы). */
function SvgSubLabel({ text, x, y, className }: { text: string; x: number; y: number; className?: string }) {
  return (
    <text x={x} y={y} textAnchor="middle" className={className}>
      {subLabelContent(text)}
    </text>
  )
}

function onActivate(open: () => void): (event: React.KeyboardEvent) => void {
  return (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      open()
    }
  }
}

/** Переход коллапса (точка 2 D-47, движок D-50 = motion): 250 мс ease-in-out
 *  (конверт D-48). Интерполяция origin-агностична: translate к центру блока
 *  (dx/dy из детерминированной геометрии frames.ts) + opacity — без
 *  scale/origin-зависимых трансформов и без измерений DOM. */
const COLLAPSE_TRANSITION = { duration: 0.25, ease: 'easeInOut' } as const

/** Точка присоединения ребра к узлу (бок по направлению). */
function anchor(nodeById: ReadonlyMap<string, GraphNode>, id: string, side: 'left' | 'right'): { x: number; y: number } {
  const n = nodeById.get(id)!
  const isOp = n.kind === 'op'
  const halfW = isOp ? (OP_LABEL_RADIUS[n.label] ?? 14) : NODE_W / 2
  return { x: side === 'right' ? n.x + halfW : n.x - halfW, y: n.y }
}
/** Уровни зума канвы (детерминированные; 0.5–2.0, шаг 0.25). */
const ZOOM_MIN = 0.5
const ZOOM_MAX = 2
const ZOOM_STEP = 0.25

export function ComputationGraph({ record }: { record: StepRecord | null }) {
  // таблицы урока — из контекста провайдера (время жизни = урок, 04-08):
  // собраны из спека прогона, смена урока перемонтирует компонент по ключу
  const { spec, inventory, frames, nodeFrame, renderNodeById } = useScenario()
  const { nodes, edges, stepGroups, nodeById, view } = inventory
  // версия прогона: перерисовка на каждую операцию (параметры мутируются на месте)
  const version = useRunSlice((r) => r.version)
  const [zoom, setZoom] = useState(1)
  // 2.1-03 (фикс 4): коллапс рамок-нейронов — локальный UI-state, по умолчанию
  // все рамки раскрыты; переключение — двойной клик по рамке/блоку или
  // Enter/Space на заголовке рамки (a11y). Фаза 3 (точка 2 D-47, движок
  // D-50 = motion): переключение даёт переходное состояние — члены рамки и
  // блок-нейрон интерполируют transform/opacity между двумя детерминированными
  // кадрами (AnimatePresence + animate/exit, 250 мс ease-in-out, конверт D-48);
  // повторный dblclick ретаргетит анимацию с текущего кадра (interrupt-restart
  // by design); конечные кадры бит-идентичны прежним (D-38), station-value
  // остаются живыми. reduced-motion: MotionConfig reducedMotion="user" на
  // корне (гасит transform; opacity-фейд конечен), CSS-гейт index.css guards
  // остальной график. Зум-обёртка и --diag-scale НЕ анимируются (Pitfall 6).
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set())
  const toggleFrame = (frameId: string): void => {
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(frameId)) next.delete(frameId)
      else next.add(frameId)
      return next
    })
  }
  const frameBoxById = new Map(frames.map((f) => [f.id, f]))
  /** Якорь ребра с учётом коллапса: член свёрнутой рамки → граница блока. */
  const anchorWithCollapse = (id: string, side: 'left' | 'right'): { x: number; y: number } => {
    const frameId = nodeFrame.get(id)
    if (frameId !== undefined && collapsed.has(frameId)) {
      const box = frameBoxById.get(frameId)!
      return { x: side === 'right' ? box.cx + NODE_W / 2 : box.cx - NODE_W / 2, y: box.cy }
    }
    return anchor(nodeById, id, side)
  }
  const stepIdx = stepIndexOf(record)
  const activeGroup = stepIdx === null ? null : stepGroups[stepIdx]!
  // Подсветка активного шага адресуется ВИДИМОМУ представителю группы
  // (блок 3.1 re-ревью 2026-12-15): активные id мапятся в представителей
  // (visibleRepresentative — чистая модель инвентаря); член свёрнутой рамки
  // представляется коллапс-блоком (id рамки) — невидимый узел не
  // подсвечивается by construction, его .active и гало переезжают на блок.
  // Якорь группы — представитель-оп, иначе первый представитель; кольцо
  // .g-step-halo едет к нему при смене шага (детерминированная геометрия,
  // без DOM-измерений); представитель-рамка — центр блока из frames.
  const activeRepIds =
    activeGroup === null
      ? new Set<string>()
      : new Set([...activeGroup.nodes].map((id) => visibleRepresentative(id, collapsed, nodeFrame)))
  const repIds = [...activeRepIds]
  const activeAnchorId = repIds.find((id) => !collapsed.has(id) && nodeById.get(id)?.kind === 'op') ?? repIds[0]
  const activeAnchor = (():
    | { x: number; y: number; op: false }
    | { x: number; y: number; op: true; r: number }
    | undefined => {
    if (activeAnchorId === undefined) return undefined
    const box = collapsed.has(activeAnchorId) ? frameBoxById.get(activeAnchorId) : undefined
    if (box !== undefined) return { x: box.cx, y: box.cy, op: false }
    const n = nodeById.get(activeAnchorId)
    if (n === undefined) return undefined
    return n.kind === 'op'
      ? { x: n.x, y: n.y, op: true, r: OP_LABEL_RADIUS[n.label] ?? 14 }
      : { x: n.x, y: n.y, op: false }
  })()
  // точка 3 D-47: порядковый индекс активного ребра в цепочке шага —
  // детерминированная функция структуры (порядок рёбер инвентаря), без DOM
  const flowIndexOf = new Map<string, number>()
  if (activeGroup !== null) {
    let flowIdx = 0
    for (const e of edges) {
      if (activeGroup.edges.has(e.id)) flowIndexOf.set(e.id, flowIdx++)
    }
  }
  // Автоскролл (D-64 п.12, план 4.1-03): при смене шага (или зума) якорь
  // группы — оп-станция шага (update — первый параметр) — вне видимой
  // области .graph-scroll (запас 48px) → прокрутка к центру канвы. Целевые
  // координаты — из детерминированного инвентаря × zoom (без DOM-метрик);
  // чтение scroll*-полей контейнера — только внутри эффекта (не в рендере);
  // reduced-motion/print — 'instant' (детерминизм e2e: ассерт конечной
  // позиции). Координаты якоря — примитивы в зависимостях: эффект не
  // перезапускается на каждый рендер прогона (version).
  const scrollRef = useRef<HTMLDivElement>(null)
  const anchorX = activeAnchor?.x
  const anchorY = activeAnchor?.y
  useEffect(() => {
    const container = scrollRef.current
    if (container === null || stepIdx === null || anchorX === undefined || anchorY === undefined) return
    const cx = anchorX * zoom
    const cy = anchorY * zoom
    const MARGIN = 48
    const inX = cx >= container.scrollLeft + MARGIN && cx <= container.scrollLeft + container.clientWidth - MARGIN
    const inY = cy >= container.scrollTop + MARGIN && cy <= container.scrollTop + container.clientHeight - MARGIN
    if (inX && inY) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    container.scrollTo({
      left: cx - container.clientWidth / 2,
      top: cy - container.clientHeight / 2,
      behavior: reduce ? 'instant' : 'smooth',
    })
  }, [stepIdx, zoom, anchorX, anchorY])

  // Клик узла — drill ВСЕГДА (ответ владельца 3, план 4.1-20): цель-владелец
  // — drillTargetOf (собственный шаг / константа); без вычислимой цели —
  // прежнее поведение (запись текущего шага). no-op-ветки нет.
  const runClick = (node: GraphNode): void => {
    const action = clickOf(renderNodeById, node)
    if (action === null) return
    run.openDrill(action.ref, drillTargetOf(spec, node.id) ?? undefined)
  }

  return (
    <div className="graph-scroll" ref={scrollRef}>
      {/* зум: уровни 0.5–2.0 (шаг 0.25, сброс 1); transform на внутренней
          обёртке не ломает скролл (габарит обёртки = масштаб канвы);
          лекционный --diag-scale суммируется, не подменяется */}
      <div className="graph-zoom" role="group" aria-label="Масштаб графа">
        <Button type="button" size="icon-sm" data-testid="graph-zoom-out" className="ui-label" aria-label="Уменьшить масштаб" disabled={zoom <= ZOOM_MIN} onClick={() => setZoom((z) => Math.max(ZOOM_MIN, +(z - ZOOM_STEP).toFixed(2)))}>
          −
        </Button>
        <Button type="button" size="icon-sm" data-testid="graph-zoom-reset" className="ui-label" aria-label="Сбросить масштаб" onClick={() => setZoom(1)}>
          {Math.round(zoom * 100)}%
        </Button>
        <Button type="button" size="icon-sm" data-testid="graph-zoom-in" className="ui-label" aria-label="Увеличить масштаб" disabled={zoom >= ZOOM_MAX} onClick={() => setZoom((z) => Math.min(ZOOM_MAX, +(z + ZOOM_STEP).toFixed(2)))}>
          +
        </Button>
      </div>
      <div className="graph-zoom-layer" style={{ width: view.w * zoom, height: view.h * zoom }}>
        <svg
          data-testid="architecture-diagram"
          data-version={version}
          data-flow={flowOf(record)}
          width={view.w}
          height={view.h}
          viewBox={`0 0 ${view.w} ${view.h}`}
          className="graph-canvas"
          style={{ transform: `scale(${zoom})`, transformOrigin: '0 0' }}
          role="img"
          aria-label={`Граф вычислений ${spec.shapeLabel ?? netShapeOf(spec)}: константы x, параметры W и b, операции слоёв; живое значение — на узле, подпись ∂ цели (∂z, ∂ŷ, ∂w1,1) — под узлом после backward`}
        >
        {/* рамки-нейроны (2.1-03): фон-контейнер ПОД рёбрами и узлами;
            двойной клик по рамке — коллапс, заголовок — кнопка (a11y) */}
        {frames.map((f) => {
          const isCollapsed = collapsed.has(f.id)
          return (
            <g key={f.id} data-frame={f.id} data-collapsed={isCollapsed ? 'true' : undefined}>
              <rect
                x={f.x}
                y={f.y}
                width={f.w}
                height={f.h}
                rx={10}
                className="g-frame-box"
                onDoubleClick={() => toggleFrame(f.id)}
              />
              <rect
                x={f.x}
                y={f.y - FRAME_TITLE_H}
                width={Math.max(f.w, 96)}
                height={FRAME_TITLE_H}
                className="g-frame-title-hit"
                role="button"
                tabIndex={0}
                aria-expanded={isCollapsed ? 'true' : 'false'}
                aria-label={`${f.title}: ${isCollapsed ? 'раскрыть' : 'свернуть'} (двойной клик)`}
                onClick={() => toggleFrame(f.id)}
                onKeyDown={onActivate(() => toggleFrame(f.id))}
              />
              <text x={f.x + 6} y={f.y - 4} className="g-frame-title">
                {f.title}
              </text>
            </g>
          )
        })}
        {edges.map((e) => {
          const fromFrame = nodeFrame.get(e.from)
          const toFrame = nodeFrame.get(e.to)
          // внутренние рёбра свёрнутой рамки не рисуются (содержимое скрыто)
          if (fromFrame !== undefined && fromFrame === toFrame && collapsed.has(fromFrame)) return null
          const from = anchorWithCollapse(e.from, 'right')
          const to = anchorWithCollapse(e.to, 'left')
          const active = activeGroup?.edges.has(e.id) === true
          const flowIndex = flowIndexOf.get(e.id) ?? 0
          const fwd = nodeValue(renderNodeById, e.from)
          const mx = (from.x + to.x) / 2
          const d = `M ${from.x} ${from.y} C ${mx} ${from.y}, ${mx} ${to.y}, ${to.x} ${to.y}`
          return (
            <g
              key={e.id}
              data-edge={e.id}
              className={`diag-edge-g${active ? ' active' : ''}`}
              /* точка 3 D-47: индекс ребра в цепочке активных → delay-каскад
                 волны (animation-delay: calc(var(--flow-i) × 60ms), index.css) */
              style={active ? ({ '--flow-i': String(flowIndex) } as React.CSSProperties) : undefined}
            >
              <path d={d} className="diag-edge-casing" style={{ stroke: 'var(--color-tertiary)' }} />
              <path d={d} className="diag-edge" style={{ stroke: fwd !== undefined && fwd < 0 ? 'var(--color-neg)' : 'var(--color-pos)' }} />
              <path d={d} className="diag-flow" />
            </g>
          )
        })}
        {/* члены рамок под motion (точка 2 D-47, D-50): AnimatePresence
            доигрывает exit при коллапсе (схлоп к центру блока) и re-enter
            при раскрытии; прочие узлы проходят транзитом без анимаций */}
        <AnimatePresence initial={false}>
        {nodes.map((node) => {
          // члены свёрнутой рамки скрыты — вместо них коллапс-блок (ниже);
          // AnimatePresence доигрывает exit (схлоп к центру блока)
          const frameId = nodeFrame.get(node.id)
          if (frameId !== undefined && collapsed.has(frameId)) return null
          // подсветка — по видимому представителю (блок 3.1): для видимого
          // узла представитель = сам узел; свёрнутые члены не рендерятся
          const active = activeRepIds.has(node.id)
          const value = nodeValue(renderNodeById, node.id)
          const grad = nodeGrad(renderNodeById, node.id)
          const action = clickOf(renderNodeById, node)
          const clickable = action !== null
          const cls = `g-node g-node-${node.role}${active ? ' active' : ''}`
          // член рамки: известный конечный кадр коллапса — центр блока (cx, cy)
          const memberBox = frameId !== undefined ? frameBoxById.get(frameId)! : null
          const collapseFrame = memberBox !== null ? { x: memberBox.cx - node.x, y: memberBox.cy - node.y } : null
          const memberMotion =
            collapseFrame !== null
              ? {
                  initial: { opacity: 0, x: collapseFrame.x, y: collapseFrame.y },
                  animate: { opacity: 1, x: 0, y: 0 },
                  exit: { opacity: 0, x: collapseFrame.x, y: collapseFrame.y },
                  transition: COLLAPSE_TRANSITION,
                }
              : { animate: { opacity: 1 } }
          if (node.kind === 'op') {
            const r = OP_LABEL_RADIUS[node.label] ?? 14
            return (
              <motion.g key={node.id} data-node={node.id} className={`g-op${active ? ' active' : ''}`} {...memberMotion}>
                <circle cx={node.x} cy={node.y} r={r} />
                <text x={node.x} y={node.y + 3} textAnchor="middle" className="g-op-label">
                  {node.label}
                </text>
                {/* значение НАД кругом — стабильный слот (D-64 п.2/9): «н/д» — та же позиция */}
                <text
                  x={node.x}
                  y={valueOverY({ kind: node.kind, y: node.y, r })}
                  textAnchor="middle"
                  data-testid="station-value"
                  className="g-node-value"
                >
                  {value === undefined ? 'н/д' : formatKey(value)}
                </text>
                {grad !== undefined && (
                  <text x={node.x} y={node.y + r + 24} textAnchor="middle" data-testid="node-grad" className="node-grad">
                    {subLabelContent(`${gradLabelOf(renderNodeById, node)} = ${formatKey(grad)}`)}
                  </text>
                )}
                {clickable && (
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={r + 5}
                    className="diag-hit"
                    style={{ fill: 'transparent' }}
                    role="button"
                    tabIndex={0}
                    aria-label={ariaOf(renderNodeById, node, value)}
                    onClick={() => runClick(node)}
                    onKeyDown={onActivate(() => runClick(node))}
                  />
                )}
              </motion.g>
            )
          }
          return (
            <motion.g key={node.id} data-node={node.id} className={cls} {...memberMotion}>
              {/* квадрат 1:1 (2.1-02, фикс 5) + значения над узлами (D-64 п.2/9):
                  внутри — только метка символа; значение (или «н/д» — тот же
                  слот, позиция не прыгает) — НАД квадратом, ∂ — под */}
              <rect x={node.x - NODE_W / 2} y={node.y - NODE_H / 2} width={NODE_W} height={NODE_H} rx={8} className="g-node-box" />
              <SvgSubLabel text={node.label} x={node.x} y={node.y + 5} className="g-node-label" />
              <text x={node.x} y={valueOverY(node)} textAnchor="middle" data-testid="station-value" className="g-node-value">
                {value === undefined ? 'н/д' : formatKey(value)}
              </text>
              {grad !== undefined && (
                <text x={node.x} y={node.y + NODE_H / 2 + 14} textAnchor="middle" data-testid="node-grad" className="node-grad">
                  {subLabelContent(`${gradLabelOf(renderNodeById, node)} = ${formatKey(grad)}`)}
                </text>
              )}
              {clickable && (
                <rect
                  x={node.x - NODE_W / 2 - 3}
                  y={node.y - NODE_H / 2 - 3}
                  width={NODE_W + 6}
                  height={NODE_H + 6}
                  className="diag-hit"
                  style={{ fill: 'transparent' }}
                  role="button"
                  tabIndex={0}
                  aria-label={ariaOf(renderNodeById, node, value)}
                  onClick={() => runClick(node)}
                  onKeyDown={onActivate(() => runClick(node))}
                />
              )}
            </motion.g>
          )
        })}
        </AnimatePresence>
        {/* коллапс-блоки свёрнутых рамок (2.1-03): квадратный блок-нейрон —
            имя + живое z (выход взвешенной суммы); последующие вычисления
            (z, σ, ŷ) остаются на графе — цепь читается x → n → z → σ → ŷ;
            клик — drill, двойной клик/заголовок — раскрытие; фаза 3 — блок
            приезжает fade-in (motion, D-50), exit — симметричный fade-out */}
        <AnimatePresence initial={false}>
        {frames.filter((f) => collapsed.has(f.id)).map((f) => {
          const frame = spec.render.frames.find((fr) => fr.id === f.id)!
          const value = bindingValue(frame.output)
          const grad = bindingGrad(frame.output)
          return (
            <motion.g
              key={`block:${f.id}`}
              data-node={f.id}
              data-testid="frame-block"
              // активный шаг внутри свёрнутой рамки подсвечивает блок (блок 3.1):
              // класс g-node + active — та же амбер-подсветка, что у узлов
              // (селектор .g-node.active .g-node-box, без новых правил CSS)
              className={`g-frame-block g-node${activeRepIds.has(f.id) ? ' active' : ''}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={COLLAPSE_TRANSITION}
            >
              <rect x={f.cx - NODE_W / 2} y={f.cy - NODE_H / 2} width={NODE_W} height={NODE_H} rx={8} className="g-node-box" />
              {/* тот же слот-контракт, что у обычных квадратов: метка внутри,
                  значение над блоком (D-64 п.2/9); метка блока — blockLabel
                  рамки («L» у рамки лосса — UAT 2026-12-03 №10), нет — id */}
              <SvgSubLabel text={frame.blockLabel ?? f.id} x={f.cx} y={f.cy + 5} className="g-node-label" />
              <text x={f.cx} y={valueOverY({ kind: 'value', y: f.cy })} textAnchor="middle" data-testid="station-value" className="g-node-value">
                {value === undefined ? 'н/д' : formatKey(value)}
              </text>
              {grad !== undefined && (
                <text x={f.cx} y={f.cy + NODE_H / 2 + 14} textAnchor="middle" data-testid="node-grad" className="node-grad">
                  ∂ = {formatKey(grad)}
                </text>
              )}
              <rect
                x={f.cx - NODE_W / 2 - 3}
                y={f.cy - NODE_H / 2 - 3}
                width={NODE_W + 6}
                height={NODE_H + 6}
                className="diag-hit"
                style={{ fill: 'transparent' }}
                role="button"
                tabIndex={0}
                aria-label={`${f.title} свёрнут: значение ${value === undefined ? 'н/д' : formatKey(value)}; двойной клик раскрывает`}
                onClick={() =>
                  run.openDrill(
                    frame.drill,
                    frame.output !== undefined && 'step' in frame.output && frame.output.step !== undefined
                      ? { kind: 'step', step: frame.output.step }
                      : undefined,
                  )
                }
                onDoubleClick={() => toggleFrame(f.id)}
                onKeyDown={onActivate(() => toggleFrame(f.id))}
              />
            </motion.g>
          )
        })}
        </AnimatePresence>
        {/* Переезд обводки активного шага (ревью владельца 03-05; блок 3.1
            re-ревью 2026-12-15): кольцо едет к ВИДИМОМУ представителю группы —
            представитель-рамка (коллапс-блок) → rect-форма по центру блока
            (cx/cy из frames); единый элемент с CSS-transition на transform
            (persists между шагами); узлы/рёбра группы подсвечиваются
            мгновенно, как до фазы 3 */}
        {activeAnchor !== undefined && (
          <g
            className="g-step-halo"
            data-testid="g-step-halo"
            aria-hidden="true"
            style={{ transform: `translate(${String(activeAnchor.x)}px, ${String(activeAnchor.y)}px)` }}
          >
            {activeAnchor.op ? (
              <circle r={activeAnchor.r + 4} />
            ) : (
              <rect
                x={-NODE_W / 2 - 3}
                y={-NODE_H / 2 - 3}
                width={NODE_W + 6}
                height={NODE_H + 6}
                rx={10}
              />
            )}
          </g>
        )}
        </svg>
      </div>
    </div>
  )
}
