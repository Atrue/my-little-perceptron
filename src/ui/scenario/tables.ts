/**
 * Чистая сборка производных урока (04-08, WINDOWS #7): всё, что UI раньше
 * замораживал на импорте модулем-константой по уроку открытия (допущение
 * 01.1 «смена урока = reload», сломанное D-59 — сменой без перезагрузки),
 * строится одной функцией от ЯВНОГО спека: инвентарь графа (узлы/рёбра/
 * группы звеньев/группы шагов + lookup узлов и рамки канвы), рамки-нейроны
 * и принадлежность узлов рамкам, звенья/символы цепочки, геометрия
 * подсветки звеньев и lookup render-узлов (живые числа/клик).
 *
 * Функция чистая: без состояния модуля, без кэшей и без чтения реестра —
 * время жизни таблиц = время жизни урока. Их держит ScenarioProvider (useMemo
 * по спеку прогона, монтируется с ключом урока): смена урока или уход со
 * страницы размонтирует провайдер — стандартный реактовский дестрой старых
 * таблиц вместе с локальным состоянием поддерева урока (семантика reload,
 * D-59). Решение владельца 2026-11-24: модульный WeakMap-мемо по спеку
 * отклонён.
 */

import type { RenderNode, ScenarioModel } from '../../run/scenario'
import type { SegmentId } from '../../run/types'
import type { GraphEdge, GraphNode } from '../graph/geometry'
import type { FrameBox } from '../graph/frames'
import type { ChainSegment } from '../chain/links'
import type { GeometryContext } from '../chain/geometry'

/** Группа узлов графа: звено цепи (узлы + рёбра между ними) или шаг ленты. */
export interface NodeGroup {
  readonly nodes: ReadonlySet<string>
  readonly edges: ReadonlySet<string>
}

/** Инвентарь графа вычислений одного урока. */
export interface ScenarioInventory {
  readonly nodes: readonly GraphNode[]
  readonly edges: readonly GraphEdge[]
  /** Lookup узла графа по id (якоря рёбер, подписи). */
  readonly nodeById: ReadonlyMap<string, GraphNode>
  /** Рамки канвы (фиксированные pitch/padding × структура спека). */
  readonly view: { readonly w: number; readonly h: number }
  readonly segmentGroups: Readonly<Record<SegmentId, NodeGroup>>
  readonly stepGroups: readonly NodeGroup[]
}

/** Звенья/символы цепочки одного урока. */
export interface ScenarioChain {
  readonly segments: readonly ChainSegment[]
  readonly symbolToSegment: Readonly<Record<string, SegmentId>>
  readonly numberSyms: Readonly<Record<SegmentId, readonly string[]>>
  readonly symbolNodes: Readonly<Record<string, readonly string[]>>
}

/** Производные урока — таблицы, собранные из одного спека. */
export interface ScenarioTables {
  readonly spec: ScenarioModel
  readonly inventory: ScenarioInventory
  readonly frames: readonly FrameBox[]
  /** id рамки узла-члена (переприкрепление рёбер при коллапсе). */
  readonly nodeFrame: ReadonlyMap<string, string>
  readonly chain: ScenarioChain
  /** Контекст геометрии подсветки звеньев (geometryOf). */
  readonly chainGeometry: GeometryContext
  /** Render-узлы спека по id графа (биндинги живых чисел и клика). */
  readonly renderNodeById: ReadonlyMap<string, RenderNode>
}

/** Сборка таблиц урока — чистая функция спека (RED-скелет: пустые таблицы). */
export function buildScenarioTables(spec: ScenarioModel): ScenarioTables {
  return {
    spec,
    inventory: {
      nodes: [],
      edges: [],
      nodeById: new Map<string, GraphNode>(),
      view: { w: 0, h: 0 },
      segmentGroups: {},
      stepGroups: [],
    },
    frames: [],
    nodeFrame: new Map<string, string>(),
    chain: { segments: [], symbolToSegment: {}, numberSyms: {}, symbolNodes: {} },
    chainGeometry: {
      edges: [],
      segmentGroups: {},
      symbolToSegment: {},
      symbolNodes: {},
    },
    renderNodeById: new Map<string, RenderNode>(),
  }
}
