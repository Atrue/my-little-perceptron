/**
 * Модель графа вычислений (01.2-06, правила владельца 2026-11-05; D-32 —
 * лосс вне графа; 2.1-01/D-35 — update-узел вне графа и matvec-промежуточные
 * без пересадок): диаграмма = буквальный вычислительный граф сети —
 * звено-значение (закруглённый квадрат) и звено-операция (круг), операции
 * по-элементно; константы (x) — белая рамка, параметры — зелёная;
 * update-узла и рёбер к нему НЕТ (SGD-шаг живёт в панели операции, звене W,
 * формуле-строке и drill — расширение D-32); раскладка детерминирована
 * (ранг-колонки × строки, фиксированный pitch — рамки канвы вычислимы
 * из структуры).
 *
 * 02-05: инвентарь параметризован спеком; план 04-06 (D-54 — библиотека ровно
 * трёх уроков): спираль 2-(3-3)-1 (многослойный граф) и урок 1 «Прямая»
 * 1-1-1. План 4.1-03 (D-64 п.2/3/5/9): значения над узлами — чистая функция
 * позиции valueOverY («н/д» — та же позиция, слот не прыгает — п.9); фазные
 * группы шага — подсветка = исполняемая операция (forward — входящие рёбра,
 * backward — конус цепи до результата, update — без рёбер); на графе
 * возвращены узел-метка y и станция «∂» (∂L/∂ŷ — супрессия D-32 частичная).
 * Гейты (все три урока): детерминизм, связность (каждое звено имеет ≥1
 * ребро), инвентарь, фазные группы шагов ленты, отсутствие dangling-ссылок
 * шагов (D-32).
 */

import { describe, expect, it } from 'vitest'
import { buildGraph, graphBounds, NODE_H, type GraphNode } from './geometry'
import * as geometry from './geometry'
import { buildInventory } from './inventory'
import { LESSON1_SCENARIO, LESSON2_SCENARIO, SPIRAL_SCENARIO, type ScenarioModel } from '../../run/scenario'

const ids = (xs: readonly { id: string }[]): string[] => xs.map((n) => n.id)

