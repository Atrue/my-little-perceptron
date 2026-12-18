/**
 * Урок 1 «Прямая: y = 2x + 10» (D-51/D-53, фаза 4): линейная регрессия
 * 1-1-1 — matvec + add + identity (без активации) и MSE. Данные одного
 * субъекта по образцу neuron.ts: 8 оп walkthrough (walk 3K+2+2K+1 при
 * K = 1), граф 8 узлов, звенья x → z → ŷ → L → W.
 *
 * Константы утверждены план-ревью 2026-11-20 (Task 1): датасет 10 примеров
 * x ∈ {−4…5}, y = 2x+10 без шума; стартовые веса w1 = [[1.0]], b1 = [5.0]
 * (первый шаг: z = −4, ŷ = 1, L = 1, ∂L/∂w = +8, ∂L/∂b = −2 — однозначные
 * читаемые числа); lr = 0.02 (MSE < 0.01 к 11-й эпохе, веса → (2.0003,
 * 9.9987)); предикат ✓ MSE-уроков |ŷ−y| ≤ 0.5 (пункт «ж»).
 */

import { bB, dot, flow, inB, ten, wB } from './bindings'
import type { RenderEdge, RenderFrame, RenderNode, RenderSegment, RenderSeries, ScenarioModel, ScenarioOpMeta } from './types'

/** Метаданные 8 операций walkthrough урока 1 (формулы/нарративы RU). */
const LESSON1_OPS: readonly ScenarioOpMeta[] = [
  {
    op: 'matvec',
    layer: 1,
    phase: 'forward',
    formula: 'z = W·x',
    narrative: 'Единственный нейрон умножает свой вес W на вход x — первый шаг forward-pass линейного урока.',
  },
  {
    op: 'add',
    layer: 1,
    phase: 'forward',
    formula: 'z = W·x + b',
    narrative: 'Нейрон добавляет свой биас b — сдвиг, который не зависит от входа.',
  },
  {
    op: 'identity',
    layer: 1,
    phase: 'forward',
    formula: 'ŷ = z',
    narrative: 'Урок прямой обходится без активации: прогноз ŷ равен взвешенной сумме z — это и есть линейная модель.',
  },
  {
    op: 'mse',
    layer: 1,
    phase: 'loss',
    formula: 'L = (ŷ − y)²',
    narrative: 'Квадрат ошибки (MSE, n = 1): расстояние между прогнозом ŷ и правильным ответом y. Именно это число будем уменьшать.',
  },
  {
    op: 'mse-grad',
    layer: 1,
    phase: 'backward',
    formula: '∂L/∂ŷ = 2(ŷ − y)',
    narrative: 'Старт backward-pass: насколько нужно сдвинуть ŷ, чтобы L уменьшился. Это производная квадрата ошибки по прогнозу.',
  },
  {
    op: 'identity-grad',
    layer: 1,
    phase: 'backward',
    formula: '∂L/∂z = ∂L/∂ŷ · 1',
    narrative: 'Проходная активация не меняет градиент: локальная производная тождества равна 1, градиент течёт дальше без изменений.',
  },
  {
    op: 'affine-grad',
    layer: 1,
    phase: 'backward',
    formula: '∂L/∂W = ∂L/∂z · x,  ∂L/∂b = ∂L/∂z,  ∂L/∂x = W·∂L/∂z',
    narrative: 'Градиенты нейрона: градиент веса = восходящий градиент × вход этой связи. ∂L/∂x дальше не распространяется: x — вход, старт цепного правила.',
  },
  {
    op: 'sgd',
    layer: 0,
    phase: 'update',
    formula: 'W = W − η·∂L/∂W',
    narrative: 'SGD: каждый вес шагает против своего градиента (η = 0.02). Показан один вес явно, остальные обновляются той же формулой.',
  },
]

const L1_SYM = { z: 'z', h: 'ŷ', w: 'W', b: 'b' } as const

/**
 * Узлы графа урока 1 (8; лосс вне графа — D-32): один вход x, веса W/b,
 * операции «·»/«+»/«=» (identity — глиф равенства: прогноз совпадает с z).
 */
