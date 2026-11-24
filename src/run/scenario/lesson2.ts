/**
 * Урок 2 «Плоскость: z = 10·x₁ + x₂» (D-51/D-53, фаза 4): линейная регрессия
 * 2-1 — matvec + add + identity (без активации) и MSE. Данные одного
 * субъекта по образцу neuron.ts (2 входа, подписи x₁/x₂): 8 оп walkthrough
 * (walk 3K+2+2K+1 при K = 1), граф 10 узлов, звенья x → z → ŷ → L → W.
 *
 * Константы утверждены план-ревью 2026-11-20 + checkpoint 04-01 Task 1
 * (approve-research-defaults 2026-11-23): датасет 9 примеров — вся сетка
 * {−1, 0, 1}² (симметричная обусловленность, Pitfall 2), z = 10·x₁+x₂;
 * стартовые веса w1 = [[2.0, 1.0]], b1 = [0.0] — первый сэмпл (−1,−1):
 * ŷ = −3, y = −11, L = 64, ∂L/∂w₁ = ∂L/∂w₂ = −16, ∂L/∂b = 16 (симметричные
 * читаемые числа); сэмпл (0, 0) внутри эпохи — учебный момент «нулевой
 * вход → веса не двигаются» (∂L/∂w = 0); lr = 0.03 (MSE < 0.01 к 12-й
 * эпохе, веса → точно (10, 1, 0)).
 */

import { bB, dot, flow, inB, ten, wB } from './bindings'
import type { RenderEdge, RenderFrame, RenderNode, RenderSegment, RenderSeries, ScenarioModel, ScenarioOpMeta } from './types'

/** Метаданные 8 операций walkthrough урока 2 (формулы/нарративы RU). */
const LESSON2_OPS: readonly ScenarioOpMeta[] = [
  {
    op: 'matvec',
    layer: 1,
    phase: 'forward',
    formula: 'z = W·x',
    narrative: 'Единственный нейрон умножает свои веса W на входы x₁, x₂ и складывает — взвешенная сумма плоскости.',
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
    narrative: 'Урок плоскости обходится без активации: прогноз ŷ равен взвешенной сумме z — линейная модель двух входов.',
  },
  {
    op: 'mse',
    layer: 1,
    phase: 'loss',
    formula: 'L = (ŷ − y)²',
    narrative: 'Квадрат ошибки (MSE, n = 1): расстояние по вертикали между прогнозом ŷ и плоскостью y = 10·x₁ + x₂. Именно это число будем уменьшать.',
  },
  {
    op: 'mse-grad',
    layer: 1,
    phase: 'backward',
    formula: '∂L/∂ŷ = 2(ŷ − y)',
    narrative: 'Старт backward-pass: насколько нужно сдвинуть ŷ, чтобы L уменьшился. На старте первый пример (−1, −1) промахивается на 8 единиц — промах в квадрате даёт L = 64.',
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
    narrative: 'Градиенты нейрона: градиент веса = восходящий градиент × вход этой связи. На примере (0, 0) оба входа нулевые — веса не двигаются, сдвигается только биас. ∂L/∂x дальше не распространяется: x — вход, старт цепного правила.',
  },
  {
    op: 'sgd',
    layer: 0,
    phase: 'update',
    formula: 'W = W − η·∂L/∂W',
    narrative: 'SGD: каждый вес шагает против своего градиента (η = 0.03). Показан один вес явно, остальные обновляются той же формулой.',
  },
]

const L2_SYM = { z: 'z', h: 'ŷ', w: 'W', b: 'b' } as const

/**
 * Узлы графа урока 2 (10; лосс вне графа — D-32): два входа x₁/x₂, веса
 * W/b, операции «·»/«+»/«=» (identity — глиф равенства: прогноз совпадает
 * с z). Раскладка — как у neuron.ts (те же 2 входа).
 */
