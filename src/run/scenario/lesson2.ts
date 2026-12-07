/**
 * Урок 2 «Плоскость: z = 10·x₁ + x₂» (D-51/D-53, фаза 4; 4.1 — D-64 п.4/5,
 * план 4.1-10 — UAT 2026-12-03 №7/№10, план 4.1-11 — UAT 2026-12-03 №8):
 * линейная регрессия 2-1 — matvec + add (без активации, identity не порождает
 * шагов walk) и MSE. Данные одного субъекта по образцу neuron.ts (2 входа,
 * подписи x₁/x₂): 7 оп walkthrough (walk 4K+3 при identity: 2K forward + loss
 * + loss-grad + K×(add-grad, matvec-grad) + sgd; K = 1 — backward-опа слоя
 * расщеплена, UAT №8), граф 13 узлов (узла «=» нет — ŷ живёт на ребре z→ŷ; y
 * и станция «∂» ∂L/∂ŷ на графе — D-64 п.5; рамка «Лосс» со станциями
 * «−»/«²» и коллапсом в L — план 4.1-10, зеркало урока 1).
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

import { bB, dot, flow, gradB, inB, lossChain, ten, wB } from './bindings'
import type { RenderEdge, RenderFrame, RenderNode, ScenarioModel, ScenarioOpMeta } from './types'

/** Метаданные 7 операций walkthrough урока 2 (формулы/нарративы RU;
 *  identity/identity-grad удалены из walk — D-64 п.4; лосс-шаг — полноценный
 *  шаг ленты «до L», UAT 2026-12-03 №7 — план 4.1-10; backward-опа слоя —
 *  два шага: add-grad (биас) → matvec-grad (вес/вход), UAT 2026-12-03 №8 —
 *  зеркало урока 1). */
