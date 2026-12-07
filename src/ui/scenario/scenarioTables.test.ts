import { afterEach, describe, expect, it } from 'vitest'
import { DEFAULT_LESSON } from '../../run/url'
import { LESSON1_SCENARIO, LESSON2_SCENARIO, SPIRAL_SCENARIO, activateScenario, type ScenarioModel } from '../../run/scenario'
import { buildScenarioTables } from './tables'

/**
 * Таблицы урока (04-08, WINDOWS #7; teardown 4.1-02, D-64 п.1): производные
 * сценария — граф (узлы/рёбра/группы шагов), рамки-нейроны, принадлежность
 * узлов рамкам и lookup render-узлов — собираются ЧИСТОЙ функцией из ЯВНОГО
 * спека. Звеньевого слоя в таблицах нет (формула-хребет удалён целиком —
 * супрессия D-26): ключи таблиц = spec/inventory/frames/nodeFrame/
 * renderNodeById, buildScenarioTables не обращается к chain-модулям
 * (гейт = компиляция теста без их импортов + гейт состава ключей).
 *
 * Ожидаемые числа — снимок HEAD 283dbfc (до рефакторинга с модульных
 * констант), перепинский 4.1-03 (D-64 п.5: узлы y/«∂» на графах —
 * уроки 1/2: 9/11 узлов, w 628; спираль: 64 узла, 67 рёбер, w 1564),
 * перепинский 4.1-10 (UAT 2026-12-03 №7/№10 — рамка «Лосс» на графах:
 * уроки 1/2 — 11/13 узлов, «∂» сдвинута (col 9, row 7), w 784, h 496;
 * спираль — 70 узлов, 74 ребра, «∂» col 25, w 2032; восьмая рамка loss):
 * геометрия пинится точно — внутри урока картина обязана остаться
 * бит-идентичной. Звеньевые поля снимка удалены вместе со звеньями.
 */

/** Рамка снимка: [id, заголовок, x, y, w, h, cx, cy] — координаты канвы. */
type FramePin = readonly [string, string, number, number, number, number, number, number]

interface TableSnapshot {
  readonly nodes: number
  readonly edges: number
  readonly steps: number
  readonly frames: number
  /** Число узлов-членов рамок (size nodeFrame). */
  readonly frameMembers: number
  readonly view: { readonly w: number; readonly h: number }
  readonly framePins: readonly FramePin[]
}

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
      nodes: 11,
      edges: 11,
      steps: 7,
      frames: 2,
      frameMembers: 6,
      view: { w: 784, h: 496 },
      framePins: [
        ['n1', 'Нейрон 1', 76, 132, 225, 296, 188.5, 280],
        ['loss', 'Лосс', 547, 303, 144, 66, 619, 336],
      ],
    } satisfies TableSnapshot,
  },
  {
    label: 'урок 2',
    spec: LESSON2_SCENARIO,
    snap: {
      nodes: 13,
      edges: 13,
      steps: 7,
      frames: 2,
      frameMembers: 7,
      view: { w: 784, h: 496 },
      framePins: [
        ['n1', 'Нейрон 1', 76, 132, 225, 296, 188.5, 280],
        ['loss', 'Лосс', 547, 303, 144, 66, 619, 336],
      ],
    } satisfies TableSnapshot,
  },
  {
    label: 'спираль',
    spec: SPIRAL_SCENARIO,
    snap: {
      nodes: 70,
      edges: 74,
      steps: 21,
      frames: 8,
      frameMembers: 45,
      view: { w: 2032, h: 664 },
      framePins: [
        ['n1', 'Нейрон 1', 76, 20, 225, 128, 188.5, 84],
        ['n2', 'Нейрон 2', 76, 244, 225, 128, 188.5, 308],
        ['n3', 'Нейрон 3', 76, 468, 225, 128, 188.5, 532],
        ['n4', 'Нейрон 4', 544, 20, 225, 184, 656.5, 112],
        ['n5', 'Нейрон 5', 544, 244, 225, 184, 656.5, 336],
        ['n6', 'Нейрон 6', 544, 468, 225, 184, 656.5, 560],
        ['n7', 'Нейрон 7', 1012, 188, 225, 296, 1124.5, 336],
        ['loss', 'Лосс', 1483, 303, 456, 66, 1711, 336],
      ],
    } satisfies TableSnapshot,
  },
]

/** Рамка таблиц в форме снимка (порядок полей — FramePin). */
function framePinsOf(tables: ReturnType<typeof buildScenarioTables>): FramePin[] {
  return tables.frames.map((f) => [f.id, f.title, f.x, f.y, f.w, f.h, f.cx, f.cy])
}

describe.each(LESSONS)('таблицы $label: согласованы со спеком и снимком HEAD', ({ spec, snap }) => {
  it('инвентарь графа: узлы/рёбра/группы шагов — снимок; групп шагов = ops.length', () => {
    const t = buildScenarioTables(spec)
    expect(t.spec).toBe(spec)
    expect(t.inventory.nodes).toHaveLength(snap.nodes)
    expect(t.inventory.edges).toHaveLength(snap.edges)
    expect(t.inventory.stepGroups).toHaveLength(spec.ops.length)
    expect(t.inventory.stepGroups).toHaveLength(snap.steps)
  })

  it('таблицы этого урока: id узлов/рёбер — из spec.render, lookup render-узлов полный', () => {
    const t = buildScenarioTables(spec)
    expect(t.inventory.nodes.map((n) => n.id)).toEqual(spec.render.nodes.map((n) => n.id))
    expect(t.inventory.edges.map((e) => e.id)).toEqual(spec.render.edges.map((e) => `${e.from}->${e.to}`))
    expect(t.renderNodeById.size).toBe(snap.nodes)
    for (const node of spec.render.nodes) expect(t.renderNodeById.get(node.id), `render-узел ${node.id}`).toBe(node)
  })

  it('таблицы без звеньевого слоя (D-64 п.1): ключи = spec/inventory/frames/nodeFrame/renderNodeById', () => {
    const t = buildScenarioTables(spec)
    expect(Object.keys(t).sort()).toEqual(['frames', 'inventory', 'nodeFrame', 'renderNodeById', 'spec'])
  })

  it('рамки-нейроны и канва: геометрия — снимок HEAD (бит-идентичность внутри урока)', () => {
    const t = buildScenarioTables(spec)
    expect(t.inventory.view).toEqual(snap.view)
    expect(t.frames).toHaveLength(snap.frames)
    expect(framePinsOf(t)).toEqual(snap.framePins)
    expect(t.nodeFrame.size).toBe(snap.frameMembers)
    expect(t.nodeFrame).toEqual(new Map(spec.render.frames.flatMap((f) => f.nodes.map((id) => [id, f.id] as const))))
  })
})

/** Содержимое таблиц без поля spec — «различны» значит различны производные,
 *  а не приложенная ссылка на спек. */
function contentOf(tables: ReturnType<typeof buildScenarioTables>) {
  return {
    inventory: tables.inventory,
    frames: tables.frames,
    nodeFrame: tables.nodeFrame,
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
    expect(during.inventory.nodes, 'таблицы урока 1 при активной спирали — урока 1').toHaveLength(11)
    expect(buildScenarioTables(SPIRAL_SCENARIO).inventory.nodes, 'таблицы спирали — спирали').toHaveLength(70)
    expect(buildScenarioTables(LESSON1_SCENARIO), 'после сборки другого урока').toEqual(before)
    activateScenario(LESSON2_SCENARIO.id)
    expect(buildScenarioTables(SPIRAL_SCENARIO)).toEqual(buildScenarioTables(SPIRAL_SCENARIO))
  })
})