/** Инвентарь + контракт-проверки, общие для любого сценария (D-30). */
function inventoryGates(spec: ScenarioModel, label: string): void {
  const inv = buildInventory(spec)

  it(`${label}: каждый узел имеет ≥1 ребро; рёбра ссылаются только на существующие узлы`, () => {
    const touched = new Set(inv.edges.flatMap((e) => [e.from, e.to]))
    const known = new Set(inv.nodes.map((n) => n.id))
    for (const n of inv.nodes) {
      expect(touched.has(n.id), `${label}: узел ${n.id} соединён ребром`).toBe(true)
    }
    for (const e of inv.edges) {
      expect(known.has(e.from), `${label}: ребро ${e.id}: from существует`).toBe(true)
      expect(known.has(e.to), `${label}: ребро ${e.id}: to существует`).toBe(true)
    }
  })

  it(`${label}: update-узлов и update-рёбер НЕТ (2.1-01, расширение D-32)`, () => {
    expect(inv.nodes.filter((n) => n.id === 'op:update')).toHaveLength(0)
    expect(inv.nodes.filter((n) => n.label.includes('←'))).toHaveLength(0)
    expect(inv.edges.filter((e) => e.to === 'op:update' || e.from === 'op:update')).toHaveLength(0)
  })

  it(`${label}: ранг-колонки растут слева-направо по цепи: входы → ŷ (лосс и update вне графа, D-32/2.1)`, () => {
    const byId = new Map<string, GraphNode>(inv.nodes.map((n) => [n.id, n]))
    expect(byId.get('x[0]')!.col).toBeLessThan(byId.get('ŷ')!.col)
  })

  it(`${label}: ни одной dangling-ссылки — все id шагов существуют в графе (T-2-10)`, () => {
    const known = new Set(inv.nodes.map((n) => n.id))
    for (const [step, stepIds] of spec.render.stepGroups.entries()) {
      // каждая walked-опа — группа подсветки (план 4.1-10: лосс-шаг = станции)
      expect(stepIds.length, `${label}: шаг ${String(step)}: группа непуста`).toBeGreaterThan(0)
      for (const id of stepIds) {
        expect(known.has(id), `${label}: шаг ${String(step)}: узел ${id} существует`).toBe(true)
      }
    }
  })

  it(`${label}: шагов = ops.length; все группы непустые (лосс-шаг — станции, план 4.1-10)`, () => {
    expect(inv.stepGroups).toHaveLength(spec.ops.length)
    for (const [step, g] of Object.entries(inv.stepGroups)) {
      expect(g.nodes.size, `${label}: шаг ${step} имеет группу узлов`).toBeGreaterThan(0)
    }
  })

  it(`${label}: buildGraph() детерминирован; все звенья внутри рамок канвы`, () => {
    const a = buildGraph(spec)
    const b = buildGraph(spec)
    const pos = (g: typeof a): Record<string, string> => Object.fromEntries(g.nodes.map((n) => [n.id, `${n.x},${n.y}`]))
    expect(pos(a)).toEqual(pos(b))
    const { w, h } = graphBounds(spec)
    expect(a.view).toEqual({ w, h })
    for (const n of a.nodes) {
      expect(n.x, `${label}: узел ${n.id}: x в рамках`).toBeGreaterThanOrEqual(0)
      expect(n.y, `${label}: узел ${n.id}: y в рамках`).toBeGreaterThanOrEqual(0)
      expect(n.x, `${label}: узел ${n.id}: x в рамках`).toBeLessThanOrEqual(w)
      expect(n.y, `${label}: узел ${n.id}: y в рамках`).toBeLessThanOrEqual(h)
    }
  })

  it(`${label}: matvec-промежуточные НЕ порождают звеньев — ребро «·» → «+» без пересадки (2.1-01, фикс 3)`, () => {
    for (const n of inv.nodes) {
      expect(n.id.startsWith('W1x') || n.id === 'Wx' || n.id === 'W2a1', `${label}: промежуточный ${n.id} удалён`).toBe(false)
    }
    // прямое ребро существует для каждой пары «·» → своя «+» (станции лосс-цепи
    // BCE — тоже «·», но питают «ln»: matvec-опрос — по id, не по глифу)
    const matvecIds = inv.nodes.filter((n) => n.id.startsWith('op:matvec')).map((n) => n.id)
    expect(matvecIds.length, `${label}: есть matvec-опы`).toBeGreaterThan(0)
    for (const mv of matvecIds) {
      const hasDirect = inv.edges.some((e) => e.from === mv && inv.nodes.find((n) => n.id === e.to)?.label === '+')
      expect(hasDirect, `${label}: ${mv} → «+» напрямую`).toBe(true)
    }
  })

  it(`${label}: каждый b-узел в колонке своей «·»-опы (под/над ней, 2.1-01, фикс 3)`, () => {
    const byId = new Map<string, GraphNode>(inv.nodes.map((n) => [n.id, n]))
    for (const n of inv.nodes) {
      if (n.role === 'param' && n.id.startsWith('b')) {
        const own = [...byId.values()].find(
          (op) => op.label === '·' && op.col === n.col && Math.abs(op.row - n.row) <= 2,
        )
        expect(own, `${label}: ${n.id} (col ${String(n.col)}) рядом со своей «·»`).toBeDefined()
      }
    }
  })
}