const LESSON1_NODES: readonly RenderNode[] = [
  { id: 'x[0]', kind: 'value', role: 'const', label: 'x', col: 0, row: 3, value: inB(0), grad: inB(0), click: { drill: 'x[0]' } },
  { id: 'W[0]', kind: 'value', role: 'param', label: 'W[0,0]', col: 1, row: 2, value: wB(0, 0), grad: wB(0, 0), click: { drill: 'W[0]' } },
  { id: 'op:matvec', kind: 'op', role: 'op', label: '·', col: 2, row: 4, value: dot(0, 0, 0), grad: ten('zPost', 0, 0), click: { segment: 'z', symbol: 'W' } },
  { id: 'b[0]', kind: 'value', role: 'param', label: 'b[0]', col: 2, row: 6, value: bB(0, 0), grad: bB(0, 0), click: { drill: 'b[0]' } },
  { id: 'op:add', kind: 'op', role: 'op', label: '+', col: 3, row: 4, value: ten('zPost', 0, 0, 1), grad: ten('zPost', 0, 0), click: { segment: 'z', symbol: 'b' } },
  { id: 'z', kind: 'value', role: 'computed', label: 'z', col: 4, row: 4, value: ten('zPost', 0, 0, 1), grad: ten('zPost', 0, 0) },
  { id: 'op:identity', kind: 'op', role: 'op', label: '=', col: 5, row: 4, value: ten('h', 0, 0, 2), grad: ten('h', 0, 0), click: { segment: 'yhat', symbol: 'ŷ' } },
  { id: 'ŷ', kind: 'value', role: 'computed', label: 'ŷ', col: 6, row: 4, value: ten('h', 0, 0, 2), grad: ten('h', 0, 0), click: { drill: 'ŷ' } },
]

const LESSON1_EDGES: readonly RenderEdge[] = [
  flow('x[0]', 'op:matvec'),
  flow('W[0]', 'op:matvec'),
  flow('op:matvec', 'op:add'),
  flow('b[0]', 'op:add'),
  flow('op:add', 'z'),
  flow('z', 'op:identity'),
  flow('op:identity', 'ŷ'),
]

const LESSON1_STEP_GROUPS: readonly (readonly string[])[] = [
  ['op:matvec'],
  ['op:add', 'z'],
  ['op:identity', 'ŷ'],
  ['ŷ'],
  ['ŷ'],
  ['op:identity', 'z', 'ŷ'],
  ['op:matvec', 'z'],
  ['W[0]', 'b[0]'],
]

const LESSON1_SEGMENTS: readonly RenderSegment[] = [
  {
    id: 'x',
    title: 'x — вход примера',
    formula: 'x = (x)',
    symbols: ['x'],
    numberSyms: ['x'],
    nodes: ['x[0]'],
    symbolNodes: { x: ['x[0]'] },
  },
  {
    id: 'z',
    title: 'z — взвешенная сумма нейрона',
    formula: LESSON1_OPS[1]!.formula,
    symbols: ['W', 'b'],
    numberSyms: ['W', 'b', 'z'],
    nodes: ['W[0]', 'b[0]', 'op:matvec', 'op:add', 'z'],
    symbolNodes: { W: ['W[0]'], b: ['b[0]'] },
  },
  {
    id: 'yhat',
    title: 'ŷ — прогноз (без активации)',
    formula: LESSON1_OPS[2]!.formula,
    symbols: ['ŷ'],
    numberSyms: ['z', 'ŷ'],
    nodes: ['op:identity', 'ŷ'],
    symbolNodes: { ŷ: ['op:identity', 'ŷ'] },
  },
  {
    id: 'L',
    title: 'L — лосс (MSE)',
    formula: LESSON1_OPS[3]!.formula,
    symbols: ['y', 'L'],
    numberSyms: ['ŷ', 'y', 'L'],
    nodes: ['ŷ'],
    symbolNodes: {},
  },
  {
    id: 'W',
    title: 'W — обновление весов (SGD)',
    formula: LESSON1_OPS[7]!.formula.replace('=', '←'),
    symbols: ['η', '∂L/∂W'],
    numberSyms: ['η', '∂L/∂W', 'W[0,0]'],
    nodes: ['W[0]', 'b[0]'],
    symbolNodes: { η: ['W[0]', 'b[0]'], '∂L/∂W': ['W[0]', 'b[0]'] },
  },
]

