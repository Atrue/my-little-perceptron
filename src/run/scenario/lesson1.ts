/**
 * Урок 1 «Прямая: y = 2x + 10» (D-51/D-53, фаза 4; 4.1 — D-64 п.4/5, планы
 * 4.1-10/4.1-11 — UAT 2026-12-03 №7/№8/№10; re-ревью 2026-12-15 — блок 1):
 * линейная регрессия 1-1-1 — matvec + add (без активации, identity не
 * порождает шагов walk) и MSE. Данные одного субъекта: 7 оп walkthrough
 * (walk 4K+3 при identity; K = 1 — backward-опа слоя расщеплена на биас-шаг
 * и вес-шаг), цепочка ПРЕЗЕНТАЦИИ — 9 шагов (канон владельца 2026-12-18,
 * план 4.1-19: «·» → «+» → copy('ŷ') → «∂» — ПОСЛЕДНИЙ FORWARD-шаг, лосс
 * молча в клике; backward начинается с прихода ∂ŷ на ŷ → «+»-hop → веер
 * «·»+b₁ → приход ∂w₁,₁/∂x → update; рамка «Лосс» и узел-алиас z удалены,
 * «∂» — единственный потребитель ŷ/y).
 *
 * Константы утверждены план-ревью 2026-11-20 (Task 1): датасет 10 примеров
 * x ∈ {−4…5}, y = 2x+10 без шума; стартовые веса w1 = [[1.0]], b1 = [5.0]
 * (первый шаг: z = −4, ŷ = 1, L = 1, ∂L/∂w = +8, ∂L/∂b = −2 — однозначные
 * читаемые числа); lr = 0.02 (MSE < 0.01 к 11-й эпохе, веса → (2.0003,
 * 9.9987)); предикат ✓ MSE-уроков |ŷ−y| ≤ 0.5 (пункт «ж»; вердикт в UI —
 * вниз, re-ревью 2026-12-15).
 */

import { bB, dot, flow, gradB, inB, ten, wB } from './bindings'
import type { RenderEdge, RenderFrame, RenderNode, ScenarioModel, ScenarioOpMeta, ScenarioStepMeta } from './types'

/** Метаданные 7 операций walkthrough урока 1 (формулы/нарративы RU;
 *  identity/identity-grad удалены из walk — D-64 п.4; лосс-шаг — полноценный
 *  шаг ленты «до L», UAT 2026-12-03 №7 — план 4.1-10; backward-опа слоя —
 *  два шага: add-grad (биас) → matvec-grad (вес/вход), UAT 2026-12-03 №8). */
const LESSON1_OPS: readonly ScenarioOpMeta[] = [
  {
    op: 'matvec',
    layer: 1,
    phase: 'forward',
    formula: 'z = W · x',
    narrative: 'Единственный нейрон умножает свой вес W на вход x — первый шаг forward-pass линейного урока. Формулы пишут символ слоя кратко — W: у нейрона один вес, и на графе он подписан своим индексом w1,1.',
  },
  {
    op: 'add',
    layer: 1,
    phase: 'forward',
    formula: 'z = W · x + b',
    narrative: 'Нейрон добавляет свой биас b — сдвиг, который не зависит от входа. Урок прямой обходится без активации: прогноз ŷ равен взвешенной сумме z.',
  },
  {
    op: 'mse',
    layer: 1,
    phase: 'loss',
    formula: 'L = (ŷ − y)^2',
    narrative: 'Квадрат ошибки (MSE, n = 1): расстояние между прогнозом ŷ и правильным ответом y. Именно это число будем уменьшать.',
  },
  {
    op: 'mse-grad',
    layer: 1,
    phase: 'backward',
    formula: '∂ŷ = 2 · (ŷ − y)',
    narrative: 'Старт backward-pass: насколько нужно сдвинуть ŷ, чтобы L уменьшился. Это производная квадрата ошибки по прогнозу.',
  },
  {
    op: 'add-grad',
    layer: 1,
    phase: 'backward',
    formula: '∂b1 = ∂z',
    narrative: 'Первый шаг градиентов нейрона: восходящий градиент ∂z дошёл до суммы z. Биасу он достаётся без изменений: сдвиг b на единицу сдвигает z на ту же единицу.',
  },
  {
    op: 'matvec-grad',
    layer: 1,
    phase: 'backward',
    formula: '∂w1,1 = x · ∂z',
    formulas: ['∂w1,1 = x · ∂z', '∂x = W · ∂z'],
    narrative: 'Второй шаг градиентов нейрона: градиент веса = вход этой связи × восходящий градиент. Обе строки веера заканчиваются входящим ∂z (канон «локальная · входящий»). ∂x дальше не распространяется: x — вход, старт цепного правила.',
  },
  {
    op: 'sgd',
    layer: 0,
    phase: 'update',
    formula: 'W = W − η · ∂w1,1',
    narrative: 'SGD: каждый вес шагает против своего градиента (η = 0.02). Показан один вес явно, остальные обновляются той же формулой.',
  },
]

