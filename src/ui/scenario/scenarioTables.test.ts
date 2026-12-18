import { afterEach, describe, expect, it } from 'vitest'
import { DEFAULT_LESSON } from '../../run/url'
import { LESSON1_SCENARIO, LESSON2_SCENARIO, SPIRAL_SCENARIO, activateScenario, type ScenarioModel } from '../../run/scenario'
import { buildScenarioTables } from './tables'
import { geometryOf } from '../chain/geometry'

/**
 * Таблицы урока (04-08, WINDOWS #7): производные сценария — граф (узлы/
 * рёбра/группы шагов/звенья), рамки, звенья и символы цепочки, геометрия
 * подсветки, lookup render-узлов — собираются ЧИСТОЙ функцией из ЯВНОГО
 * спека. До плана это были модульные константы по уроку открытия, поэтому
 * смена урока без перезагрузки (D-59) оставляла таблицы старого урока.
 *
 * Ожидаемые числа — снимок HEAD 283dbfc, снятый ДО рефакторинга с модульных
 * констант и строителей с явным спеком (модульные константы страницы — это
 * ровно строка урока 1). Геометрия (рамки, канва, размеры групп звена)
 * пинится точно: внутри урока картина обязана остаться бит-идентичной.
 */

/** Рамка снимка: [id, заголовок, x, y, w, h, cx, cy] — координаты канвы. */
type FramePin = readonly [string, string, number, number, number, number, number, number]

interface TableSnapshot {
  readonly nodes: number
  readonly edges: number
  readonly steps: number
  readonly segments: readonly string[]
  readonly symbols: number
  readonly frames: number
  /** Число узлов-членов рамок (size nodeFrame). */
  readonly frameMembers: number
  readonly view: { readonly w: number; readonly h: number }
  readonly framePins: readonly FramePin[]
  /** Узлы + рёбра геометрии каждого звена (geometryOf). */
  readonly linkSizes: Readonly<Record<string, number>>
}

const LINEAR_SEGMENTS: readonly string[] = ['x', 'z', 'yhat', 'L', 'W']

interface LessonCase {
  readonly label: string
  readonly spec: ScenarioModel
  readonly snap: TableSnapshot
}

const LESSONS: readonly LessonCase[] = [
  {
    label: 'урок 1',
    spec: LESSON1_SCENARIO,
    snap: {
      nodes: 8,
      edges: 7,
      steps: 8,
      segments: LINEAR_SEGMENTS,
      symbols: 8,
      frames: 1,
      frameMembers: 4,
      view: { w: 550, h: 440 },
      framePins: [['n1', 'Нейрон 1', 76, 132, 225, 296, 188.5, 280]],
      linkSizes: { x: 1, z: 9, yhat: 3, L: 1, W: 2 },
    } satisfies TableSnapshot,
  },
  {
    label: 'урок 2',
    spec: LESSON2_SCENARIO,
    snap: {
      nodes: 10,
      edges: 9,
      steps: 8,
      segments: LINEAR_SEGMENTS,
      symbols: 8,
      frames: 1,
      frameMembers: 5,
      view: { w: 550, h: 440 },
      framePins: [['n1', 'Нейрон 1', 76, 132, 225, 296, 188.5, 280]],
      linkSizes: { x: 2, z: 11, yhat: 3, L: 1, W: 3 },
    } satisfies TableSnapshot,
  },
  {
    label: 'спираль',
    spec: SPIRAL_SCENARIO,
    snap: {
      nodes: 62,
      // 71 = 65 + 6 плотных рёбер a1→matvec2 (ревью PR #3, fix #4)
      edges: 71,
      steps: 18,
      segments: ['x', 'z1', 'a1', 'z2', 'a2', 'z3', 'yhat', 'L', 'W'],
      symbols: 15,
      frames: 7,
      frameMembers: 39,
      view: { w: 1486, h: 664 },
      framePins: [
        ['n1', 'Нейрон 1', 76, 20, 225, 128, 188.5, 84],
        ['n2', 'Нейрон 2', 76, 244, 225, 128, 188.5, 308],
        ['n3', 'Нейрон 3', 76, 468, 225, 128, 188.5, 532],
        ['n4', 'Нейрон 4', 544, 20, 225, 184, 656.5, 112],
        ['n5', 'Нейрон 5', 544, 244, 225, 184, 656.5, 336],
        ['n6', 'Нейрон 6', 544, 468, 225, 184, 656.5, 560],
        ['n7', 'Нейрон 7', 1012, 188, 225, 296, 1124.5, 336],
      ],
      linkSizes: { x: 2, z1: 33, a1: 9, z2: 39, a2: 9, z3: 13, yhat: 3, L: 1, W: 25 },
    } satisfies TableSnapshot,
  },
]

/** Рамка таблиц в форме снимка (порядок полей — FramePin). */
function framePinsOf(tables: ReturnType<typeof buildScenarioTables>): FramePin[] {
  return tables.frames.map((f) => [f.id, f.title, f.x, f.y, f.w, f.h, f.cx, f.cy])
}

/** Карта «символ → звено» прямо из данных спека (независимый эталон). */
function symbolMapOf(spec: ScenarioModel): Record<string, string> {
  return Object.fromEntries(spec.render.segments.flatMap((s) => s.symbols.map((sym) => [sym, s.id])))
}

