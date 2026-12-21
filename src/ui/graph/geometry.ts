/**
 * Геометрия графа вычислений (перенос из compGraph.ts телом, D-34):
 * детерминированная раскладка — координаты чистая функция структуры
 * (ранг-колонка × строка × фиксированный pitch), никаких авто-layout/
 * случайностей — одинаковый вход даёт бит-идентичную картину (e2e-дисциплина).
 * Чистый data-слой без React (fast-refresh-safe). Спек — обязательный
 * аргумент (04-08): таблицы строятся для урока прогона, а не для урока
 * открытия страницы.
 */

import type { ScenarioModel } from '../../run/scenario'

export type GraphNodeKind = 'value' | 'op'
export type GraphNodeRole = 'const' | 'param' | 'computed' | 'op'

export interface GraphNode {
  readonly id: string
  readonly kind: GraphNodeKind
  readonly role: GraphNodeRole
  /** Display-подпись (SvgSubLabel: z1[0] → z₁[0]); для операций — глиф оп. */
  readonly label: string
  /** Ранг-колонка топологической глубины (0 = входы/параметры). */
  readonly col: number
  /** Строка раскладки (строки нейронов; детерминированная таблица). */
  readonly row: number
  /** Координаты центра в рамках канвы (PAD + col/row × pitch). */
  readonly x: number
  readonly y: number
}

export interface GraphEdge {
  readonly id: string
  readonly from: string
  readonly to: string
}

/** Рамки канвы: фиксированные pitch/padding, размер — функция структуры. */
export const PITCH_X = 78
export const PITCH_Y = 56
export const PAD_X = 34
/** 2.1-03: запас под рамку-нейрон строки 0 (полублок 24 + FRAME_PAD 12 + заголовок). */
export const PAD_Y = 56
/** Узел-значение — квадрат 1:1 (2.1-02, фикс 5). */
export const NODE_W = 48
export const NODE_H = 48

/**
 * Значение НАД узлом (D-64 п.2/9, план 4.1-03): детерминированная позиция —
 * одна и та же для числа и «н/д» (слот не прыгает). Оп-круг: y − r − 8;
 * квадрат-значение: y − NODE_H/2 − 8. Градиент ∂ — под узлом (как было).
 *
 * Проверка коллизий верхней строки спирали (план Б UI-SPEC, детерминированно,
 * без DOM-замеров) — PITCH_Y/PAD_Y оставлены 56/56, причина: (а) интервал
 * «значение над узлом» ↔ «∂ под узлом предыдущей строки» при PITCH_Y 56 =
 * 6px чистого зазора (банды [row+16..row+25] против [row+31..row+40]) —
 * коллизии межстрочных зон нет; (б) единственный плотный контакт — банд
 * заголовка рамки и значения над квадратом ВЕРХНЕГО ряда члена — геометрия
 * ОТНОСИТЕЛЬНА рамке (title = box.y − 4, значение = node.y − 32 = box.y + 4),
 * поэтому PITCH_Y/PAD_Y на неё не влияют; зазор банд ≈ 1px по десцендерам —
 * принято. Увеличение констант сдвинуло бы канву целиком, не разведя банды.
 */
export function valueOverY(node: { kind: GraphNodeKind; y: number; r?: number }): number {
  return node.kind === 'op' ? node.y - (node.r ?? 14) - 8 : node.y - NODE_H / 2 - 8
}

/** Рамки канвы из данных спека (максимум col/row + один pitch запас). */
export function graphBounds(spec: ScenarioModel): { w: number; h: number } {
  let maxCol = 0
  let maxRow = 0
  for (const n of spec.render.nodes) {
    if (n.col > maxCol) maxCol = n.col
    if (n.row > maxRow) maxRow = n.row
  }
  return { w: PAD_X + maxCol * PITCH_X + NODE_W, h: PAD_Y + maxRow * PITCH_Y + NODE_H }
}

/** Полный граф с координатами и рамками (чистая функция структуры спека). */
export function buildGraph(spec: ScenarioModel): { nodes: readonly GraphNode[]; view: { w: number; h: number } } {
  const nodes = spec.render.nodes.map((s) => ({
    id: s.id,
    kind: s.kind,
    role: s.role,
    label: s.label,
    col: s.col,
    row: s.row,
    x: PAD_X + s.col * PITCH_X,
    y: PAD_Y + s.row * PITCH_Y,
  }))
  return { nodes, view: graphBounds(spec) }
}
