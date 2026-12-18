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

import { bB, dot, flow, gradB, inB, ten, wB } from './bindings'
import type { RenderEdge, RenderFrame, RenderNode, ScenarioModel, ScenarioOpMeta, ScenarioStepMeta } from './types'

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
    formula: 'z = W · x',
    narrative: 'Единственный нейрон умножает свои веса W на входы x₁, x₂ и складывает — взвешенная сумма плоскости. Символ слоя W в формулах краток: на графе каждый вес подписан своим индексом (w1,1, w2,1).',
  },
  {
    op: 'add',
    layer: 1,
    phase: 'forward',
    formula: 'z = W · x + b',
    narrative: 'Нейрон добавляет свой биас b — сдвиг, который не зависит от входа. Урок плоскости обходится без активации: прогноз ŷ равен взвешенной сумме z.',
  },
  {
    op: 'mse',
    layer: 1,
    phase: 'loss',
    formula: 'L = (ŷ − y)^2',
    narrative: 'Квадрат ошибки (MSE, n = 1): расстояние по вертикали между прогнозом ŷ и плоскостью y = 10·x₁ + x₂. Именно это число будем уменьшать.',
  },
  {
    op: 'mse-grad',
    layer: 1,
    phase: 'backward',
    formula: '∂ŷ = 2 · (ŷ − y)',
    narrative: 'Старт backward-pass: насколько нужно сдвинуть ŷ, чтобы L уменьшился. На старте первый пример (−1, −1) промахивается на 8 единиц — промах в квадрате даёт L = 64.',
  },
  {
    op: 'add-grad',
    layer: 1,
    phase: 'backward',
    formula: '∂b1 = ∂z',
    narrative: 'Первый шаг градиентов нейрона: восходящий градиент ∂z дошёл до суммы z. Биасу он достаётся без изменений: сдвиг b на единицу сдвигает каждую компоненту z на ту же единицу.',
  },
  {
    op: 'matvec-grad',
    layer: 1,
    phase: 'backward',
    formula: '∂w1,1 = x · ∂z',
    formulas: ['∂w1,1 = x · ∂z', '∂x = W · ∂z'],
    narrative: 'Второй шаг градиентов нейрона: градиент веса = вход этой связи × восходящий градиент. Обе строки веера заканчиваются входящим ∂z (канон «локальная · входящий»). На примере (0, 0) оба входа нулевые — веса не двигаются, сдвигается только биас. ∂x дальше не распространяется.',
  },
  {
    op: 'sgd',
    layer: 0,
    phase: 'update',
    formula: 'W = W − η · ∂w1,1',
    narrative: 'SGD: каждый вес шагает против своего градиента (η = 0.03). Показан один вес явно, остальные обновляются той же формулой.',
  },
]

const L2_SYM = { z: 'z', h: 'ŷ', w: 'W', b: 'b' } as const

/**
 * Узлы графа урока 2 (10; re-ревью 2026-12-15 — рамка «Лосс» и узел-алиас z
 * удалены, «∂» — единственный потребитель ŷ/y): два входа x₁/x₂, веса W/b,
 * операции «·»/«+», прогноз ŷ, метка y, станция «∂». Нотация меток — канон
 * владельца (блок 2.4 re-ревью 2026-12-15, план 4.1-14): нижний индекс с
 * запятой, 1-based, без скобок — w1,1/w2,1 (вход,нейрон) и b1; ids/drill-рефы/
 * биндинги не меняются. Клики op-станциям возвращены (блок 2.2): «·»/«+» →
 * реф z, «∂» → реф ∂L/∂ŷ. Подписи ∂ именуются целью (gradLabel): op —
 * явно (∂z/∂ŷ), value — дефолт рендера «∂» + label.
 * Grad-гейты — индексы ПРЕЗЕНТАЦИОННЫХ шагов цепочки (0-based; канон
 * владельца 2026-12-18, план 4.1-19): ∂z на «+» — шаг 5, ∂z/∂b₁ — шаг 6
 * (веер, станции «·»/b₁), ∂w/∂x — шаг 7 (приход), ∂ŷ на ŷ — шаг 4
 * (приход), значение ŷ — шаг 2 (copy('ŷ')).
 */
