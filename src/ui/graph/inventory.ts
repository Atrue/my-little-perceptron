/**
 * Инвентарь графа вычислений (перенос из compGraph.ts телом, D-34): полный
 * инвентарь спека — узлы/рёбра/группы звеньев/группы шагов. Чистая функция
 * ЯВНОГО спека (04-08): инвентарь — производная урока, время его жизни =
 * время жизни урока (держатель — контекст таблиц ScenarioProvider с ключом
 * урока). Модульных констант больше нет: таблица, замороженная на импорте
 * по уроку открытия страницы, не следовала за сменой урока без перезагрузки
 * (D-59) — граф оставался старого урока, а шаг за пределами старого урока
 * ронял приложение (WINDOWS #7).
 */

import type { ScenarioModel } from '../../run/scenario'
import type { SegmentId } from '../../run/types'
import { buildGraph, type GraphEdge, type GraphNode } from './geometry'

export interface NodeGroup {
  readonly nodes: ReadonlySet<string>
  readonly edges: ReadonlySet<string>
}

/** Полный инвентарь графа одного урока. */
export interface GraphInventory {
  readonly nodes: readonly GraphNode[]
  /** Lookup узла по id (якоря рёбер, подписи) — те же объекты, что nodes. */
  readonly nodeById: ReadonlyMap<string, GraphNode>
  /** Рамки канвы (фиксированные pitch/padding × структура спека). */
  readonly view: { readonly w: number; readonly h: number }
  readonly edges: readonly GraphEdge[]
  readonly segmentGroups: Readonly<Record<SegmentId, NodeGroup>>
  readonly stepGroups: readonly NodeGroup[]
}

/** Полный инвентарь графа спека: узлы/рёбра/группы звеньев/группы шагов. */
export function buildInventory(spec: ScenarioModel): GraphInventory {
  const graph = buildGraph(spec)
  const nodes = graph.nodes
  const edges: GraphEdge[] = spec.render.edges.map((e) => ({
    id: `${e.from}->${e.to}`,
    from: e.from,
    to: e.to,
  }))
  // Звено цепи — замкнутая подграф-группа: рёбра МЕЖДУ узлами группы.
  const group = (nodeIds: readonly string[]): NodeGroup => {
    const set = new Set(nodeIds)
    const inner = edges.filter((e) => set.has(e.from) && set.has(e.to)).map((e) => e.id)
    return { nodes: set, edges: new Set(inner) }
  }
  // Шаг ленты — активная операция и её поток: рёбра, ВЫХОДЯЩИЕ из узлов
  // группы (2.1-01: результат matvec — не узел, поток живёт на ребре «·» → «+»).
  const stepGroup = (nodeIds: readonly string[]): NodeGroup => {
    const set = new Set(nodeIds)
    const outgoing = edges.filter((e) => set.has(e.from)).map((e) => e.id)
    return { nodes: set, edges: new Set(outgoing) }
  }
  return {
    nodes,
    nodeById: new Map(nodes.map((n) => [n.id, n])),
    view: graph.view,
    edges,
    segmentGroups: Object.fromEntries(spec.render.segments.map((seg) => [seg.id, group(seg.nodes)])) as Readonly<
      Record<SegmentId, NodeGroup>
    >,
    stepGroups: spec.render.stepGroups.map((ids) => stepGroup(ids)),
  }
}