const L1_SYM = { z: 'z', h: 'ŷ', w: 'W', b: 'b' } as const

/**
 * Узлы графа урока 1 (8; re-ревью 2026-12-15 — рамка «Лосс» и узел-алиас z
 * удалены, «∂» — единственный потребитель ŷ/y): вход x, веса W/b, операции
 * «·»/«+», прогноз ŷ, метка y, станция «∂» (∂L/∂ŷ, D-64 п.5). Нотация меток —
 * канон владельца (блок 2.4 re-ревью 2026-12-15, план 4.1-14): элементы —
 * нижний индекс с запятой, 1-based, без скобок — w1,1/b1 (ASCII, субскрипт
 * делает рендер); ids/drill-рефы/биндинги не меняются. Клики op-станциям
 * возвращены (блок 2.2): «·»/«+» → реф z, «∂» → реф ∂L/∂ŷ. Подписи ∂ под
 * узлами именуются целью (gradLabel): op — явно (∂z/∂ŷ), value — дефолт
 * рендера «∂» + label.
 * Grad-гейты — индексы ПРЕЗЕНТАЦИОННЫХ шагов цепочки (0-based; канон
 * владельца 2026-12-18, «значение появляется на станции, куда пришла
 * волна на данном шаге»): ∂z на «+» — шаг 5 («+»-hop), ∂z/∂b₁ — шаг 6
 * (веер, станции «·»/b₁), ∂w₁,₁/∂x — шаг 7 (приход), ∂ŷ на ŷ — шаг 4
 * (приход), значение ŷ — шаг 2 (copy('ŷ')). Показ позже записи допустим
 * (прецедент identity-алиаса).
 */
const LESSON1_NODES: readonly RenderNode[] = [
  { id: 'x[0]', kind: 'value', role: 'const', label: 'x', col: 0, row: 3, value: inB(0), grad: inB(0, 7), click: { drill: 'x[0]' } },
  { id: 'W[0]', kind: 'value', role: 'param', label: 'w1,1', col: 1, row: 2, value: wB(0, 0), grad: wB(0, 0, 7), click: { drill: 'W[0]' } },
  { id: 'op:matvec', kind: 'op', role: 'op', label: '·', col: 2, row: 4, value: dot(0, 0, 0), grad: ten('zPost', 0, 0, 6), gradLabel: '∂z', click: { drill: 'z' } },
  { id: 'b[0]', kind: 'value', role: 'param', label: 'b1', col: 2, row: 6, value: bB(0, 0), grad: bB(0, 0, 6), click: { drill: 'b[0]' } },
  { id: 'op:add', kind: 'op', role: 'op', label: '+', col: 3, row: 4, value: ten('zPost', 0, 0, 1), grad: ten('zPost', 0, 0, 5), gradLabel: '∂z', click: { drill: 'z' } },
  { id: 'ŷ', kind: 'value', role: 'computed', label: 'ŷ', col: 5, row: 4, value: ten('h', 0, 0, 2), grad: ten('h', 0, 0, 4), click: { drill: 'ŷ' } },
  { id: 'y', kind: 'value', role: 'const', label: 'y', col: 5, row: 6, value: { kind: 'target' }, click: { drill: 'y' } },
  { id: 'op:mse-grad', kind: 'op', role: 'op', label: '∂', col: 7, row: 6, value: gradB('h', 0, 0, 3), gradLabel: '∂ŷ', click: { drill: '∂L/∂ŷ' } },
]