const LESSON2_NODES: readonly RenderNode[] = [
  { id: 'x[0]', kind: 'value', role: 'const', label: 'x1', col: 0, row: 3, value: inB(0), grad: inB(0, 7), click: { drill: 'x[0]' } },
  { id: 'x[1]', kind: 'value', role: 'const', label: 'x2', col: 0, row: 5, value: inB(1), grad: inB(1, 7), click: { drill: 'x[1]' } },
  { id: 'W[0]', kind: 'value', role: 'param', label: 'w1,1', col: 1, row: 2, value: wB(0, 0), grad: wB(0, 0, 7), click: { drill: 'W[0]' } },
  { id: 'W[1]', kind: 'value', role: 'param', label: 'w2,1', col: 1, row: 6, value: wB(0, 1), grad: wB(0, 1, 7), click: { drill: 'W[1]' } },
  { id: 'op:matvec', kind: 'op', role: 'op', label: '·', col: 2, row: 4, value: dot(0, 0, 0), grad: ten('zPost', 0, 0, 6), gradLabel: '∂z', click: { drill: 'z' } },
  { id: 'b[0]', kind: 'value', role: 'param', label: 'b1', col: 2, row: 6, value: bB(0, 0), grad: bB(0, 0, 6), click: { drill: 'b[0]' } },
  { id: 'op:add', kind: 'op', role: 'op', label: '+', col: 3, row: 4, value: ten('zPost', 0, 0, 1), grad: ten('zPost', 0, 0, 5), gradLabel: '∂z', click: { drill: 'z' } },
  { id: 'ŷ', kind: 'value', role: 'computed', label: 'ŷ', col: 5, row: 4, value: ten('h', 0, 0, 2), grad: ten('h', 0, 0, 4), click: { drill: 'ŷ' } },
  { id: 'y', kind: 'value', role: 'const', label: 'y', col: 5, row: 6, value: { kind: 'target' }, click: { drill: 'y' } },
  { id: 'op:mse-grad', kind: 'op', role: 'op', label: '∂', col: 7, row: 6, value: gradB('h', 0, 0, 3), gradLabel: '∂ŷ', click: { drill: '∂L/∂ŷ' } },
]

const LESSON2_EDGES: readonly RenderEdge[] = [
  flow('x[0]', 'op:matvec'),
  flow('x[1]', 'op:matvec'),
  flow('W[0]', 'op:matvec'),
  flow('W[1]', 'op:matvec'),
  flow('op:matvec', 'op:add'),
  flow('b[0]', 'op:add'),
  flow('op:add', 'ŷ'),
  flow('ŷ', 'op:mse-grad'),
  flow('y', 'op:mse-grad'),
]

/**
 * Цепочка шагов сэмпла — зеркало канонической цепочки урока 1 (владелец
 * 2026-12-18, план 4.1-19): 9 кликов; «∂» (s4) — последний forward-шаг
 * (лосс молча); hop-шаги s3/s5/s8 движок не вызывают; веер (s7) горит
 * «·»+b₁ без значений W/x; приход ∂w/∂x — s8; update — s9.
 */