describe('compGraph: инвентарь звеньев спирали 2-(3-3)-1 (многослойный граф)', () => {
  const inv = buildInventory(SPIRAL_SCENARIO)

  it('константы: x[0], x[1], y — белая рамка (y возвращён на граф, D-64 п.5 — супрессия D-32 частичная)', () => {
    const consts = inv.nodes.filter((n) => n.role === 'const')
    expect(ids(consts).sort()).toEqual(['x[0]', 'x[1]', 'y'])
  })

  it('параметры: все 25 (W1×6, b1×3, W2×9, b2×3, W3×3, b3) отображены и обновляются (Gap-ответ владельца)', () => {
    const params = inv.nodes.filter((n) => n.role === 'param')
    expect(params).toHaveLength(25)
    for (const expectId of ['W1[0]', 'W1[1]', 'W1[2]', 'W1[3]', 'W1[4]', 'W1[5]', 'b1[0]', 'b1[1]', 'b1[2]', 'W2[0]', 'W2[8]', 'b2[0]', 'b2[2]', 'W3[0]', 'W3[1]', 'W3[2]', 'b3[0]']) {
      expect(params.some((p) => p.id === expectId), `параметр ${expectId} в графе`).toBe(true)
    }
  })

  it('операции по-элементно: «·»×9, «+»×8, tanh×6, σ, ln×2, «−»×1, ∂×1 (update вне графа, 2.1; лосс-цепь BCE — рамка «Лосс», UAT 2026-12-03 №10)', () => {
    const ops = inv.nodes.filter((n) => n.kind === 'op')
    expect(ops).toHaveLength(28)
    expect(ops.filter((n) => n.label === '·')).toHaveLength(9)
    expect(ops.filter((n) => n.label === '+')).toHaveLength(8)
    expect(ops.filter((n) => n.label === 'tanh')).toHaveLength(6)
    expect(ops.filter((n) => n.label === 'σ')).toHaveLength(1)
    expect(ops.filter((n) => n.label === 'ln')).toHaveLength(2)
    expect(ops.filter((n) => n.label === '−')).toHaveLength(1)
    expect(ops.filter((n) => n.label === '∂')).toHaveLength(1)
  })

  it('промежуточные значения — только именованные звенья цепи: z1×3, a1×3, z2×3, a2×3, z3, ŷ (matvec-промежуточные удалены)', () => {
    const computed = inv.nodes.filter((n) => n.role === 'computed')
    expect(ids(computed).sort()).toEqual([
      'a1[0]',
      'a1[1]',
      'a1[2]',
      'a2[0]',
      'a2[1]',
      'a2[2]',
      'z1[0]',
      'z1[1]',
      'z1[2]',
      'z2[0]',
      'z2[1]',
      'z2[2]',
      'z3',
      'ŷ',
    ])
  })

  it('итого 70 звеньев: 3 константы (x, y) + 25 параметров + 28 операций + 14 значений (64 + 6 станций BCE-цепи, UAT 2026-12-03 №10)', () => {
    expect(inv.nodes).toHaveLength(70)
  })

  it('21 группа шагов ленты; 21-я (sgd) — только параметры, update-узла нет', () => {
    expect(inv.stepGroups).toHaveLength(21)
    const g = inv.stepGroups[20]!
    expect(g.nodes.has('op:update')).toBe(false)
    expect([...g.nodes].filter((id) => id.startsWith('W') || id.startsWith('b'))).toHaveLength(25)
  })
})

describe('compGraph: инвентарь звеньев урока 1 «Прямая» 1-1-1 (D-51/D-64: без узла «=»)', () => {
  const inv = buildInventory(LESSON1_SCENARIO)

  it('11 звеньев: 2 константы (x, y) + 2 параметра (W, b) + 5 операций (· + − ² ∂) + 2 значения (z, ŷ); identity-шаг вне графа (D-64 п.4), лосс — рамка-нейрон «Лосс» (UAT 2026-12-03 №10)', () => {
    expect(inv.nodes).toHaveLength(11)
    expect(ids(inv.nodes.filter((n) => n.role === 'const')).sort()).toEqual(['x[0]', 'y'])
    expect(ids(inv.nodes.filter((n) => n.role === 'param')).sort()).toEqual(['W[0]', 'b[0]'])
    expect(inv.nodes.filter((n) => n.kind === 'op').map((n) => n.label)).toEqual(['·', '+', '−', '²', '∂'])
    expect(ids(inv.nodes.filter((n) => n.role === 'computed')).sort()).toEqual(['z', 'ŷ'])
  })

  it('7 групп шагов; лосс-группа (№3) = станции вычисления (UAT 2026-12-03 №7 — шаг больше не пуст); backward-группы одностанционные (UAT 2026-12-03 №8); 7-я (sgd) — только параметры', () => {
    expect(inv.stepGroups).toHaveLength(7)
    expect([...inv.stepGroups[2]!.nodes], 'лосс-шаг — станции «−» и «²»').toEqual(['op:loss-sub', 'op:loss-sq'])
    expect([...inv.stepGroups[4]!.nodes], 'add-grad — одна станция «+»').toEqual(['op:add'])
    expect([...inv.stepGroups[5]!.nodes], 'matvec-grad — одна станция «·»').toEqual(['op:matvec'])
    const g = inv.stepGroups[6]!
    expect(g.nodes.has('op:update')).toBe(false)
    expect([...g.nodes].filter((id) => id === 'W[0]' || id === 'b[0]')).toHaveLength(2)
  })
})