const LESSON2_OPS: readonly ScenarioOpMeta[] = [
  {
    op: 'matvec',
    layer: 1,
    phase: 'forward',
    formula: 'z = W·x',
    narrative: 'Единственный нейрон умножает свои веса W на входы x₁, x₂ и складывает — взвешенная сумма плоскости. Символ слоя W в формулах краток: на графе каждый вес подписан полным индексом (W[0,0], W[0,1]).',
  },
  {
    op: 'add',
    layer: 1,
    phase: 'forward',
    formula: 'z = W·x + b',
    narrative: 'Нейрон добавляет свой биас b — сдвиг, который не зависит от входа. Урок плоскости обходится без активации: прогноз ŷ равен взвешенной сумме z.',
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
    op: 'add-grad',
    layer: 1,
    phase: 'backward',
    formula: '∂L/∂b = ∂L/∂z',
    narrative: 'Первый шаг градиентов нейрона: восходящий градиент ∂L/∂z дошёл до суммы z. Биасу он достаётся без изменений: сдвиг b на единицу сдвигает каждую компоненту z на ту же единицу.',
  },
  {
    op: 'matvec-grad',
    layer: 1,
    phase: 'backward',
    formula: '∂L/∂W = ∂L/∂z · x,  ∂L/∂x = W·∂L/∂z',
    narrative: 'Второй шаг градиентов нейрона: градиент веса = восходящий градиент × вход этой связи. На примере (0, 0) оба входа нулевые — веса не двигаются, сдвигается только биас. ∂L/∂x дальше не распространяется: x — вход, старт цепного правила.',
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
 * Узлы графа урока 2 (13; узла «=» нет — D-64 п.4, ŷ читает h = alias zPost):
 * два входа x₁/x₂, веса W/b, операции «·»/«+»; backward-опа лосс-градиента —
 * зеркало урока 1 (узел y, станция «∂»); рамка «Лосс» (UAT 2026-12-03 №7/№10) —
 * станции «−»/«²», «∂» сдвинута правее лосс-рамки. Раскладка — как у neuron.ts
 * (те же 2 входа). Grad-биндинги — гейт волны ∂ (UAT 2026-12-03 №8): ŷ 3,
 * z/«+»/«·»/b 4, W/x 5 (identity-алиас: ∂L/∂z пишется на лосс-градиенте,
 * показ — шагом «+»).
 */
const LESSON2_NODES: readonly RenderNode[] = [
  { id: 'x[0]', kind: 'value', role: 'const', label: 'x1', col: 0, row: 3, value: inB(0), grad: inB(0, 5), click: { drill: 'x[0]' } },
  { id: 'x[1]', kind: 'value', role: 'const', label: 'x2', col: 0, row: 5, value: inB(1), grad: inB(1, 5), click: { drill: 'x[1]' } },
  { id: 'W[0]', kind: 'value', role: 'param', label: 'W[0,0]', col: 1, row: 2, value: wB(0, 0), grad: wB(0, 0, 5), click: { drill: 'W[0]' } },
  { id: 'W[1]', kind: 'value', role: 'param', label: 'W[0,1]', col: 1, row: 6, value: wB(0, 1), grad: wB(0, 1, 5), click: { drill: 'W[1]' } },
  { id: 'op:matvec', kind: 'op', role: 'op', label: '·', col: 2, row: 4, value: dot(0, 0, 0), grad: ten('zPost', 0, 0, 4) },
  { id: 'b[0]', kind: 'value', role: 'param', label: 'b[0]', col: 2, row: 6, value: bB(0, 0), grad: bB(0, 0, 4), click: { drill: 'b[0]' } },
  { id: 'op:add', kind: 'op', role: 'op', label: '+', col: 3, row: 4, value: ten('zPost', 0, 0, 1), grad: ten('zPost', 0, 0, 4) },
  { id: 'z', kind: 'value', role: 'computed', label: 'z', col: 4, row: 4, value: ten('zPost', 0, 0, 1), grad: ten('zPost', 0, 0, 4) },
  { id: 'ŷ', kind: 'value', role: 'computed', label: 'ŷ', col: 6, row: 4, value: ten('h', 0, 0, 1), grad: ten('h', 0, 0, 3), click: { drill: 'ŷ' } },
  { id: 'y', kind: 'value', role: 'const', label: 'y', col: 6, row: 6, value: { kind: 'target' }, click: { drill: 'y' } },
  { id: 'op:loss-sub', kind: 'op', role: 'op', label: '−', col: 7, row: 5, value: lossChain(0, 2) },
  { id: 'op:loss-sq', kind: 'op', role: 'op', label: '²', col: 8, row: 5, value: ten('L', 0, 0, 2) },
  { id: 'op:mse-grad', kind: 'op', role: 'op', label: '∂', col: 9, row: 7, value: gradB('h', 0, 0, 3), click: { drill: '∂L/∂ŷ' } },
]

const LESSON2_EDGES: readonly RenderEdge[] = [
  flow('x[0]', 'op:matvec'),
  flow('x[1]', 'op:matvec'),
  flow('W[0]', 'op:matvec'),
  flow('W[1]', 'op:matvec'),
  flow('op:matvec', 'op:add'),
  flow('b[0]', 'op:add'),
  flow('op:add', 'z'),
  flow('z', 'ŷ'),
  flow('ŷ', 'op:loss-sub'),
  flow('y', 'op:loss-sub'),
  flow('op:loss-sub', 'op:loss-sq'),
  flow('ŷ', 'op:mse-grad'),
  flow('y', 'op:mse-grad'),
]

/**
 * Группы шагов — только оп-станции + параметры update (D-64 п.3): value-узлы
 * (z, ŷ) из групп исключены; лосс-шаг (№3) = станции вычисления лосса
 * (UAT 2026-12-03 №7); backward-опы — одностанционные группы (№8: биас-шаг
 * «+», вес-шаг «·»); фазную семантику подсветки — inventory.stepGroup.
 */
const LESSON2_STEP_GROUPS: readonly (readonly string[])[] = [
  ['op:matvec'],
  ['op:add'],
  ['op:loss-sub', 'op:loss-sq'],
  ['op:mse-grad'],
  ['op:add'],
  ['op:matvec'],
  ['W[0]', 'W[1]', 'b[0]'],
]

/**
 * Рамка-нейрон урока 2 (2.1-03): параметры (W×2, b) и операции «·»/«+» —
 * внутри; z, ŷ — вне. Рамка «Лосс» (UAT 2026-12-03 №10) — зеркало урока 1.
 */
const LESSON2_FRAMES: readonly RenderFrame[] = [
  {
    id: 'n1',
    title: 'Нейрон 1',
    nodes: ['W[0]', 'W[1]', 'b[0]', 'op:matvec', 'op:add'],
    output: ten('zPost', 0, 0, 1),
    drill: 'z',
  },
  {
    id: 'loss',
    title: 'Лосс',
    nodes: ['op:loss-sub', 'op:loss-sq'],
    output: ten('L', 0, 0, 2),
    drill: 'L',
    blockLabel: 'L',
  },
]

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
  datasetMeta: { target: 'z' },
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
    layerSymbols: [L2_SYM],
    nodes: LESSON2_NODES,
    edges: LESSON2_EDGES,
    stepGroups: LESSON2_STEP_GROUPS,
    frames: LESSON2_FRAMES,
  },
}
