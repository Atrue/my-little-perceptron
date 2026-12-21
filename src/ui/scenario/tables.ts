/**
 * Чистая сборка производных урока (04-08, WINDOWS #7; teardown 4.1-02,
 * D-64 п.1): всё, что UI раньше замораживал на импорте модулем-константой
 * по уроку открытия (допущение 01.1 «смена урока = reload», сломанное
 * D-59 — сменой без перезагрузки), строится одной функцией от ЯВНОГО спека:
 * инвентарь графа (узлы/рёбра/группы шагов + lookup узлов и рамки канвы),
 * рамки-нейроны и принадлежность узлов рамкам, lookup render-узлов (живые
 * числа/клик). Звеньевого слоя нет — формула-хребет удалён целиком
 * (супрессия D-26): цепь и геометрия подсветки звеньев в таблицах больше нет.
 *
 * Функция чистая: без состояния модуля, без кэшей и без чтения реестра —
 * одинаковый спек даёт структурно равные таблицы, разные уроки — разные.
 * Время жизни таблиц = время жизни урока: их держит ScenarioProvider (useMemo
 * по спеку прогона, монтируется с ключом урока) — смена урока или уход со
 * страницы размонтирует провайдер, стандартный реактовский дестрой старых
 * таблиц вместе с локальным состоянием поддерева урока (семантика reload,
 * D-59). Решение владельца 2026-11-24: модульный WeakMap-мемо по спеку
 * отклонён.
 */

import type { RenderNode, ScenarioModel } from '../../run/scenario'
import type { FrameBox } from '../graph/frames'
import type { GraphInventory } from '../graph/inventory'
import { frameGeometry, frameOfNode } from '../graph/frames'
import { buildInventory } from '../graph/inventory'

/** Производные урока — таблицы, собранные из одного спека. */
export interface ScenarioTables {
  readonly spec: ScenarioModel
  readonly inventory: GraphInventory
  /** Рамки-нейроны в координатах канвы (bbox членов ± FRAME_PAD). */
  readonly frames: readonly FrameBox[]
  /** id рамки узла-члена (переприкрепление рёбер при коллапсе). */
  readonly nodeFrame: ReadonlyMap<string, string>
  /** Render-узлы спека по id графа (биндинги живых чисел и клика). */
  readonly renderNodeById: ReadonlyMap<string, RenderNode>
}

/**
 * Таблицы урока: инвентарь → рамки → lookup render-узлов — одна цепочка
 * чистых функций от spec.render. Геометрия внутри урока не меняется от
 * способа сборки: те же строители, тот же спек.
 */
export function buildScenarioTables(spec: ScenarioModel): ScenarioTables {
  return {
    spec,
    inventory: buildInventory(spec),
    frames: frameGeometry(spec),
    nodeFrame: frameOfNode(spec),
    renderNodeById: new Map(spec.render.nodes.map((n) => [n.id, n])),
  }
}