describe('compGraph: инвентарь звеньев урока 2 «Плоскость» 2-1 (зеркало урока 1, D-64)', () => {
  const inv = buildInventory(LESSON2_SCENARIO)

  it('13 звеньев: 3 константы (x1, x2, y) + 3 параметра (W×2, b) + 5 операций (· + − ² ∂) + 2 значения (z, ŷ) — зеркало урока 1 (лосс — рамка «Лосс», UAT 2026-12-03 №10)', () => {
    expect(inv.nodes).toHaveLength(13)
    expect(ids(inv.nodes.filter((n) => n.role === 'const')).sort()).toEqual(['x[0]', 'x[1]', 'y'])
    expect(ids(inv.nodes.filter((n) => n.role === 'param')).sort()).toEqual(['W[0]', 'W[1]', 'b[0]'])
    expect(inv.nodes.filter((n) => n.kind === 'op').map((n) => n.label)).toEqual(['·', '+', '−', '²', '∂'])
    expect(ids(inv.nodes.filter((n) => n.role === 'computed')).sort()).toEqual(['z', 'ŷ'])
  })

  it('7 групп шагов; лосс-группа (№3) = станции; backward-группы одностанционные (UAT 2026-12-03 №8); 7-я (sgd) — только параметры', () => {
    expect(inv.stepGroups).toHaveLength(7)
    expect([...inv.stepGroups[2]!.nodes]).toEqual(['op:loss-sub', 'op:loss-sq'])
    expect([...inv.stepGroups[4]!.nodes], 'add-grad — одна станция «+»').toEqual(['op:add'])
    expect([...inv.stepGroups[5]!.nodes], 'matvec-grad — одна станция «·»').toEqual(['op:matvec'])
    const g = inv.stepGroups[6]!
    expect(g.nodes.has('op:update')).toBe(false)
    expect([...g.nodes].filter((id) => id === 'W[0]' || id === 'W[1]' || id === 'b[0]')).toHaveLength(3)
  })
})

/**
 * Гейты плана 4.1-03 (D-64 п.2/3/5/9) + план 4.1-10 (UAT 2026-12-03 №7) +
 * план 4.1-11 (однохопное backward-правило — UAT 2026-12-03 №8):
 * фазные группы шага — подсветка шага совпадает с исполняемой операцией.
 * forward и loss — ВХОДЯЩИЕ рёбра оп-группы (операнды → оп; лосс-шаг — поток
 * «от ŷ/y вперёд до L»); backward — ВСЕ рёбра, касающиеся станций группы
 * (входящие + исходящие, один хоп): mse-grad — входы станции ∂; «+» —
 * {·→+, b→+, +→z}; «·» — {x→·, W→·, ·→+}; update — рёбер НЕТ (подсветка
 * параметров без анимации). Значения над узлами — чистая функция позиции
 * valueOverY (оп-круг y−r−8, квадрат y−NODE_H/2−8; «н/д» — та же позиция, п.9).
 */
