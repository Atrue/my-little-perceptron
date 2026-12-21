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
 * Группы шага — из модели-цепочки spec.render.steps (re-ревью 2026-12-15,
 * блок 1): подсветка ЯВНА в спеке — anchor-гало; update дополнительно
 * подсвечивает reveals (параметры); остальные фазы — только якорь («один
 * сдвиг за раз»: значения reveals появляются гейтами биндингов, но не
 * подсвечиваются). Рёбра шага — явный список спека.
 */

import type { ScenarioModel, ScenarioStepMeta } from '../../run/scenario'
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
  const stepGroup = (step: ScenarioStepMeta): NodeGroup => ({
    nodes: new Set([step.anchor, ...step.lit]),
    edges: new Set(step.edges.map((e) => `${e.from}->${e.to}`)),
  })
  return {
    nodes,
    nodeById: byId,
    view: graph.view,
    edges,
    stepGroups: spec.render.steps.map(stepGroup),
  }
}

/**
 * Видимый представитель активного узла при коллапсе (блок 3.1 re-ревью
 * 2026-12-15): член свёрнутой рамки представляется своим коллапс-блоком
 * (id рамки), иначе — сам узел. Подсветка активного шага адресуется
 * представителю: невидимый узел подсветить невозможно by construction —
 * его .active и гало переезжают на коллапс-блок. Чистая функция без React
 * (рендер только читает); nodeFrame — таблица ScenarioTables (принадлежность
 * узлов рамкам), collapsed — локальное состояние компонента.
 */
export function visibleRepresentative(
  nodeId: string,
  collapsed: ReadonlySet<string>,
  nodeFrame: ReadonlyMap<string, string>,
): string {
  const frameId = nodeFrame.get(nodeId)
  return frameId !== undefined && collapsed.has(frameId) ? frameId : nodeId
}