describe.each(LESSONS)('таблицы $label: согласованы со спеком и снимком HEAD', ({ spec, snap }) => {
  it('инвентарь графа: узлы/рёбра/группы шагов/звенья — снимок; групп шагов = ops.length', () => {
    const t = buildScenarioTables(spec)
    expect(t.spec).toBe(spec)
    expect(t.inventory.nodes).toHaveLength(snap.nodes)
    expect(t.inventory.edges).toHaveLength(snap.edges)
    expect(t.inventory.stepGroups).toHaveLength(spec.ops.length)
    expect(t.inventory.stepGroups).toHaveLength(snap.steps)
    expect(Object.keys(t.inventory.segmentGroups)).toEqual(snap.segments)
  })

  it('таблицы этого урока: id узлов/рёбер — из spec.render, звенья и символы — из сегментов спека', () => {
    const t = buildScenarioTables(spec)
    expect(t.inventory.nodes.map((n) => n.id)).toEqual(spec.render.nodes.map((n) => n.id))
    expect(t.inventory.edges.map((e) => e.id)).toEqual(spec.render.edges.map((e) => `${e.from}->${e.to}`))
    expect(t.chain.segments.map((s) => s.id)).toEqual(snap.segments)
    expect(t.chain.symbolToSegment).toEqual(symbolMapOf(spec))
    expect(Object.keys(t.chain.symbolToSegment)).toHaveLength(snap.symbols)
    expect(t.renderNodeById.size).toBe(snap.nodes)
    for (const node of spec.render.nodes) expect(t.renderNodeById.get(node.id), `render-узел ${node.id}`).toBe(node)
  })

  it('рамки-нейроны и канва: геометрия — снимок HEAD (бит-идентичность внутри урока)', () => {
    const t = buildScenarioTables(spec)
    expect(t.inventory.view).toEqual(snap.view)
    expect(t.frames).toHaveLength(snap.frames)
    expect(framePinsOf(t)).toEqual(snap.framePins)
    expect(t.nodeFrame.size).toBe(snap.frameMembers)
    expect(t.nodeFrame).toEqual(new Map(spec.render.frames.flatMap((f) => f.nodes.map((id) => [id, f.id] as const))))
  })

  it('геометрия звеньев отвечает таблицами своего урока: группа звена = группа инвентаря, размеры — снимок', () => {
    const t = buildScenarioTables(spec)
    expect(t.chain.segments.map((s) => s.id), 'звенья цепочки — снимок').toEqual(snap.segments)
    for (const seg of t.chain.segments) {
      const whole = geometryOf(seg.id, undefined, t.chainGeometry)
      expect([...whole.nodes], `звено ${seg.id}: узлы группы`).toEqual([...t.inventory.segmentGroups[seg.id]!.nodes])
      expect(whole.nodes.size + whole.edges.size, `звено ${seg.id}: узлы + рёбра`).toBe(snap.linkSizes[seg.id])
      for (const sym of seg.symbols) {
        const part = geometryOf(seg.id, sym, t.chainGeometry)
        expect(part.nodes.size, `символ ${seg.id}/${sym}: геометрия непуста`).toBeGreaterThan(0)
        for (const n of part.nodes) expect(whole.nodes.has(n), `символ ${seg.id}/${sym}: узел ${n} ∈ звену`).toBe(true)
      }
    }
  })
})

/** Содержимое таблиц без поля spec — «различны» значит различны производные,
 *  а не приложенная ссылка на спек. */
function contentOf(tables: ReturnType<typeof buildScenarioTables>) {
  return {
    inventory: tables.inventory,
    frames: tables.frames,
    nodeFrame: tables.nodeFrame,
    chain: tables.chain,
    chainGeometry: tables.chainGeometry,
    renderNodeById: tables.renderNodeById,
  }
}

describe('чистая сборка таблиц: без состояния модуля и без чтения реестра', () => {
  afterEach(() => {
    activateScenario(DEFAULT_LESSON)
  })

  it('повторная сборка того же спека структурно равна; таблицы разных уроков различны', () => {
    expect(contentOf(buildScenarioTables(LESSON1_SCENARIO))).toEqual(contentOf(buildScenarioTables(LESSON1_SCENARIO)))
    expect(contentOf(buildScenarioTables(SPIRAL_SCENARIO))).not.toEqual(contentOf(buildScenarioTables(LESSON1_SCENARIO)))
    expect(contentOf(buildScenarioTables(LESSON2_SCENARIO))).not.toEqual(contentOf(buildScenarioTables(LESSON1_SCENARIO)))
    expect(contentOf(buildScenarioTables(LESSON2_SCENARIO))).not.toEqual(contentOf(buildScenarioTables(SPIRAL_SCENARIO)))
  })

  it('сборка не зависит от активного в реестре урока; чередование сборок ничего не протекает', () => {
    const before = buildScenarioTables(LESSON1_SCENARIO)
    activateScenario(SPIRAL_SCENARIO.id)
    const during = buildScenarioTables(LESSON1_SCENARIO)
    expect(during).toEqual(before)
    expect(during.inventory.nodes, 'таблицы урока 1 при активной спирали — урока 1').toHaveLength(8)
    expect(buildScenarioTables(SPIRAL_SCENARIO).inventory.nodes, 'таблицы спирали — спирали').toHaveLength(62)
    expect(buildScenarioTables(LESSON1_SCENARIO), 'после сборки другого урока').toEqual(before)
    activateScenario(LESSON2_SCENARIO.id)
    expect(buildScenarioTables(SPIRAL_SCENARIO)).toEqual(buildScenarioTables(SPIRAL_SCENARIO))
  })
})
