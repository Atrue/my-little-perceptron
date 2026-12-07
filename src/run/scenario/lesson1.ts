/**
 * Урок 1 «Прямая: y = 2x + 10» (D-51/D-53, фаза 4; 4.1 — D-64 п.4/5, план
 * 4.1-10 — UAT 2026-12-03 №7/№10, план 4.1-11 — UAT 2026-12-03 №8): линейная
 * регрессия 1-1-1 — matvec + add (без активации, identity не порождает шагов
 * walk) и MSE. Данные одного субъекта: 7 оп walkthrough (walk 4K+3 при
 * identity: 2K forward + loss + loss-grad + K×(add-grad, matvec-grad) + sgd;
 * K = 1 — backward-опа слоя расщеплена на биас-шаг и вес-шаг, UAT №8), граф
 * 11 узлов (узла «=» нет — ŷ живёт на ребре z→ŷ; y и станция «∂» ∂L/∂ŷ на
 * графе — D-64 п.5; рамка «Лосс» со станциями «−»/«²» и коллапсом в L —
 * план 4.1-10).
 *
 * Константы утверждены план-ревью 2026-11-20 (Task 1): датасет 10 примеров
 * x ∈ {−4…5}, y = 2x+10 без шума; стартовые веса w1 = [[1.0]], b1 = [5.0]
 * (первый шаг: z = −4, ŷ = 1, L = 1, ∂L/∂w = +8, ∂L/∂b = −2 — однозначные
 * читаемые числа); lr = 0.02 (MSE < 0.01 к 11-й эпохе, веса → (2.0003,
 * 9.9987)); предикат ✓ MSE-уроков |ŷ−y| ≤ 0.5 (пункт «ж»).
 */

import { bB, dot, flow, gradB, inB, lossChain, ten, wB } from './bindings'
import type { RenderEdge, RenderFrame, RenderNode, ScenarioModel, ScenarioOpMeta } from './types'

/** Метаданные 7 операций walkthrough урока 1 (формулы/нарративы RU;
 *  identity/identity-grad удалены из walk — D-64 п.4; лосс-шаг — полноценный
 *  шаг ленты «до L», UAT 2026-12-03 №7 — план 4.1-10; backward-опа слоя —
 *  два шага: add-grad (биас) → matvec-grad (вес/вход), UAT 2026-12-03 №8). */
const LESSON1_OPS: readonly ScenarioOpMeta[] = [
  {
    op: 'matvec',
    layer: 1,
    phase: 'forward',
    formula: 'z = W·x',
    narrative: 'Единственный нейрон умножает свой вес W на вход x — первый шаг forward-pass линейного урока. Формулы пишут символ слоя кратко — W: у нейрона один вес, и на графе он подписан своим полным индексом W[0,0].',
  },
  {
    op: 'add',
    layer: 1,
    phase: 'forward',
    formula: 'z = W·x + b',
    narrative: 'Нейрон добавляет свой биас b — сдвиг, который не зависит от входа. Урок прямой обходится без активации: прогноз ŷ равен взвешенной сумме z.',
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
    op: 'add-grad',
    layer: 1,
    phase: 'backward',
    formula: '∂L/∂b = ∂L/∂z',
    narrative: 'Первый шаг градиентов нейрона: восходящий градиент ∂L/∂z дошёл до суммы z. Биасу он достаётся без изменений: сдвиг b на единицу сдвигает z на ту же единицу.',
  },
  {
    op: 'matvec-grad',
    layer: 1,
    phase: 'backward',
    formula: '∂L/∂W = ∂L/∂z · x,  ∂L/∂x = W·∂L/∂z',
    narrative: 'Второй шаг градиентов нейрона: градиент веса = восходящий градиент × вход этой связи. ∂L/∂x дальше не распространяется: x — вход, старт цепного правила.',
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
 * Узлы графа урока 1 (11; узла «=» нет — D-64 п.4, ŷ читает h = alias zPost):
 * один вход x, веса W/b, операции «·»/«+»; backward-опа лосс-градиента — узел-метка
 * y и станция «∂» (∂L/∂ŷ, D-64 п.5); рамка «Лосс» (UAT 2026-12-03 №7/№10) —
 * станции вычисления лосса «−» (ŷ−y) и «²» (L), «∂» сдвинута правее лосс-рамки.
 * Grad-биндинги несут step — гейт волны ∂ (UAT 2026-12-03 №8): ŷ с mse-grad (3),
 * z/«+»/«·»/b с шага «+» (4), W/x с шага «·» (5). Identity-алиас: ∂L/∂z пишется
 * на лосс-градиенте (h = zPost), но показывается шагом «+» — показ позже записи.
 */
const LESSON1_NODES: readonly RenderNode[] = [
  { id: 'x[0]', kind: 'value', role: 'const', label: 'x', col: 0, row: 3, value: inB(0), grad: inB(0, 5), click: { drill: 'x[0]' } },
  { id: 'W[0]', kind: 'value', role: 'param', label: 'W[0,0]', col: 1, row: 2, value: wB(0, 0), grad: wB(0, 0, 5), click: { drill: 'W[0]' } },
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

const LESSON1_EDGES: readonly RenderEdge[] = [
  flow('x[0]', 'op:matvec'),
  flow('W[0]', 'op:matvec'),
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
 * (UAT 2026-12-03 №7 — шаг предъявляется с forward-подсветкой «от ŷ/y до L»);
 * backward-опы — одностанционные группы (№8: биас-шаг «+», вес-шаг «·»);
 * фазную семантику рёбер строит inventory.stepGroup.
 */
const LESSON1_STEP_GROUPS: readonly (readonly string[])[] = [
  ['op:matvec'],
  ['op:add'],
  ['op:loss-sub', 'op:loss-sq'],
  ['op:mse-grad'],
  ['op:add'],
  ['op:matvec'],
  ['W[0]', 'b[0]'],
]

/**
 * Рамка-нейрон урока 1 (2.1-03, семантика ревью UAT 2026-11-17): охватывает
 * параметры (W, b) и операции взвешенной суммы («·», «+»); z, ŷ — последующие
 * вычисления — вне рамки. Коллапс-блок несёт живое z. Рамка «Лосс» (UAT
 * 2026-12-03 №10): станции вычисления лосса, коллапс в блок L с живым лоссом
 * (output — слот L с гейтом лосс-шага); y — вне рамки, как x вне нейрона.
 */
const LESSON1_FRAMES: readonly RenderFrame[] = [
  {
    id: 'n1',
    title: 'Нейрон 1',
    nodes: ['W[0]', 'b[0]', 'op:matvec', 'op:add'],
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
    layerSymbols: [L1_SYM],
    nodes: LESSON1_NODES,
    edges: LESSON1_EDGES,
    stepGroups: LESSON1_STEP_GROUPS,
    frames: LESSON1_FRAMES,
  },
}