const LESSON1_EDGES: readonly RenderEdge[] = [
  flow('x[0]', 'op:matvec'),
  flow('W[0]', 'op:matvec'),
  flow('op:matvec', 'op:add'),
  flow('b[0]', 'op:add'),
  flow('op:add', 'ŷ'),
  flow('ŷ', 'op:mse-grad'),
  flow('y', 'op:mse-grad'),
]

/**
 * Цепочка шагов сэмпла — каноническая цепочка владельца (2026-12-18, план
 * 4.1-19 — суперседит модель-цепочку 8 шагов): 9 кликов на сэмпл, «∂» (s4) —
 * ПОСЛЕДНИЙ FORWARD-шаг (лосс молча в клике — его значение живёт в графике
 * «Лосс»); backward начинается с прихода ∂ŷ на ŷ (s5). hop-шаги (s3
 * copy('ŷ'), s5 приход ∂ŷ, s8 приход ∂w₁,₁/∂x) движок не вызывают; веер
 * (s7) горит «·»+b₁ — потребители градиента — БЕЗ значений ∂w₁,₁/∂x (те
 * появляются на приходе s8); один сдвиг за раз — ни один шаг не освещает
 * две станции.
 */
const LESSON1_STEPS: readonly ScenarioStepMeta[] = [
  {
    id: 's1',
    ops: [0],
    phase: 'forward',
    anchor: 'op:matvec',
    edges: [flow('x[0]', 'op:matvec'), flow('W[0]', 'op:matvec')],
    lit: [],
    formula: 'z = W · x',
    formulas: ['z = W · x'],
    narrative: 'Нейрон умножает вес W на вход x — первый шаг forward-pass. Значение появляется на станции «·».',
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
    narrative: 'Нейрон добавляет биас b — сдвиг, не зависящий от входа. Активации нет: прогноз — это сумма.',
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
    narrative: 'Веер от «+»: горят «·» и b₁ — потребители градиента. ∂b₁ появляется под b₁; значения ∂w₁,₁ и ∂x — на следующем шаге. Обе строки заканчиваются входящим ∂z.',
  },
  {
    id: 's8',
    ops: [],
    phase: 'backward',
    anchor: 'W[0]',
    lit: ['x[0]'],
    edges: [flow('x[0]', 'op:matvec'), flow('W[0]', 'op:matvec')],
    formula: '∂w1,1 = x · ∂z',
    formulas: ['∂w1,1 = x · ∂z', '∂x = W · ∂z'],
    narrative: 'Приход градиентов: ∂w₁,₁ появляется под w₁,₁, ∂x — под x. Дальше волна не идёт: x — вход, старт цепного правила.',
  },
  {
    id: 's9',
    ops: [6],
    phase: 'update',
    anchor: 'W[0]',
    edges: [],
    lit: ['b[0]'],
    formula: 'W = W − η · ∂w1,1',
    formulas: ['W = W − η · ∂w1,1'],
    narrative: 'SGD: веса шагают против своих градиентов (η = 0.02). Подсветка параметров — без анимации потока.',
  },
]

/**
 * Рамка-нейрон урока 1 (2.1-03, семантика ревью UAT 2026-11-17): охватывает
 * параметры (W, b) и операции взвешенной суммы («·», «+»); ŷ — последующее
 * вычисление — вне рамки. Коллапс-блок несёт живое значение суммы (zPost).
 * drill — реф суммы z (план 4.1-20: резолвится из записи add-шага — шаг
 * гейта output-биндинга; прежний реф «ŷ» в записи шага нейрона не
 * резолвился — источник «Число не найдено…»; прецедент спирали z1[j]/z3).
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
    steps: LESSON1_STEPS,
    frames: LESSON1_FRAMES,
  },
}