describe('compGraph: фазные группы шага и значения над узлами (D-64, план 4.1-03)', () => {
  const inv = buildInventory(LESSON1_SCENARIO)

  it('forward-группа (шаг 1): edges = ВХОДЯЩИЕ рёбра оп-группы (операнды → оп)', () => {
    expect([...inv.stepGroups[0]!.nodes]).toEqual(['op:matvec'])
    const groupEdges = [...inv.stepGroups[0]!.edges]
    expect(groupEdges, 'ровно рёбра операндов станции «·»').toHaveLength(2)
    expect(groupEdges).toEqual(expect.arrayContaining(['x[0]->op:matvec', 'W[0]->op:matvec']))
  })

  it('backward-группа mse-grad (шаг 4): узел — станция «∂»; edges = {ŷ→∂, y→∂}', () => {
    expect([...inv.stepGroups[3]!.nodes]).toEqual(['op:mse-grad'])
    const groupEdges = [...inv.stepGroups[3]!.edges]
    expect(groupEdges, 'входы станции ∂: ŷ и y').toHaveLength(2)
    expect(groupEdges).toEqual(expect.arrayContaining(['ŷ->op:mse-grad', 'y->op:mse-grad']))
  })

  it('backward-группа add-grad (шаг 5, UAT 2026-12-03 №8): одна станция «+», edges = один хоп (входящие + исходящие)', () => {
    expect([...inv.stepGroups[4]!.nodes].sort()).toEqual(['op:add'])
    const groupEdges = [...inv.stepGroups[4]!.edges]
    expect(groupEdges, 'однохопный набор «+»: {·→+, b→+, +→z} — без конуса и цепи').toHaveLength(3)
    expect(groupEdges).toEqual(expect.arrayContaining(['op:matvec->op:add', 'b[0]->op:add', 'op:add->z']))
  })

  it('backward-группа matvec-grad (шаг 6, UAT 2026-12-03 №8): одна станция «·», edges = один хоп', () => {
    expect([...inv.stepGroups[5]!.nodes]).toEqual(['op:matvec'])
    const groupEdges = [...inv.stepGroups[5]!.edges]
    expect(groupEdges, 'однохопный набор «·»: {x→·, W→·, ·→+}').toHaveLength(3)
    expect(groupEdges).toEqual(expect.arrayContaining(['x[0]->op:matvec', 'W[0]->op:matvec', 'op:matvec->op:add']))
  })

  it('loss-группа (шаг 3): edges = ВХОДЯЩИЕ рёбра станций — forward-поток от ŷ/y до L (UAT 2026-12-03 №7)', () => {
    expect([...inv.stepGroups[2]!.nodes]).toEqual(['op:loss-sub', 'op:loss-sq'])
    const groupEdges = [...inv.stepGroups[2]!.edges]
    expect(groupEdges, 'входы станций: ŷ→«−», y→«−», «−»→«²»').toHaveLength(3)
    expect(groupEdges).toEqual(
      expect.arrayContaining(['ŷ->op:loss-sub', 'y->op:loss-sub', 'op:loss-sub->op:loss-sq']),
    )
  })

  it('update-группа (шаг 7): edges пусты (без анимации), nodes = параметры', () => {
    expect([...inv.stepGroups[6]!.nodes].sort()).toEqual(['W[0]', 'b[0]'])
    expect(inv.stepGroups[6]!.edges.size, 'update — подсветка параметров без рёбер').toBe(0)
  })

  it('спираль: однохопные наборы backward-шагов по слоям (UAT 2026-12-03 №8)', () => {
    const spiralInv = buildInventory(SPIRAL_SCENARIO)
    // шаг 12 (add-grad L3): одна станция «+» выхода; {matvec3→+, b3→+, +→z3}
    expect([...spiralInv.stepGroups[12]!.nodes]).toEqual(['op:add3'])
    expect([...spiralInv.stepGroups[12]!.edges].sort(), 'однохопный набор «+» выхода').toEqual(
      ['b3[0]->op:add3', 'op:add3->z3', 'op:matvec3->op:add3'].sort(),
    )
    // шаг 13 (matvec-grad L3): станция «·» выхода; входы W3×3 + a2×3, исходящий → «+»
    expect([...spiralInv.stepGroups[13]!.nodes]).toEqual(['op:matvec3'])
    expect([...spiralInv.stepGroups[13]!.edges].sort(), 'однохопный набор «·» выхода').toEqual(
      [
        'W3[0]->op:matvec3',
        'W3[1]->op:matvec3',
        'W3[2]->op:matvec3',
        'a2[0]->op:matvec3',
        'a2[1]->op:matvec3',
        'a2[2]->op:matvec3',
        'op:matvec3->op:add3',
      ].sort(),
    )
    // скрытые слои: add-grad L2 (шаг 15) — 3 станции × 3 ребра; matvec-grad L2 (шаг 16) — 3 × 5
    expect([...spiralInv.stepGroups[15]!.nodes].sort()).toEqual(['op:add2[0]', 'op:add2[1]', 'op:add2[2]'])
    expect([...spiralInv.stepGroups[15]!.edges], '«+» второго слоя: по 3 однохопных ребра на станцию').toHaveLength(9)
    expect([...spiralInv.stepGroups[16]!.nodes].sort()).toEqual(['op:matvec2[0]', 'op:matvec2[1]', 'op:matvec2[2]'])
    expect([...spiralInv.stepGroups[16]!.edges], '«·» второго слоя: W2×3 + a1 + → «+» на станцию').toHaveLength(15)
    // sigmoid-grad (шаг 11): однохоп σ — вход z3, исходящий → ŷ
    expect([...spiralInv.stepGroups[11]!.edges].sort(), 'однохопный набор σ: {z3→σ, σ→ŷ}').toEqual(
      ['op:sigmoid->ŷ', 'z3->op:sigmoid'].sort(),
    )
    // bce-grad (шаг 10): входы станции ∂ без изменений (исходящих у «∂» нет)
    expect([...spiralInv.stepGroups[10]!.edges].sort(), 'mse/bce-grad — входы станции ∂').toEqual(
      ['y->op:bce-grad', 'ŷ->op:bce-grad'].sort(),
    )
  })

  it('инвентарь уроков 1–2: узлы y (value) и op:mse-grad (op, «∂») присутствуют; связность держат общие гейты инвентаря', () => {
    for (const spec of [LESSON1_SCENARIO, LESSON2_SCENARIO]) {
      const lessonInv = buildInventory(spec)
      const y = lessonInv.nodeById.get('y')
      expect(y, `${spec.id}: узел-метка y на графе`).toBeDefined()
      expect(y!.kind, 'y — узел-значение').toBe('value')
      const dg = lessonInv.nodeById.get('op:mse-grad')
      expect(dg, `${spec.id}: станция «∂» на графе`).toBeDefined()
      expect(dg!.kind, '«∂» — оп-станция').toBe('op')
      expect(dg!.label, 'глиф станции — «∂»').toBe('∂')
    }
  })

  it('valueOverY: значение НАД узлом — оп-круг y−r−8, квадрат y−NODE_H/2−8 (п.2); «н/д» — та же функция позиции (п.9)', () => {
    const fn = (geometry as unknown as Record<string, unknown>).valueOverY
    expect(typeof fn, 'valueOverY экспортирован из geometry (чистая функция позиции)').toBe('function')
    const over = fn as (node: { kind: 'op' | 'value'; y: number; r?: number }) => number
    expect(over({ kind: 'op', y: 100, r: 15 }), 'оп-круг: y − r − 8').toBe(77)
    expect(over({ kind: 'value', y: 100 }), 'квадрат: y − NODE_H/2 − 8').toBe(100 - NODE_H / 2 - 8)
  })
})

inventoryGates(SPIRAL_SCENARIO, 'спираль')
inventoryGates(LESSON1_SCENARIO, 'урок 1')
inventoryGates(LESSON2_SCENARIO, 'урок 2')
