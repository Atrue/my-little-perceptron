/**
 * Инвентарь графа вычислений (перенос из compGraph.ts телом, D-34): полный
 * инвентарь спека — узлы/рёбра/группы шагов. Чистая функция ЯВНОГО спека
 * (04-08): инвентарь — производная урока, время его жизни = время жизни
 * урока (держатель — контекст таблиц ScenarioProvider с ключом урока).
 * Модульных констант больше нет: таблица, замороженная на импорте по уроку
 * открытия страницы, не следовала за сменой урока без перезагрузки (D-59) —
 * граф оставался старого урока, а шаг за пределами старого урока ронял
 * приложение (WINDOWS #7).
 *
 * Фазные группы шага (D-64 п.3, план 4.1-03; план 4.1-10 — решение по
 * замечанию №7 UAT 2026-12-03) — подсветка шага совпадает с исполняемой
 * операцией: forward и loss — ВХОДЯЩИЕ рёбра оп-станций группы (операнды →
 * оп; лосс-шаг — поток «от ŷ/y вперёд до L» по станциям рамки «Лосс»);
 * backward — рёбра предкового конуса оп-станций (цепь от операндов/параметров
 * до результата группы) + цепь результата вниз через value-узлы (до следующей
 * op-станции; рёбра В op-станции — цепь следующего шага); update — рёбер НЕТ
 * (подсветка параметров без анимации). Фаза — spec.ops[i].phase (i = индекс
 * группы).
 */

import type { ScenarioModel } from '../../run/scenario'
import type { Phase } from '../../tensor'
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
  readonly stepGroups: readonly NodeGroup[]
}

/** Полный инвентарь графа спека: узлы/рёбра/группы шагов. */
export function buildInventory(spec: ScenarioModel): GraphInventory {
  const graph = buildGraph(spec)
  const nodes = graph.nodes
  const edges: GraphEdge[] = spec.render.edges.map((e) => ({
    id: `${e.from}->${e.to}`,
    from: e.from,
    to: e.to,
  }))
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const incoming = new Map<string, GraphEdge[]>()
  const outgoing = new Map<string, GraphEdge[]>()
  for (const e of edges) {
    const toList = incoming.get(e.to) ?? []
    const fromList = outgoing.get(e.from) ?? []
    toList.push(e)
    fromList.push(e)
    incoming.set(e.to, toList)
    outgoing.set(e.from, fromList)
  }
  /** Рёбра предкового конуса группы: входящие рёбра узлов, рекурсивно вверх
   *  через op-станции (value-узлы — терминалы конуса: операнды/параметры). */
  const coneEdges = (group: ReadonlySet<string>): string[] => {
    const acc = new Set<string>()
    const walk = (id: string): void => {
      for (const e of incoming.get(id) ?? []) {
        if (acc.has(e.id)) continue
        acc.add(e.id)
        if (byId.get(e.from)?.kind === 'op') walk(e.from)
      }
    }
    for (const id of group) walk(id)
    return [...acc]
  }
  /** Цепь результата группы: рёбра вниз по потоку через value-узлы до
   *  следующей op-станции; рёбра В op-станции не включаются — их подсветит
   *  шаг той станции (например, mse-grad). */
  const resultEdges = (group: ReadonlySet<string>): string[] => {
    const acc = new Set<string>()
    const walk = (id: string): void => {
      for (const e of outgoing.get(id) ?? []) {
        if (byId.get(e.to)?.kind !== 'value') continue
        if (acc.has(e.id)) continue
        acc.add(e.id)
        walk(e.to)
      }
    }
    for (const id of group) walk(id)
    return [...acc]
  }
  // Шаг ленты — подсветка = исполняемая операция (D-64 п.3; лосс-шаг —
  // UAT 2026-12-03 №7: forward-правило рёбер, поток «от ŷ/y до L»);
  // update — без рёбер (подсветка параметров, анимации нет).
  const stepGroup = (nodeIds: readonly string[], phase: Phase): NodeGroup => {
    const set = new Set(nodeIds)
    let groupEdges: string[] = []
    if (phase === 'forward' || phase === 'loss') {
      groupEdges = nodeIds.flatMap((id) => (incoming.get(id) ?? []).map((e) => e.id))
    } else if (phase === 'backward') {
      groupEdges = [...coneEdges(set), ...resultEdges(set)]
    }
    return { nodes: set, edges: new Set(groupEdges) }
  }
  return {
    nodes,
    nodeById: byId,
    view: graph.view,
    edges,
    stepGroups: spec.render.stepGroups.map((ids, i) => stepGroup(ids, spec.ops[i]?.phase ?? 'forward')),
  }
}
