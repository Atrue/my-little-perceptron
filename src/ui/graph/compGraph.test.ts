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
import { buildInventory, visibleRepresentative } from './inventory'
import { frameOfNode } from './frames'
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
    for (const [step, g] of inv.stepGroups.entries()) {
      // каждая группа подсветки — из цепочки spec.render.steps (ревью 2026-12-15)
      expect(g.nodes.size, `${label}: шаг ${String(step)}: группа непуста`).toBeGreaterThan(0)
      for (const id of g.nodes) {
        expect(known.has(id), `${label}: шаг ${String(step)}: узел ${id} существует`).toBe(true)
      }
      for (const edgeId of g.edges) {
        expect(
          inv.edges.some((e) => e.id === edgeId),
          `${label}: шаг ${String(step)}: ребро ${edgeId} существует`,
        ).toBe(true)
      }
    }
  })

  it(`${label}: шагов = steps.length; все группы непустые (hop-шаг — станция прихода)`, () => {
    expect(inv.stepGroups).toHaveLength(spec.render.steps.length)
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

  it('операции по-элементно: «·»×7, «+»×7, tanh×6, σ, ∂×1 (update вне графа, 2.1; лосс-цепь BCE снята с графа — ревью 2026-12-15)', () => {
    const ops = inv.nodes.filter((n) => n.kind === 'op')
    expect(ops).toHaveLength(22)
    expect(ops.filter((n) => n.label === '·')).toHaveLength(7)
    expect(ops.filter((n) => n.label === '+')).toHaveLength(7)
    expect(ops.filter((n) => n.label === 'tanh')).toHaveLength(6)
    expect(ops.filter((n) => n.label === 'σ')).toHaveLength(1)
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

  it('итого 64 звена: 3 константы (x, y) + 25 параметров + 22 операции + 14 значений (станции BCE-цепи сняты с графа, ревью 2026-12-15)', () => {
    expect(inv.nodes).toHaveLength(64)
  })

  it('33 группы шагов ленты (цепочка 4.1-24); 33-я (sgd) — только параметры, update-узла нет', () => {
    expect(inv.stepGroups).toHaveLength(33)
    const g = inv.stepGroups[32]!
    expect(g.nodes.has('op:update')).toBe(false)
    expect([...g.nodes].filter((id) => id.startsWith('W') || id.startsWith('b'))).toHaveLength(25)
  })
})

describe('compGraph: инвентарь звеньев урока 1 «Прямая» 1-1-1 (D-51/D-64: без узла «=»)', () => {
  const inv = buildInventory(LESSON1_SCENARIO)

  it('8 звеньев: 2 константы (x, y) + 2 параметра (W, b) + 3 операции (· + ∂) + 1 значение (ŷ); identity-шаг вне графа (D-64 п.4), узел z и рамка «Лосс» удалены (ревью 2026-12-15)', () => {
    expect(inv.nodes).toHaveLength(8)
    expect(ids(inv.nodes.filter((n) => n.role === 'const')).sort()).toEqual(['x[0]', 'y'])
    expect(ids(inv.nodes.filter((n) => n.role === 'param')).sort()).toEqual(['W[0]', 'b[0]'])
    expect(inv.nodes.filter((n) => n.kind === 'op').map((n) => n.label)).toEqual(['·', '+', '∂'])
    expect(ids(inv.nodes.filter((n) => n.role === 'computed')).sort()).toEqual(['ŷ'])
  })

  it('9 групп шагов цепочки (канон владельца 2026-12-18); «∂»-группа (№4) одна станция; hop-группы (№3, №5, №8) = станции прихода; веер (№7) — «·»+b₁; 9-я (sgd) — параметры', () => {
    expect(inv.stepGroups).toHaveLength(9)
    expect([...inv.stepGroups[2]!.nodes], 'hop copy(ŷ) — станция прихода ŷ').toEqual(['ŷ'])
    expect([...inv.stepGroups[3]!.nodes], '«∂» — одна станция').toEqual(['op:mse-grad'])
    expect([...inv.stepGroups[4]!.nodes], 'hop приход ∂ŷ — станция ŷ').toEqual(['ŷ'])
    expect([...inv.stepGroups[5]!.nodes], '«+»-hop — горит только «+»').toEqual(['op:add'])
    expect([...inv.stepGroups[6]!.nodes], 'веер — горят «·» и b₁ (значения W/x появляются на приходе)').toEqual(['op:matvec', 'b[0]'])
    expect([...inv.stepGroups[7]!.nodes], 'приход — ∂w₁,₁/∂x под узлами').toEqual(['W[0]', 'x[0]'])
    const g = inv.stepGroups[8]!
    expect(g.nodes.has('op:update')).toBe(false)
    expect([...g.nodes].filter((id) => id === 'W[0]' || id === 'b[0]')).toHaveLength(2)
  })
})

describe('compGraph: инвентарь звеньев урока 2 «Плоскость» 2-1 (зеркало урока 1, D-64)', () => {
  const inv = buildInventory(LESSON2_SCENARIO)

  it('10 звеньев: 3 константы (x1, x2, y) + 3 параметра (W×2, b) + 3 операции (· + ∂) + 1 значение (ŷ) — зеркало урока 1 (ревью 2026-12-15)', () => {
    expect(inv.nodes).toHaveLength(10)
    expect(ids(inv.nodes.filter((n) => n.role === 'const')).sort()).toEqual(['x[0]', 'x[1]', 'y'])
    expect(ids(inv.nodes.filter((n) => n.role === 'param')).sort()).toEqual(['W[0]', 'W[1]', 'b[0]'])
    expect(inv.nodes.filter((n) => n.kind === 'op').map((n) => n.label)).toEqual(['·', '+', '∂'])
    expect(ids(inv.nodes.filter((n) => n.role === 'computed')).sort()).toEqual(['ŷ'])
  })

  it('9 групп шагов цепочки — зеркало урока 1 (канон 2026-12-18); backward/hop — как у урока 1; 9-я (sgd) — параметры W×2/b', () => {
    expect(inv.stepGroups).toHaveLength(9)
    expect([...inv.stepGroups[5]!.nodes], '«+»-hop — горит только «+»').toEqual(['op:add'])
    expect([...inv.stepGroups[6]!.nodes], 'веер — горят «·» и b₁').toEqual(['op:matvec', 'b[0]'])
    expect([...inv.stepGroups[7]!.nodes].sort(), 'приход — ∂w под весами и ∂x под входами').toEqual(['W[0]', 'W[1]', 'x[0]', 'x[1]'])
    const g = inv.stepGroups[8]!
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
describe('compGraph: группы шага цепочки и значения над узлами (D-64, ревью 2026-12-15)', () => {
  const inv = buildInventory(LESSON1_SCENARIO)

  it('forward-группа (шаг 1): edges = ВХОДЯЩИЕ рёбра оп-группы (операнды → оп)', () => {
    expect([...inv.stepGroups[0]!.nodes]).toEqual(['op:matvec'])
    const groupEdges = [...inv.stepGroups[0]!.edges]
    expect(groupEdges, 'ровно рёбра операндов станции «·»').toHaveLength(2)
    expect(groupEdges).toEqual(expect.arrayContaining(['x[0]->op:matvec', 'W[0]->op:matvec']))
  })

  it('hop copy(ŷ) (шаг 3): станция прихода ŷ, edges = соединение «+»→ŷ', () => {
    expect([...inv.stepGroups[2]!.nodes]).toEqual(['ŷ'])
    expect([...inv.stepGroups[2]!.edges]).toEqual(['op:add->ŷ'])
  })

  it('backward-группа «∂» (шаг 4): узел — станция «∂»; edges = {ŷ→∂, y→∂}', () => {
    expect([...inv.stepGroups[3]!.nodes]).toEqual(['op:mse-grad'])
    const groupEdges = [...inv.stepGroups[3]!.edges]
    expect(groupEdges, 'входы станции ∂: ŷ и y').toHaveLength(2)
    expect(groupEdges).toEqual(expect.arrayContaining(['ŷ->op:mse-grad', 'y->op:mse-grad']))
  })

  it('hop приход ∂ŷ (шаг 5): станция ŷ, edges = соединение ŷ→∂', () => {
    expect([...inv.stepGroups[4]!.nodes]).toEqual(['ŷ'])
    expect([...inv.stepGroups[4]!.edges]).toEqual(['ŷ->op:mse-grad'])
  })

  it('«+»-hop (шаг 6, один сдвиг за раз): горит только «+», edges = соединение ŷ—«+»', () => {
    expect([...inv.stepGroups[5]!.nodes]).toEqual(['op:add'])
    expect([...inv.stepGroups[5]!.edges], 'одно соединение от ŷ до «+»').toEqual(['op:add->ŷ'])
  })

  it('веер (шаг 7): горят «·» и b₁, edges = соединения «·»—«+» и b₁—«+» (значения W/x — гейтами биндингов на приходе, без подсветки)', () => {
    expect([...inv.stepGroups[6]!.nodes]).toEqual(['op:matvec', 'b[0]'])
    const groupEdges = [...inv.stepGroups[6]!.edges]
    expect(groupEdges, 'два соединения веера').toHaveLength(2)
    expect(groupEdges).toEqual(expect.arrayContaining(['op:matvec->op:add', 'b[0]->op:add']))
  })

  it('приход (шаг 8, hop): станции W/x, edges = рёбра В «·» (реверсируются data-flow=backward)', () => {
    expect([...inv.stepGroups[7]!.nodes].sort()).toEqual(['W[0]', 'x[0]'])
    expect([...inv.stepGroups[7]!.edges].sort(), 'приход: рёбра x→«·» и W→«·»').toEqual(
      ['W[0]->op:matvec', 'x[0]->op:matvec'].sort(),
    )
  })

  it('update-группа (шаг 9): edges пусты (без анимации), nodes = параметры', () => {
    expect([...inv.stepGroups[8]!.nodes].sort()).toEqual(['W[0]', 'b[0]'])
    expect(inv.stepGroups[8]!.edges.size, 'update — подсветка параметров без рёбер').toBe(0)
  })

  it('спираль: приход-шаги вертикалей + однохопные наборы backward-шагов по слоям + arrival вееров (канон 2026-12-18, цепочка 33 — план 4.1-24; hop «∂»→ŷ — s17)', () => {
    const spiralInv = buildInventory(SPIRAL_SCENARIO)
    // приход z1 (s3, 0-based 2): вертикаль разом; явные рёбра — В узлы вертикали
    expect([...spiralInv.stepGroups[2]!.nodes].sort(), 'приход z1 — вертикаль разом').toEqual(
      ['z1[0]', 'z1[1]', 'z1[2]'].sort(),
    )
    expect([...spiralInv.stepGroups[2]!.edges].sort(), 'приход z1: рёбра «+»→z по каждому элементу').toEqual(
      ['op:add1[0]->z1[0]', 'op:add1[1]->z1[1]', 'op:add1[2]->z1[2]'].sort(),
    )
    // приход a1 (s5): вертикаль разом, рёбра tanh→a
    expect([...spiralInv.stepGroups[4]!.nodes].sort(), 'приход a1').toEqual(['a1[0]', 'a1[1]', 'a1[2]'].sort())
    expect([...spiralInv.stepGroups[4]!.edges].sort(), 'приход a1: рёбра tanh→a').toEqual(
      ['op:tanh1[0]->a1[0]', 'op:tanh1[1]->a1[1]', 'op:tanh1[2]->a1[2]'].sort(),
    )
    // приходы z2 (s8) / a2 (s10) — зеркально второму слою
    expect([...spiralInv.stepGroups[7]!.nodes].sort(), 'приход z2').toEqual(['z2[0]', 'z2[1]', 'z2[2]'].sort())
    expect([...spiralInv.stepGroups[7]!.edges]).toHaveLength(3)
    expect([...spiralInv.stepGroups[9]!.nodes].sort(), 'приход a2').toEqual(['a2[0]', 'a2[1]', 'a2[2]'].sort())
    expect([...spiralInv.stepGroups[9]!.edges]).toHaveLength(3)
    // приход z3,1 (s13) и ŷ (s15) — одиночные узлы, ребро станции-производителя
    expect([...spiralInv.stepGroups[12]!.nodes]).toEqual(['z3'])
    expect([...spiralInv.stepGroups[12]!.edges]).toEqual(['op:add3->z3'])
    expect([...spiralInv.stepGroups[14]!.nodes]).toEqual(['ŷ'])
    expect([...spiralInv.stepGroups[14]!.edges]).toEqual(['op:sigmoid->ŷ'])
    // «∂» (s16): входы станции ∂; hop прихода (s17) — соединение ŷ→∂
    expect([...spiralInv.stepGroups[15]!.edges].sort(), 'bce-grad — входы станции ∂').toEqual(
      ['y->op:bce-grad', 'ŷ->op:bce-grad'].sort(),
    )
    expect([...spiralInv.stepGroups[16]!.nodes], 'hop прихода ∂ŷ — станция ŷ').toEqual(['ŷ'])
    expect([...spiralInv.stepGroups[16]!.edges]).toEqual(['ŷ->op:bce-grad'])
    // σ-grad (s18): ребро от источника волны ŷ к lit σ (реверс до σ —
    // план 4.1-28, «до выделенного элемента»)
    expect([...spiralInv.stepGroups[17]!.edges], 'σ-grad: ребро σ→ŷ (реверс до lit σ)').toEqual(
      ['op:sigmoid->ŷ'],
    )
    // приход ∂z3 на z3 (s19, backward): ребро z3→σ — реверс-анимация до lit z3
    expect([...spiralInv.stepGroups[18]!.nodes]).toEqual(['z3'])
    expect([...spiralInv.stepGroups[18]!.edges], 'приход ∂z3: ребро z3→σ (реверс до z3)').toEqual(['z3->op:sigmoid'])
    // шаг 20 (add-grad L3): одна станция «+» выхода; ребро от z3 (источника
    // волны) — b3 не lit, его сторона не анимируется
    expect([...spiralInv.stepGroups[19]!.nodes]).toEqual(['op:add3'])
    expect([...spiralInv.stepGroups[19]!.edges], '«+»3-grad: ребро «+»3→z3 (реверс до lit «+»3)').toEqual(
      ['op:add3->z3'],
    )
    // шаг 21 (веер matvec-grad L3): «·» + b3 (канон cycle 6, план 4.1-30 —
    // зеркало s7 урока 1); рёбра от «+»3 к обоим потребителям
    expect([...spiralInv.stepGroups[20]!.nodes].sort()).toEqual(['b3[0]', 'op:matvec3'])
    expect([...spiralInv.stepGroups[20]!.edges].sort(), 'веер L3: рёбра «·»3→«+»3 и b3→«+»3 (реверс до lit)').toEqual(
      ['op:matvec3->op:add3', 'b3[0]->op:add3'].sort(),
    )
    // шаг 22 (arrival L3): ТОЛЬКО value-узлы W3×3/a2×3 (станции tanh2 чистые —
    // их шаг s23; план 4.1-28); рёбра — веерные В «·» выхода (реверс при
    // backward — конец на W3/a2)
    expect([...spiralInv.stepGroups[21]!.nodes].sort(), 'arrival L3 — только value-узлы W3/a2').toEqual(
      ['W3[0]', 'W3[1]', 'W3[2]', 'a2[0]', 'a2[1]', 'a2[2]'].sort(),
    )
    expect([...spiralInv.stepGroups[21]!.edges].sort(), 'arrival L3: рёбра В «·» выхода').toEqual(
      [
        'W3[0]->op:matvec3',
        'W3[1]->op:matvec3',
        'W3[2]->op:matvec3',
        'a2[0]->op:matvec3',
        'a2[1]->op:matvec3',
        'a2[2]->op:matvec3',
      ].sort(),
    )
    // скрытые слои: add-grad L2 (шаг 25) — по ребру от z2 на станцию;
    // веер matvec-grad L2 (шаг 26) — по ребру от «+»2
    expect([...spiralInv.stepGroups[24]!.nodes].sort()).toEqual(['op:add2[0]', 'op:add2[1]', 'op:add2[2]'])
    expect([...spiralInv.stepGroups[24]!.edges].sort(), '«+»2-grad: рёбра «+»2→z2 (реверс до lit)').toEqual(
      ['op:add2[0]->z2[0]', 'op:add2[1]->z2[1]', 'op:add2[2]->z2[2]'].sort(),
    )
    expect([...spiralInv.stepGroups[25]!.nodes].sort()).toEqual(
      ['b2[0]', 'b2[1]', 'b2[2]', 'op:matvec2[0]', 'op:matvec2[1]', 'op:matvec2[2]'],
    )
    expect([...spiralInv.stepGroups[25]!.edges].sort(), 'веер L2: рёбра «·»2→«+»2 и b2→«+»2 (реверс до lit)').toEqual(
      [
        'op:matvec2[0]->op:add2[0]',
        'op:matvec2[1]->op:add2[1]',
        'op:matvec2[2]->op:add2[2]',
        'b2[0]->op:add2[0]',
        'b2[1]->op:add2[1]',
        'b2[2]->op:add2[2]',
      ].sort(),
    )
    // веер matvec-grad L1 (шаг 31) — зеркало: «·» + b1 (канон cycle 6,
    // план 4.1-30); рёбра «·»→«+» и b→«+» по каждому нейрону
    expect([...spiralInv.stepGroups[30]!.nodes].sort()).toEqual(
      ['b1[0]', 'b1[1]', 'b1[2]', 'op:matvec1[0]', 'op:matvec1[1]', 'op:matvec1[2]'],
    )
    expect([...spiralInv.stepGroups[30]!.edges].sort(), 'веер L1: рёбра «·»1→«+»1 и b1→«+»1 (реверс до lit)').toEqual(
      [
        'op:matvec1[0]->op:add1[0]',
        'op:matvec1[1]->op:add1[1]',
        'op:matvec1[2]->op:add1[2]',
        'b1[0]->op:add1[0]',
        'b1[1]->op:add1[1]',
        'b1[2]->op:add1[2]',
      ].sort(),
    )
    // приход ∂z2 на z2-вертикаль (s24): рёбра z2→tanh2 (реверс до lit z2)
    expect([...spiralInv.stepGroups[23]!.nodes].sort(), 'приход ∂z2 — вертикаль разом').toEqual(
      ['z2[0]', 'z2[1]', 'z2[2]'].sort(),
    )
    expect([...spiralInv.stepGroups[23]!.edges].sort(), 'приход ∂z2: рёбра z2→tanh2 (реверс до z2)').toEqual(
      ['z2[0]->op:tanh2[0]', 'z2[1]->op:tanh2[1]', 'z2[2]->op:tanh2[2]'].sort(),
    )
    // шаг 27 (arrival L2): ТОЛЬКО value-узлы W2×9/a1×3 (tanh1 — свой шаг s28);
    // рёбра — веерные В «·» второго слоя
    expect([...spiralInv.stepGroups[26]!.nodes].sort(), 'arrival L2 — только value-узлы W2/a1').toEqual(
      [...Array.from({ length: 9 }, (_, m) => `W2[${String(m)}]`), 'a1[0]', 'a1[1]', 'a1[2]'].sort(),
    )
    expect([...spiralInv.stepGroups[26]!.edges], 'arrival L2: по 6 рёбер на каждый «·» (W×3 + a1×3, dense W2)').toHaveLength(18)
    // приход ∂z1 на z1-вертикаль (s29): рёбра z1→tanh1 (реверс до lit z1)
    expect([...spiralInv.stepGroups[28]!.nodes].sort(), 'приход ∂z1 — вертикаль разом').toEqual(
      ['z1[0]', 'z1[1]', 'z1[2]'].sort(),
    )
    expect([...spiralInv.stepGroups[28]!.edges].sort(), 'приход ∂z1: рёбра z1→tanh1 (реверс до z1)').toEqual(
      ['z1[0]->op:tanh1[0]', 'z1[1]->op:tanh1[1]', 'z1[2]->op:tanh1[2]'].sort(),
    )
    // шаг 32 (arrival L1): value-узлы W1×6/x×2; рёбра — В «·» первого слоя
    expect([...spiralInv.stepGroups[31]!.nodes].sort(), 'arrival L1 — W1/x').toEqual(
      [...Array.from({ length: 6 }, (_, m) => `W1[${String(m)}]`), 'x[0]', 'x[1]'].sort(),
    )
    expect([...spiralInv.stepGroups[31]!.edges], 'arrival L1: по 4 ребра на каждый «·» (W×2 + x×2)').toHaveLength(12)
  })

  it('спираль: гейты класса ошибки (план 4.1-28, cycle 5) — hop-группы без op-станций; каждое backward-ребро заканчивается на группе своего шага', () => {
    const spiralInv = buildInventory(SPIRAL_SCENARIO)
    const steps = SPIRAL_SCENARIO.render.steps
    for (const [i, g] of spiralInv.stepGroups.entries()) {
      const s = steps[i]!
      if (s.ops.length === 0) {
        const opIds = [...g.nodes].filter((id) => spiralInv.nodeById.get(id)?.kind === 'op')
        expect(opIds, `s${String(i + 1)}: приход — только value-узлы (станций нет)`).toEqual([])
      }
      if (s.phase === 'backward') {
        expect(g.edges.size, `s${String(i + 1)}: рёбра заданы`).toBeGreaterThan(0)
        const prev = spiralInv.stepGroups[i - 1]!
        for (const edgeId of g.edges) {
          const [from, to] = edgeId.split('->')
          expect(g.nodes.has(from!), `s${String(i + 1)}: ребро ${edgeId} — конец анимации (реверс) в группе шага`).toBe(true)
          expect(prev.nodes.has(to!) || g.nodes.has(to!), `s${String(i + 1)}: ребро ${edgeId} — от источника волны`).toBe(true)
        }
      }
    }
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

/**
 * Гейты представителя активной группы при коллапсе (блок 3.1 re-ревью
 * 2026-12-15, план 4.1-14): подсветка адресуется ВИДИМОМУ узлу-представителю
 * группы — член свёрнутой рамки представляется коллапс-блоком (id рамки),
 * при раскрытии — сам узел; правило — чистая функция inventory, рендер
 * только читает.
 */
describe('visibleRepresentative: подсветка коллапса адресуется видимому представителю (блок 3.1, план 4.1-14)', () => {
  const spiralFrame = frameOfNode(SPIRAL_SCENARIO)
  const n1Members = SPIRAL_SCENARIO.render.frames.find((f) => f.id === 'n1')!.nodes

  it('(а) спираль: при коллапсе рамки n1 представитель каждого её члена = «n1» (коллапс-блок); члены других рамок — свои блоки', () => {
    const collapsed = new Set(['n1', 'n4'])
    for (const id of n1Members) {
      expect(visibleRepresentative(id, collapsed, spiralFrame), `${id}: представитель — коллапс-блок n1`).toBe('n1')
    }
    const n4Members = SPIRAL_SCENARIO.render.frames.find((f) => f.id === 'n4')!.nodes
    for (const id of n4Members) {
      expect(visibleRepresentative(id, collapsed, spiralFrame), `${id}: представитель — коллапс-блок n4`).toBe('n4')
    }
  })

  it('(б) при раскрытии представители — сами узлы; узел чужой свёрнутой рамки не затрагивается', () => {
    for (const id of n1Members) {
      expect(visibleRepresentative(id, new Set(), spiralFrame), `${id}: рамка раскрыта — представитель сам узел`).toBe(id)
    }
    const collapsedOther = new Set(['n2'])
    for (const id of n1Members) {
      expect(visibleRepresentative(id, collapsedOther, spiralFrame), `${id}: свёрнута n2 — представитель сам узел`).toBe(id)
    }
  })

  it('(в) детерминизм: два вызова на полном инвентаре — идентичные результаты; нечлен рамки — всегда сам узел', () => {
    const collapsed = new Set(['n1', 'n4', 'n7'])
    const allIds = SPIRAL_SCENARIO.render.nodes.map((n) => n.id)
    const first = allIds.map((id) => visibleRepresentative(id, collapsed, spiralFrame))
    const second = allIds.map((id) => visibleRepresentative(id, collapsed, spiralFrame))
    expect(first, 'два вызова — идентичные результаты').toEqual(second)
    expect(first.every((rep) => collapsed.has(rep) || allIds.includes(rep)), 'представитель — узел или свёрнутая рамка').toBe(true)
    expect(visibleRepresentative('z1[0]', collapsed, spiralFrame), 'z1[0] вне рамок — сам узел').toBe('z1[0]')
    expect(visibleRepresentative('ŷ', collapsed, spiralFrame), 'ŷ вне рамок — сам узел').toBe('ŷ')
    // урок 1: коллапс единственной рамки n1 — станция «·» представляется блоком
    const l1Frame = frameOfNode(LESSON1_SCENARIO)
    expect(visibleRepresentative('op:matvec', new Set(['n1']), l1Frame), 'урок 1: «·» свёрнутой рамки — блок n1').toBe('n1')
    expect(visibleRepresentative('op:matvec', new Set(), l1Frame), 'урок 1: раскрыто — сама станция').toBe('op:matvec')
  })
})