const LESSON2_NODES: readonly RenderNode[] = [
  { id: 'x[0]', kind: 'value', role: 'const', label: 'x1', col: 0, row: 3, value: inB(0), grad: inB(0), click: { drill: 'x[0]' } },
  { id: 'x[1]', kind: 'value', role: 'const', label: 'x2', col: 0, row: 5, value: inB(1), grad: inB(1), click: { drill: 'x[1]' } },
  { id: 'W[0]', kind: 'value', role: 'param', label: 'W[0,0]', col: 1, row: 2, value: wB(0, 0), grad: wB(0, 0), click: { drill: 'W[0]' } },
  { id: 'W[1]', kind: 'value', role: 'param', label: 'W[0,1]', col: 1, row: 6, value: wB(0, 1), grad: wB(0, 1), click: { drill: 'W[1]' } },
  { id: 'op:matvec', kind: 'op', role: 'op', label: '·', col: 2, row: 4, value: dot(0, 0, 0), grad: ten('zPost', 0, 0), click: { segment: 'z', symbol: 'W' } },
  { id: 'b[0]', kind: 'value', role: 'param', label: 'b[0]', col: 2, row: 6, value: bB(0, 0), grad: bB(0, 0), click: { drill: 'b[0]' } },
  { id: 'op:add', kind: 'op', role: 'op', label: '+', col: 3, row: 4, value: ten('zPost', 0, 0, 1), grad: ten('zPost', 0, 0), click: { segment: 'z', symbol: 'b' } },
  { id: 'z', kind: 'value', role: 'computed', label: 'z', col: 4, row: 4, value: ten('zPost', 0, 0, 1), grad: ten('zPost', 0, 0) },
  { id: 'op:identity', kind: 'op', role: 'op', label: '=', col: 5, row: 4, value: ten('h', 0, 0, 2), grad: ten('h', 0, 0), click: { segment: 'yhat', symbol: 'ŷ' } },
  { id: 'ŷ', kind: 'value', role: 'computed', label: 'ŷ', col: 6, row: 4, value: ten('h', 0, 0, 2), grad: ten('h', 0, 0), click: { drill: 'ŷ' } },
]

const LESSON2_EDGES: readonly RenderEdge[] = [
  flow('x[0]', 'op:matvec'),
  flow('x[1]', 'op:matvec'),
  flow('W[0]', 'op:matvec'),
  flow('W[1]', 'op:matvec'),
  flow('op:matvec', 'op:add'),
  flow('b[0]', 'op:add'),
  flow('op:add', 'z'),
  flow('z', 'op:identity'),
  flow('op:identity', 'ŷ'),
]

const LESSON2_STEP_GROUPS: readonly (readonly string[])[] = [
  ['op:matvec'],
  ['op:add', 'z'],
  ['op:identity', 'ŷ'],
  ['ŷ'],
  ['ŷ'],
  ['op:identity', 'z', 'ŷ'],
  ['op:matvec', 'z'],
  ['W[0]', 'W[1]', 'b[0]'],
]

const LESSON2_SEGMENTS: readonly RenderSegment[] = [
  {
    id: 'x',
    title: 'x — вход примера',
    formula: 'x = (x1, x2)',
    symbols: ['x'],
    numberSyms: ['x'],
    nodes: ['x[0]', 'x[1]'],
    symbolNodes: { x: ['x[0]', 'x[1]'] },
  },
  {
    id: 'z',
    title: 'z — взвешенная сумма нейрона',
    formula: `${LESSON2_OPS[0]!.formula} + b`,
    symbols: ['W', 'b'],
    numberSyms: ['W', 'b', 'z'],
    nodes: ['W[0]', 'W[1]', 'b[0]', 'op:matvec', 'op:add', 'z'],
    symbolNodes: { W: ['W[0]', 'W[1]'], b: ['b[0]'] },
  },
  {
    id: 'yhat',
    title: 'ŷ — прогноз (без активации)',
    formula: LESSON2_OPS[2]!.formula,
    symbols: ['ŷ'],
    numberSyms: ['z', 'ŷ'],
    nodes: ['op:identity', 'ŷ'],
    symbolNodes: { ŷ: ['op:identity', 'ŷ'] },
  },
  {
    id: 'L',
    title: 'L — лосс (MSE)',
    formula: LESSON2_OPS[3]!.formula,
    symbols: ['y', 'L'],
    numberSyms: ['ŷ', 'y', 'L'],
    nodes: ['ŷ'],
    symbolNodes: {},
  },
  {
    id: 'W',
    title: 'W — обновление весов (SGD)',
    formula: LESSON2_OPS[7]!.formula.replace('=', '←'),
    symbols: ['η', '∂L/∂W'],
    numberSyms: ['η', '∂L/∂W', 'W[0,0]'],
    nodes: ['W[0]', 'W[1]', 'b[0]'],
    symbolNodes: { η: ['W[0]', 'W[1]', 'b[0]'], '∂L/∂W': ['W[0]', 'W[1]', 'b[0]'] },
  },
]