/**
 * Рамка-нейрон урока 1 (2.1-03, семантика ревью UAT 2026-11-17): охватывает
 * параметры (W, b) и операции взвешенной суммы («·», «+»); z, «=», ŷ —
 * последующие вычисления — вне рамки. Коллапс-блок несёт живое z.
 */
const LESSON1_FRAMES: readonly RenderFrame[] = [
  {
    id: 'n1',
    title: 'Нейрон 1',
    nodes: ['W[0]', 'b[0]', 'op:matvec', 'op:add'],
    output: ten('zPost', 0, 0, 1),
    drill: 'z',
  },
]

const LESSON1_SERIES: RenderSeries = {
  node: {
    x: { labels: ['x'], pick: { kind: 'record', field: 'x' } },
    y: { labels: ['y'], pick: { kind: 'scalar', field: 'y' } },
    z: { labels: ['z[0]'], pick: { kind: 'nodes', node: 'z' } },
    ŷ: { labels: ['ŷ'], pick: { kind: 'scalar', field: 'yhat' } },
    L: { labels: ['L'], pick: { kind: 'scalar', field: 'loss' } },
  },
  weight: {
    W: { labels: ['W[0,0]', 'b[0]'], from: 0, to: 2 },
  },
  defaultSymbol: { x: 'x', z: 'W', yhat: 'ŷ', L: 'L', W: '∂L/∂W' },
}

/**
 * Урок 1 (D-51/D-53, константы план-ревью 2026-11-20): прямая y = 2x + 10,
 * сеть 1-1-1 без активации, MSE. Первый шаг читается однозначно: сэмпл 1
 * (x = −4): z = −4, ŷ = 1, y = 2, L = 1, ∂L/∂ŷ = −2, ∂L/∂w = +8,
 * ∂L/∂b = −2 — сходимость к честному решению (2, 10) за ~11 эпох.
 */
export const LESSON1_SCENARIO: ScenarioModel = {
  id: 'lesson-1-line',
  title: 'Урок 1 · Прямая: y = 2x + 10',
  datasetLabel: '10 точек: y = 2x + 10',
  shapeLabel: '1-1-1',
  datasetMeta: { formula: 'y = 2x + 10', note: '10 точек: x от −4 до 5, ответ по формуле без шума' },
  net: [{ inputs: 1, units: 1, activation: 'identity' }],
  loss: { kind: 'mse' },
  lr: 0.02,
  samples: [-4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map((x) => ({ x: [x], y: 2 * x + 10 })),
  startWeights: {
    w1: [[1.0]],
    b1: [5.0],
  },
  ops: LESSON1_OPS,
  render: {
    formula: [
      {
        phase: 'forward',
        tokens: [
          { kind: 'sym', sym: 'ŷ' },
          { kind: 'text', text: ' = ' },
          { kind: 'sym', sym: 'W' },
          { kind: 'text', text: '·' },
          { kind: 'sym', sym: 'x' },
          { kind: 'text', text: ' + ' },
          { kind: 'sym', sym: 'b' },
        ],
      },
      {
        phase: 'loss',
        tokens: [
          { kind: 'sym', sym: 'L' },
          { kind: 'text', text: ' = (' },
          { kind: 'sym', sym: 'ŷ' },
          { kind: 'text', text: ' − ' },
          { kind: 'sym', sym: 'y' },
          { kind: 'text', text: ')²' },
        ],
      },
      {
        phase: 'update',
        tokens: [
          { kind: 'text', text: 'W ← W − ' },
          { kind: 'sym', sym: 'η' },
          { kind: 'text', text: '·' },
          { kind: 'sym', sym: '∂L/∂W' },
        ],
      },
    ],
    layerSymbols: [L1_SYM],
    nodes: LESSON1_NODES,
    edges: LESSON1_EDGES,
    stepGroups: LESSON1_STEP_GROUPS,
    segments: LESSON1_SEGMENTS,
    frames: LESSON1_FRAMES,
    series: LESSON1_SERIES,
  },
}