const LESSON2_STEPS: readonly ScenarioStepMeta[] = [
  {
    id: 's1',
    ops: [0],
    phase: 'forward',
    anchor: 'op:matvec',
    edges: [flow('x[0]', 'op:matvec'), flow('x[1]', 'op:matvec'), flow('W[0]', 'op:matvec'), flow('W[1]', 'op:matvec')],
    lit: [],
    formula: 'z = W · x',
    formulas: ['z = W · x'],
    narrative: 'Нейрон умножает веса W на входы x₁, x₂ и складывает — взвешенная сумма. Значение появляется на станции «·».',
  },
  {
    id: 's2',
    ops: [1],
    phase: 'forward',
    anchor: 'op:add',
    edges: [flow('op:matvec', 'op:add'), flow('b[0]', 'op:add')],
    lit: [],
    formula: 'ŷ = z + b',
    formulas: ['ŷ = z + b'],
    narrative: 'Нейрон добавляет биас b. Активации нет: прогноз — это сумма.',
  },
  {
    id: 's3',
    ops: [],
    phase: 'forward',
    anchor: 'ŷ',
    edges: [flow('op:add', 'ŷ')],
    lit: [],
    formula: 'ŷ = z + b',
    formulas: ['ŷ = z + b'],
    // resultSym (план 4.1-20): запись-источник add несёт outputs.sym 'z' —
    // drill-реф узла ŷ резолвится в собственном шаге только с override
    resultSym: 'ŷ',
    narrative: 'Значение суммы становится прогнозом ŷ — именованный результат сети (copy).',
  },
  {
    id: 's4',
    ops: [2, 3],
    phase: 'forward',
    anchor: 'op:mse-grad',
    edges: [flow('ŷ', 'op:mse-grad'), flow('y', 'op:mse-grad')],
    lit: [],
    formula: '∂ŷ = 2 · (ŷ − y)',
    formulas: ['∂ŷ = 2 · (ŷ − y)'],
    narrative: 'Последний прямой шаг: станция «∂» вычисляет ∂ŷ — насколько нужно сдвинуть прогноз, чтобы ошибка уменьшилась. Лосс L уже записан в график «Лосс»; следом волна развернётся и пойдёт в обратную сторону.',
  },
  {
    id: 's5',
    ops: [],
    phase: 'backward',
    anchor: 'ŷ',
    edges: [flow('ŷ', 'op:mse-grad')],
    lit: [],
    formula: '∂ŷ = 2 · (ŷ − y)',
    formulas: ['∂ŷ = 2 · (ŷ − y)'],
    narrative: 'Градиент ∂ŷ приходит на узел ŷ — появляется под прогнозом.',
  },
  {
    id: 's6',
    ops: [4],
    phase: 'backward',
    anchor: 'op:add',
    edges: [flow('op:add', 'ŷ')],
    lit: [],
    formula: '∂b1 = ∂z',
    formulas: ['∂b1 = ∂z'],
    narrative: 'Один сдвиг: градиент доходит до «+» — горит только «+». Градиенты «·» и параметров считаются на следующем шаге.',
  },
  {
    id: 's7',
    ops: [5],
    phase: 'backward',
    anchor: 'op:matvec',
    edges: [flow('op:matvec', 'op:add'), flow('b[0]', 'op:add')],
    lit: ['b[0]'],
    formula: '∂w1,1 = x · ∂z',
    formulas: ['∂w1,1 = x · ∂z', '∂x = W · ∂z'],
    narrative: 'Веер от «+»: горят «·» и b₁ — потребители градиента. ∂b₁ появляется под b₁; значения обоих весов и входов — на следующем шаге. Учебный момент: на примере (0, 0) оба входа нулевые — веса не двигаются.',
  },
  {
    id: 's8',
    ops: [],
    phase: 'backward',
    anchor: 'W[0]',
    lit: ['W[1]', 'x[0]', 'x[1]'],
    edges: [flow('x[0]', 'op:matvec'), flow('x[1]', 'op:matvec'), flow('W[0]', 'op:matvec'), flow('W[1]', 'op:matvec')],
    formula: '∂w1,1 = x · ∂z',
    formulas: ['∂w1,1 = x · ∂z', '∂x = W · ∂z'],
    narrative: 'Приход градиентов: ∂w₁,₁/∂w₂,₁ появляются под весами, ∂x₁/∂x₂ — под входами. Дальше волна не идёт: x — вход, старт цепного правила.',
  },
  {
    id: 's9',
    ops: [6],
    phase: 'update',
    anchor: 'W[0]',
    edges: [],
    lit: ['W[1]', 'b[0]'],
    formula: 'W = W − η · ∂w1,1',
    formulas: ['W = W − η · ∂w1,1'],
    narrative: 'SGD: веса шагают против своих градиентов (η = 0.03). Подсветка параметров — без анимации потока.',
  },
]

/**
 * Рамка-нейрон урока 2 (2.1-03): параметры (W×2, b) и операции «·»/«+» —
 * внутри; ŷ — вне. Коллапс-блок несёт живое значение суммы (zPost).
 * drill — реф суммы z (план 4.1-20: резолвится из записи add-шага — шаг
 * гейта output-биндинга; прежний реф «ŷ» не резолвился; прецедент спирали).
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
    steps: LESSON2_STEPS,
    frames: LESSON2_FRAMES,
  },
}
