/**
 * Геометрия подсветки звена на графе вычислений (перенос из chainLinks.ts
 * телом, D-34): звено = группа узлов графа (inventory.segmentGroups) —
 * клик по символу формулы подсвечивает группу (узлы-значения/операции +
 * рёбра между ними); точечная подсветка — подмножество symbolNodes спека.
 * Контекст — таблицы ОДНОГО урока (chainGeometryOf: инвентарь + звенья того
 * же спека), 04-08: модульного контекста урока открытия больше нет — вызов
 * geometryOf обязан получить контекст явно.
 */

import type { SegmentId } from '../../run/types'
import type { GraphInventory } from '../graph/inventory'
import type { ScenarioChain } from './links'

/**
 * Геометрия звена на графе вычислений: узлы и рёбра группы (plates/biases —
 * пустые, историческая форма интерфейса сохранена для совместимости).
 */
export interface SegmentGeometry {
  nodes: Set<string>
  edges: Set<string>
  plates: Set<string>
  biases: Set<string>
}

const EMPTY: ReadonlySet<string> = new Set<string>()

function toGeometry(nodes: Iterable<string>, edges: Iterable<string>): SegmentGeometry {
  return { nodes: new Set(nodes), edges: new Set(edges), plates: new Set<string>(), biases: new Set<string>() }
}

/** Контекст геометрии: рёбра/группы графа + символы одного урока. */
export interface GeometryContext {
  edges: readonly { id: string; from: string; to: string }[]
  segmentGroups: Readonly<Record<SegmentId, { nodes: ReadonlySet<string> }>>
  symbolToSegment: Readonly<Record<string, SegmentId>>
  symbolNodes: Readonly<Record<string, readonly string[]>>
}

/** Контекст геометрии урока: инвентарь графа + звенья того же спека. */
export function chainGeometryOf(inventory: GraphInventory, chain: ScenarioChain): GeometryContext {
  return {
    edges: inventory.edges,
    segmentGroups: inventory.segmentGroups,
    symbolToSegment: chain.symbolToSegment,
    symbolNodes: chain.symbolNodes,
  }
}

/** Геометрия подсветки: точечная для символа его звена, целиком для звена. */
export function geometryOf(segment: SegmentId, symbol: string | undefined, ctx: GeometryContext): SegmentGeometry {
  const groupEntry = ctx.segmentGroups[segment]
  if (groupEntry === undefined) return toGeometry([], [])
  const inner = ctx.edges.filter((e) => groupEntry.nodes.has(e.from) && groupEntry.nodes.has(e.to)).map((e) => e.id)
  const whole = toGeometry(groupEntry.nodes, inner)
  if (symbol !== undefined) {
    const subset = ctx.symbolNodes[symbol]
    if (subset !== undefined && ctx.symbolToSegment[symbol] === segment) {
      const allowed = new Set(subset)
      const nodes = [...whole.nodes].filter((n) => allowed.has(n))
      const nodeSet = new Set(nodes)
      const edges = [...whole.edges].filter((e) => {
        const edge = ctx.edges.find((ge) => ge.id === e)!
        return nodeSet.has(edge.from) && nodeSet.has(edge.to)
      })
      if (nodes.length > 0) return toGeometry(nodeSet, edges)
    }
  }
  return whole
}

export { EMPTY as EMPTY_GEOMETRY_SET }