/**
 * Рамка-нейрон урока 2 (2.1-03, семантика ревью UAT 2026-11-17): охватывает
 * параметры (W, b) и операции взвешенной суммы («·», «+»); z, «=», ŷ —
 * последующие вычисления — вне рамки. Коллапс-блок несёт живое z.
 */
const LESSON2_FRAMES: readonly RenderFrame[] = [
  {
    id: 'n1',
    title: 'Нейрон 1',
    nodes: ['W[0]', 'W[1]', 'b[0]', 'op:matvec', 'op:add'],
    output: ten('zPost', 0, 0, 1),
    drill: 'z',
  },
]

const LESSON2_SERIES: RenderSeries = {
  node: {
    x: { labels: ['x₁', 'x₂'], pick: { kind: 'record', field: 'x' } },
    y: { labels: ['y'], pick: { kind: 'scalar', field: 'y' } },
    z: { labels: ['z[0]'], pick: { kind: 'nodes', node: 'z' } },
    ŷ: { labels: ['ŷ'], pick: { kind: 'scalar', field: 'yhat' } },
    L: { labels: ['L'], pick: { kind: 'scalar', field: 'loss' } },
  },
  weight: {
    W: { labels: ['W[0,0]', 'W[0,1]', 'b[0]'], from: 0, to: 3 },
  },
  defaultSymbol: { x: 'x', z: 'W', yhat: 'ŷ', L: 'L', W: '∂L/∂W' },
}

/**
 * Урок 2 (D-51/D-53, константы апрува 04-01 Task 1): плоскость
 * z = 10·x₁ + x₂, сеть 2-1 без активации, MSE. Первый шаг читается
 * однозначно: сэмпл 1 (−1, −1): z = −3, ŷ = −3, y = −11, L = 64,
 * ∂L/∂w₁ = ∂L/∂w₂ = −16, ∂L/∂b = 16 — сходимость к честному решению
 * (10, 1, 0) за ~12 эпох (lr = 0.03).
 */
export const LESSON2_SCENARIO: ScenarioModel = {
  id: 'lesson-2-plane',
  title: 'Урок 2 · Плоскость: z = 10·x₁ + x₂',
  datasetLabel: '9 точек сетки 3×3',
  shapeLabel: '2-2-1',
  datasetMeta: { formula: 'z = 10·x₁ + x₂', note: 'сетка {−1, 0, 1}² · 9 примеров', target: 'z' },
  net: [{ inputs: 2, units: 1, activation: 'identity' }],
  loss: { kind: 'mse' },
  lr: 0.03,
  samples: [
    [-1, -1],
    [0, 0],
    [1, 1],
    [-1, 1],
    [1, -1],
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ].map(([x1, x2]) => ({ x: [x1!, x2!], y: 10 * x1! + x2! })),
  startWeights: {
    w1: [[2.0, 1.0]],
    b1: [0.0],
  },
  ops: LESSON2_OPS,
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
    layerSymbols: [L2_SYM],
    nodes: LESSON2_NODES,
    edges: LESSON2_EDGES,
    stepGroups: LESSON2_STEP_GROUPS,
    segments: LESSON2_SEGMENTS,
    frames: LESSON2_FRAMES,
    series: LESSON2_SERIES,
  },
}
