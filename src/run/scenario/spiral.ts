/**
 * Урок 3 «Спираль: два класса» (D-52/D-53, фаза 4): честная классификация
 * 2-(3-3)-1 — два скрытых tanh-слоя по 3 нейрона, выход sigmoid+BCE. Данные
 * одного субъекта по образцу xor.ts (многослойный образец: граф циклами по
 * слоям, буквальные стартовые веса): 18 оп walkthrough (walk 3K+2+2K+1 при
 * K = 3), граф 62 узла, 9 звеньев цепи x → z1 → a1 → z2 → a2 → z3 → ŷ → L → W.
 *
 * Константы утверждены план-ревью 2026-11-20 + checkpoint 04-01 Task 1
 * «г» (approve-research-defaults 2026-11-23): датасет — TF-формула спирали с
 * turns 0.75 (вместо 1.75 у TF — эмпирика: на 2-(3-3)-1 честно сходится
 * 0.75, TF-точные обороты плато 74–80%), radius 5, noise 0.1, n = 25/рукав,
 * сид данных mulberry32(42); стартовые веса — mulberry32(5), равномерные
 * ±0.25, буквальные константы полной точности (DOCS-05: детерминированный
 * повтор — та же ссылка → тот же старт); lr = 0.3. Сходимость (не обещание,
 * а эмпирика D-52): loss ≤ 0.19 и acc ≥ 95% в окне 50–150 эпох.
 */

import { bB, dot, flow, inB, ten, wB } from './bindings'
import type { RenderEdge, RenderFrame, RenderNode, RenderSegment, RenderSeries, ScenarioModel, ScenarioOpMeta } from './types'

/**
 * Seed-генератор mulberry32 (стандартная реализация, ~10 строк): data-fixture,
 * не криптография (Don't Hand-Roll, ресёрч фазы 4). Детерминизм DOCS-05:
 * недетерминированные источники случайности в спеках запрещены
 * (гейт NO-ENTROPY плана 04-02).
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return (): number => {
    a = (a + 0x6d2b79f5) | 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Параметры генерации датасета (апрув 04-01 Task 1 «г»; обороты 0.75 — см. заголовок). */
const TURNS = 0.75
const RADIUS = 5
const NOISE = 0.1
const PER_ARM = 25

/**
 * Датасет спирали двух классов — TF-формула дословно (источник:
 * tensorflow/playground src/dataset.ts, classifySpiralData):
 *   r = i/n·5;  t = 1.75·i/n·2π + ΔT;
 *   x = r·sin(t) + U(−1,1)·noise;  y = r·cos(t) + U(−1,1)·noise;
 *   genSpiral(0, 1); genSpiral(π, −1)   [CITED: github.com/tensorflow/playground]
 * Замены под апрув 04-01: turns 1.75 → 0.75, noise 0.1, randUniform →
 * mulberry32(42). Порядок — интерливинг (pos₀, neg₀, pos₁, …): соседние
 * сэмплы разных классов. Единственный источник датасета урока (тот же код
 * читается режимом «описание генерации», 04-05/D-60).
 */
export function spiralSamples(): readonly { x: readonly number[]; y: number }[] {
  const rand = mulberry32(42)
  const arm = (deltaT: number, label: number): { x: number[]; y: number }[] =>
    Array.from({ length: PER_ARM }, (_, i) => {
      const r = (i / PER_ARM) * RADIUS
      const t = TURNS * (i / PER_ARM) * 2 * Math.PI + deltaT
      return {
        x: [r * Math.sin(t) + (rand() * 2 - 1) * NOISE, r * Math.cos(t) + (rand() * 2 - 1) * NOISE],
        y: label,
      }
    })
  const pos = arm(0, 1)
  const neg = arm(Math.PI, 0)
  return pos.flatMap((p, i) => [p, neg[i]!]) // интерливинг: шум 0.1 разводит начало рукавов (Pitfall 3)
}

/**
 * Стартовые веса спирали — буквальные константы полной точности (DOCS-05):
 * mulberry32(5), равномерные ±0.25 (эмпирика ресёрча; малый размах — против
 * насыщения tanh при входах TF-масштаба, Pitfall 1). Узкая типизация — тесты
 * берут w1..b3 без кастов (образец XOR_START_WEIGHTS). Смена после снятия
 * e2e-пинов 04-06 = пересъём проверок и baseline (reversibility задачи).
 */
export const SPIRAL_START_WEIGHTS: {
  w1: number[][]
  b1: number[]
  w2: number[][]
  b2: number[]
  w3: number[][]
  b3: number[]
} = {
  w1: [
    [0.09488745545968413, 0.13637163664679974],
    [-0.14011849486269057, 0.06158941111061722],
    [-0.20743139937985688, 0.04608247010037303],
  ],
  b1: [0.11005112284328789, -0.020947893732227385, 0.20281075011007488],
  w2: [
    [-0.13528551382478327, 0.13993170717731118, 0.1203064062865451],
    [0.08028002677019686, -0.2430892897536978, -0.017299295985139906],
    [-0.09977246425114572, 0.19827489147428423, -0.10594206035602838],
  ],
  b2: [0.12764858501031995, 0.11174165073316544, -0.1232109508709982],
  w3: [[-0.24049081734847277, 0.14675412292126566, -0.14585626812186092]],
  b3: [-0.1136903433362022],
}

/** Метаданные 18 операций walkthrough спирали (формулы/нарративы RU). */
const SPIRAL_OPS: readonly ScenarioOpMeta[] = [
  {
    op: 'matvec',
    layer: 1,
    phase: 'forward',
    formula: 'z1 = W1·x',
    narrative: 'Первый скрытый слой: каждый из трёх нейронов считает скалярное произведение своей строки W1 на вход x = (x₁, x₂) — координаты точки на плоскости.',
  },
  {
    op: 'add',
    layer: 1,
    phase: 'forward',
    formula: 'z1 = z1 + b1',
    narrative: 'Каждый нейрон первого слоя добавляет свой биас b1 — сдвиг, который не зависит от входа.',
  },
  {
    op: 'tanh',
    layer: 1,
    phase: 'forward',
    formula: 'a1 = tanh(z1)',
    narrative: 'Первая нелинейность: tanh зажимает каждое число в (−1, 1) — без неё стек слоёв сворачивался бы в одну линейную функцию и спираль не разделилась бы.',
  },
  {
    op: 'matvec',
    layer: 2,
    phase: 'forward',
    formula: 'z2 = W2·a1',
    narrative: 'Второй скрытый слой: каждый нейрон собирает взвешенную сумму всех трёх активаций a1 — смотрит на весь первый слой целиком.',
  },
  {
    op: 'add',
    layer: 2,
    phase: 'forward',
    formula: 'z2 = z2 + b2',
    narrative: 'Биасы b2 — сдвиги второго скрытого слоя.',
  },
  {
    op: 'tanh',
    layer: 2,
    phase: 'forward',
    formula: 'a2 = tanh(z2)',
    narrative: 'Вторая нелинейность: композиция двух tanh-слоёв строит изогнутую границу решения — для спирали прямых линий уже недостаточно.',
  },
  {
    op: 'matvec',
    layer: 3,
    phase: 'forward',
    formula: 'z3 = W3·a2',
    narrative: 'Выходной нейрон собирает взвешенную сумму активаций a2 — последний линейный шаг перед сжатием в вероятность.',
  },
  {
    op: 'add',
    layer: 3,
    phase: 'forward',
    formula: 'z3 = z3 + b3',
    narrative: 'Выходной биас b3 — последний сдвиг перед активацией.',
  },
  {
    op: 'sigmoid',
    layer: 3,
    phase: 'forward',
    formula: 'ŷ = σ(z3)',
    narrative: 'σ переводит любое число в вероятность ŷ ∈ (0, 1) — прогноз класса точки (порог 0.5). На старте сеть не уверена: ŷ₀ ≈ 0.47.',
  },
  {
    op: 'bce',
    layer: 3,
    phase: 'loss',
    formula: 'L = −[y·ln ŷ + (1−y)·ln(1−ŷ)]',
    narrative: 'Binary cross-entropy измеряет, насколько прогноз ŷ промахнулся относительно метки y ∈ {0, 1}. Именно это число будем уменьшать.',
    hidden: true,
  },
  {
    op: 'bce-grad',
    layer: 3,
    phase: 'backward',
    formula: '∂L/∂ŷ = −(y−ŷ)/(ŷ(1−ŷ))',
    narrative: 'Старт backward-pass: насколько нужно сдвинуть ŷ, чтобы L уменьшился. Это производная BCE по прогнозу.',
  },
  {
    op: 'sigmoid-grad',
    layer: 3,
    phase: 'backward',
    formula: '∂L/∂z3 = ∂L/∂ŷ · ŷ(1−ŷ)',
    narrative: 'Цепное правило: градиент протекает через σ обратно к z3 — умножаем на локальную производную σ(z3) = ŷ(1−ŷ).',
  },
  {
    op: 'matvec-grad',
    layer: 3,
    phase: 'backward',
    formula: '∂L/∂W3 = ∂L/∂z3 · a2ᵀ,  ∂L/∂b3 = ∂L/∂z3,  ∂L/∂a2 = W3ᵀ·∂L/∂z3',
    narrative: 'Градиент matvec-а выходного слоя: градиент веса = восходящий градиент × активация-вход этой связи; ∂L/∂a2 уходит вглубь сети.',
  },
  {
    op: 'tanh-grad',
    layer: 2,
    phase: 'backward',
    formula: '∂L/∂z2 = ∂L/∂a2 · (1−a2²)',
    narrative: 'Через tanh второго слоя: на месте каждой активации умножаем восходящий градиент на производную 1−a2².',
  },
  {
    op: 'matvec-grad',
    layer: 2,
    phase: 'backward',
    formula: '∂L/∂W2 = ∂L/∂z2 · a1ᵀ,  ∂L/∂b2 = ∂L/∂z2,  ∂L/∂a1 = W2ᵀ·∂L/∂z2',
    narrative: 'Градиенты второго скрытого слоя: те же формулы, что и у выхода, но по своим весам; ∂L/∂a1 течёт к первому слою.',
  },
  {
    op: 'tanh-grad',
    layer: 1,
    phase: 'backward',
    formula: '∂L/∂z1 = ∂L/∂a1 · (1−a1²)',
    narrative: 'Через tanh первого слоя: локальная производная 1−a1² на месте каждой активации.',
  },
  {
    op: 'matvec-grad',
    layer: 1,
    phase: 'backward',
    formula: '∂L/∂W1 = ∂L/∂z1 · xᵀ,  ∂L/∂b1 = ∂L/∂z1,  ∂L/∂x = W1ᵀ·∂L/∂z1',
    narrative: 'Градиенты первого слоя. ∂L/∂x дальше не распространяется: x — вход, старт цепного правила.',
  },
  {
    op: 'sgd',
    layer: 0,
    phase: 'update',
    formula: 'W = W − η·∂L/∂W',
    narrative: 'SGD: каждый из 25 весов шагает против своего градиента (η = 0.3). Показан один вес явно, остальные обновляются той же формулой.',
  },
]
const W1_IDS = ['W1[0]', 'W1[1]', 'W1[2]', 'W1[3]', 'W1[4]', 'W1[5]'] as const
const B1_IDS = ['b1[0]', 'b1[1]', 'b1[2]'] as const
const W2_IDS = ['W2[0]', 'W2[1]', 'W2[2]', 'W2[3]', 'W2[4]', 'W2[5]', 'W2[6]', 'W2[7]', 'W2[8]'] as const
const B2_IDS = ['b2[0]', 'b2[1]', 'b2[2]'] as const
const W3_IDS = ['W3[0]', 'W3[1]', 'W3[2]'] as const
const ALL_PARAMS = [...W1_IDS, ...B1_IDS, ...W2_IDS, ...B2_IDS, ...W3_IDS, 'b3[0]'] as const

/** Базовые строки нейронов скрытых слоёв (по 3 нейрона на слой). */
const BASE_ROWS = [0, 4, 8] as const

/**
 * Узлы спирали (62; генерация циклами по слоям из спека — anti-pattern
 * ручных координатных таблиц, RESEARCH): 2 входа; скрытые слои — нейроны на
 * строках 0/4/8 (первый) и 1/5/9 (второй); выходной нейрон в строке 5.
 * b-узлы — в колонке своих «·», под ними; лосс и update вне графа (D-32).
 */
const SPIRAL_NODES: readonly RenderNode[] = [
  { id: 'x[0]', kind: 'value', role: 'const', label: 'x1', col: 0, row: 3, value: inB(0), grad: inB(0), click: { drill: 'x[0]' } },
  { id: 'x[1]', kind: 'value', role: 'const', label: 'x2', col: 0, row: 5, value: inB(1), grad: inB(1), click: { drill: 'x[1]' } },
  ...BASE_ROWS.flatMap((base, j): RenderNode[] => [
    {
      id: W1_IDS[j * 2]!,
      kind: 'value',
      role: 'param',
      label: `W1[${String(j)},0]`,
      col: 1,
      row: base,
      value: wB(0, j * 2),
      grad: wB(0, j * 2),
      click: { drill: W1_IDS[j * 2]! },
    },
    {
      id: W1_IDS[j * 2 + 1]!,
      kind: 'value',
      role: 'param',
      label: `W1[${String(j)},1]`,
      col: 1,
      row: base + 1,
      value: wB(0, j * 2 + 1),
      grad: wB(0, j * 2 + 1),
      click: { drill: W1_IDS[j * 2 + 1]! },
    },
    {
      id: `op:matvec1[${String(j)}]`,
      kind: 'op',
      role: 'op',
      label: '·',
      col: 2,
      row: base,
      value: dot(0, j, 0),
      grad: ten('zPost', 0, j),
      click: { segment: 'z1', symbol: 'W1' },
    },
    {
      id: B1_IDS[j]!,
      kind: 'value',
      role: 'param',
      label: `b1[${String(j)}]`,
      col: 2,
      row: base + 1,
      value: bB(0, j),
      grad: bB(0, j),
      click: { drill: B1_IDS[j]! },
    },
    {
      id: `op:add1[${String(j)}]`,
      kind: 'op',
      role: 'op',
      label: '+',
      col: 3,
      row: base,
      value: ten('zPost', 0, j, 1),
      grad: ten('zPost', 0, j),
      click: { segment: 'z1', symbol: 'b1' },
    },
    { id: `z1[${String(j)}]`, kind: 'value', role: 'computed', label: `z1[${String(j)}]`, col: 4, row: base, value: ten('zPost', 0, j, 1), grad: ten('zPost', 0, j) },
    {
      id: `op:tanh1[${String(j)}]`,
      kind: 'op',
      role: 'op',
      label: 'tanh',
      col: 5,
      row: base,
      value: ten('h', 0, j, 2),
      grad: ten('h', 0, j),
      click: { segment: 'a1', symbol: 'tanh1' },
    },
    { id: `a1[${String(j)}]`, kind: 'value', role: 'computed', label: `a1[${String(j)}]`, col: 6, row: base, value: ten('h', 0, j, 2), grad: ten('h', 0, j), click: { drill: `a1[${String(j)}]` } },
  ]),
  ...BASE_ROWS.flatMap((base, j): RenderNode[] => [
    ...[0, 1, 2].map((m): RenderNode => ({
      id: W2_IDS[j * 3 + m]!,
      kind: 'value',
      role: 'param',
      label: `W2[${String(j)},${String(m)}]`,
      col: 7,
      row: base + m,
      value: wB(1, j * 3 + m),
      grad: wB(1, j * 3 + m),
      click: { drill: W2_IDS[j * 3 + m]! },
    })),
    {
      id: `op:matvec2[${String(j)}]`,
      kind: 'op',
      role: 'op',
      label: '·',
      col: 8,
      row: base + 1,
      value: dot(1, j, 3),
      grad: ten('zPost', 1, j),
      click: { segment: 'z2', symbol: 'W2' },
    },
    {
      id: B2_IDS[j]!,
      kind: 'value',
      role: 'param',
      label: `b2[${String(j)}]`,
      col: 8,
      row: base + 2,
      value: bB(1, j),
      grad: bB(1, j),
      click: { drill: B2_IDS[j]! },
    },
    {
      id: `op:add2[${String(j)}]`,
      kind: 'op',
      role: 'op',
      label: '+',
      col: 9,
      row: base + 1,
      value: ten('zPost', 1, j, 4),
      grad: ten('zPost', 1, j),
      click: { segment: 'z2', symbol: 'b2' },
    },
    { id: `z2[${String(j)}]`, kind: 'value', role: 'computed', label: `z2[${String(j)}]`, col: 10, row: base + 1, value: ten('zPost', 1, j, 4), grad: ten('zPost', 1, j) },
    {
      id: `op:tanh2[${String(j)}]`,
      kind: 'op',
      role: 'op',
      label: 'tanh',
      col: 11,
      row: base + 1,
      value: ten('h', 1, j, 5),
      grad: ten('h', 1, j),
      click: { segment: 'a2', symbol: 'tanh2' },
    },
    { id: `a2[${String(j)}]`, kind: 'value', role: 'computed', label: `a2[${String(j)}]`, col: 12, row: base + 1, value: ten('h', 1, j, 5), grad: ten('h', 1, j), click: { drill: `a2[${String(j)}]` } },
  ]),
  ...W3_IDS.map((id, m): RenderNode => ({
    id,
    kind: 'value',
    role: 'param',
    label: `W3[0,${String(m)}]`,
    col: 13,
    row: m === 0 ? 3 : m === 1 ? 4 : 6,
    value: wB(2, m),
    grad: wB(2, m),
    click: { drill: id },
  })),
  { id: 'op:matvec3', kind: 'op', role: 'op', label: '·', col: 14, row: 5, value: dot(2, 0, 6), grad: ten('zPost', 2, 0), click: { segment: 'z3', symbol: 'W3' } },
  { id: 'b3[0]', kind: 'value', role: 'param', label: 'b3[0]', col: 14, row: 7, value: bB(2, 0), grad: bB(2, 0), click: { drill: 'b3[0]' } },
  { id: 'op:add3', kind: 'op', role: 'op', label: '+', col: 15, row: 5, value: ten('zPost', 2, 0, 7), grad: ten('zPost', 2, 0), click: { segment: 'z3', symbol: 'b3' } },
  { id: 'z3', kind: 'value', role: 'computed', label: 'z3', col: 16, row: 5, value: ten('zPost', 2, 0, 7), grad: ten('zPost', 2, 0) },
  { id: 'op:sigmoid', kind: 'op', role: 'op', label: 'σ', col: 17, row: 5, value: ten('h', 2, 0, 8), grad: ten('h', 2, 0), click: { segment: 'yhat', symbol: 'σ' } },
  { id: 'ŷ', kind: 'value', role: 'computed', label: 'ŷ', col: 18, row: 5, value: ten('h', 2, 0, 8), grad: ten('h', 2, 0), click: { drill: 'ŷ' } },
]

/** Рёбра спирали: операнд → операция → операция (без пересадок, 2.1-01). */
const SPIRAL_EDGES: readonly RenderEdge[] = [
  ...BASE_ROWS.flatMap((_, j): RenderEdge[] => [
    flow('x[0]', `op:matvec1[${String(j)}]`),
    flow('x[1]', `op:matvec1[${String(j)}]`),
    flow(W1_IDS[j * 2]!, `op:matvec1[${String(j)}]`),
    flow(W1_IDS[j * 2 + 1]!, `op:matvec1[${String(j)}]`),
    flow(`op:matvec1[${String(j)}]`, `op:add1[${String(j)}]`),
    flow(B1_IDS[j]!, `op:add1[${String(j)}]`),
    flow(`op:add1[${String(j)}]`, `z1[${String(j)}]`),
    flow(`z1[${String(j)}]`, `op:tanh1[${String(j)}]`),
    flow(`op:tanh1[${String(j)}]`, `a1[${String(j)}]`),
    // dense W2: каждая строка matvec2[j] читает все три a1 (ревью PR #3 —
    // было только совпадение по индексу, 6 зависимостей терялись)
    ...[0, 1, 2].map((m) => flow(`a1[${String(m)}]`, `op:matvec2[${String(j)}]`)),
  ]),
  ...BASE_ROWS.flatMap((_, j): RenderEdge[] => [
    ...[0, 1, 2].map((m) => flow(W2_IDS[j * 3 + m]!, `op:matvec2[${String(j)}]`)),
    flow(`op:matvec2[${String(j)}]`, `op:add2[${String(j)}]`),
    flow(B2_IDS[j]!, `op:add2[${String(j)}]`),
    flow(`op:add2[${String(j)}]`, `z2[${String(j)}]`),
    flow(`z2[${String(j)}]`, `op:tanh2[${String(j)}]`),
    flow(`op:tanh2[${String(j)}]`, `a2[${String(j)}]`),
    flow(`a2[${String(j)}]`, 'op:matvec3'),
  ]),
  flow(W3_IDS[0]!, 'op:matvec3'),
  flow(W3_IDS[1]!, 'op:matvec3'),
  flow(W3_IDS[2]!, 'op:matvec3'),
  flow('op:matvec3', 'op:add3'),
  flow('b3[0]', 'op:add3'),
  flow('op:add3', 'z3'),
  flow('z3', 'op:sigmoid'),
  flow('op:sigmoid', 'ŷ'),
]

/** Группы узлов 18 шагов ленты (подсветка активной walked-опы). */
const SPIRAL_STEP_GROUPS: readonly (readonly string[])[] = [
  ['op:matvec1[0]', 'op:matvec1[1]', 'op:matvec1[2]'],
  ['op:add1[0]', 'op:add1[1]', 'op:add1[2]', 'z1[0]', 'z1[1]', 'z1[2]'],
  ['op:tanh1[0]', 'op:tanh1[1]', 'op:tanh1[2]', 'a1[0]', 'a1[1]', 'a1[2]'],
  ['op:matvec2[0]', 'op:matvec2[1]', 'op:matvec2[2]'],
  ['op:add2[0]', 'op:add2[1]', 'op:add2[2]', 'z2[0]', 'z2[1]', 'z2[2]'],
  ['op:tanh2[0]', 'op:tanh2[1]', 'op:tanh2[2]', 'a2[0]', 'a2[1]', 'a2[2]'],
  ['op:matvec3'],
  ['op:add3', 'z3'],
  ['op:sigmoid', 'ŷ'],
  ['ŷ'],
  ['ŷ'],
  ['op:sigmoid', 'z3', 'ŷ'],
  ['op:matvec3', 'ŷ'],
  ['op:tanh2[0]', 'op:tanh2[1]', 'op:tanh2[2]', 'a2[0]', 'a2[1]', 'a2[2]', 'z2[0]', 'z2[1]', 'z2[2]'],
  ['op:matvec2[0]', 'op:matvec2[1]', 'op:matvec2[2]', 'z2[0]', 'z2[1]', 'z2[2]'],
  ['op:tanh1[0]', 'op:tanh1[1]', 'op:tanh1[2]', 'a1[0]', 'a1[1]', 'a1[2]', 'z1[0]', 'z1[1]', 'z1[2]'],
  ['op:matvec1[0]', 'op:matvec1[1]', 'op:matvec1[2]', 'z1[0]', 'z1[1]', 'z1[2]'],
  [...ALL_PARAMS],
]
const Z1_NODES = [...W1_IDS, ...B1_IDS, 'op:matvec1[0]', 'op:matvec1[1]', 'op:matvec1[2]', 'op:add1[0]', 'op:add1[1]', 'op:add1[2]', 'z1[0]', 'z1[1]', 'z1[2]'] as const
const A1_NODES = ['op:tanh1[0]', 'op:tanh1[1]', 'op:tanh1[2]', 'a1[0]', 'a1[1]', 'a1[2]'] as const
const Z2_NODES = [...W2_IDS, ...B2_IDS, 'op:matvec2[0]', 'op:matvec2[1]', 'op:matvec2[2]', 'op:add2[0]', 'op:add2[1]', 'op:add2[2]', 'z2[0]', 'z2[1]', 'z2[2]'] as const
const A2_NODES = ['op:tanh2[0]', 'op:tanh2[1]', 'op:tanh2[2]', 'a2[0]', 'a2[1]', 'a2[2]'] as const
const Z3_NODES = [...W3_IDS, 'b3[0]', 'op:matvec3', 'op:add3', 'z3'] as const

/**
 * Звенья цепи спирали: x → z1 → a1 → z2 → a2 → z3 → ŷ → L → W. Символы
 * активаций в формуле-строке — tanh1/tanh2 (SubscriptText рендерит индекс):
 * два tanh-звена различимы кликом (символ → ровно одно звено).
 */
const SPIRAL_SEGMENTS: readonly RenderSegment[] = [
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
    id: 'z1',
    title: 'z1 — взвешенная сумма первого скрытого слоя',
    formula: `${SPIRAL_OPS[0]!.formula} + b1`,
    symbols: ['W1', 'b1'],
    numberSyms: ['W1', 'b1', 'z1'],
    nodes: [...Z1_NODES],
    symbolNodes: { W1: [...W1_IDS], b1: [...B1_IDS] },
  },
  {
    id: 'a1',
    title: 'a1 — активация tanh первого слоя',
    formula: SPIRAL_OPS[2]!.formula,
    symbols: ['tanh1'],
    numberSyms: ['z1', 'a1'],
    nodes: [...A1_NODES],
    symbolNodes: { tanh1: [...A1_NODES] },
  },
  {
    id: 'z2',
    title: 'z2 — взвешенная сумма второго скрытого слоя',
    formula: `${SPIRAL_OPS[3]!.formula} + b2`,
    symbols: ['W2', 'b2'],
    numberSyms: ['W2', 'b2', 'z2'],
    nodes: [...Z2_NODES],
    symbolNodes: { W2: [...W2_IDS], b2: [...B2_IDS] },
  },
  {
    id: 'a2',
    title: 'a2 — активация tanh второго слоя',
    formula: SPIRAL_OPS[5]!.formula,
    symbols: ['tanh2'],
    numberSyms: ['z2', 'a2'],
    nodes: [...A2_NODES],
    symbolNodes: { tanh2: [...A2_NODES] },
  },
  {
    id: 'z3',
    title: 'z3 — взвешенная сумма выхода',
    formula: `${SPIRAL_OPS[6]!.formula} + b3`,
    symbols: ['W3', 'b3'],
    numberSyms: ['W3', 'b3', 'z3'],
    nodes: [...Z3_NODES],
    symbolNodes: { W3: [...W3_IDS], b3: ['b3[0]'] },
  },
  {
    id: 'yhat',
    title: 'ŷ — прогноз (σ)',
    formula: SPIRAL_OPS[8]!.formula,
    symbols: ['σ', 'ŷ'],
    numberSyms: ['z3', 'ŷ'],
    nodes: ['op:sigmoid', 'ŷ'],
    symbolNodes: { σ: ['op:sigmoid', 'ŷ'], ŷ: ['ŷ'] },
  },
  {
    id: 'L',
    title: 'L — лосс (binary cross-entropy)',
    formula: SPIRAL_OPS[9]!.formula,
    symbols: ['y', 'L'],
    numberSyms: ['ŷ', 'y', 'L'],
    nodes: ['ŷ'],
    symbolNodes: {},
  },
  {
    id: 'W',
    title: 'W — обновление весов (SGD)',
    formula: SPIRAL_OPS[17]!.formula.replace('=', '←'),
    symbols: ['η', '∂L/∂W'],
    numberSyms: ['η', '∂L/∂W3', 'W3[0,0]'],
    nodes: [...ALL_PARAMS],
    symbolNodes: { η: [...ALL_PARAMS], '∂L/∂W': [...ALL_PARAMS] },
  },
]

/**
 * Рамки-нейроны спирали (2.1-03, семантика ревью UAT 2026-11-17): 3 + 3
 * скрытых + выходной; члены — внутренние веса и вычисления нейрона
 * (параметры W/b + «·»/«+»); z/a, tanh, z3/σ/ŷ — последующие вычисления —
 * вне рамок. Коллапс-блок несёт живое z своего нейрона.
 */
const SPIRAL_FRAMES: readonly RenderFrame[] = [
  ...BASE_ROWS.map((_, j): RenderFrame => ({
    id: `n${String(j + 1)}`,
    title: `Нейрон ${String(j + 1)}`,
    nodes: [W1_IDS[j * 2]!, W1_IDS[j * 2 + 1]!, B1_IDS[j]!, `op:matvec1[${String(j)}]`, `op:add1[${String(j)}]`],
    output: ten('zPost', 0, j, 1),
    drill: `z1[${String(j)}]`,
  })),
  ...BASE_ROWS.map((_, j): RenderFrame => ({
    id: `n${String(j + 4)}`,
    title: `Нейрон ${String(j + 4)}`,
    nodes: [W2_IDS[j * 3]!, W2_IDS[j * 3 + 1]!, W2_IDS[j * 3 + 2]!, B2_IDS[j]!, `op:matvec2[${String(j)}]`, `op:add2[${String(j)}]`],
    output: ten('zPost', 1, j, 4),
    drill: `z2[${String(j)}]`,
  })),
  {
    id: 'n7',
    title: 'Нейрон 7',
    nodes: [...W3_IDS, 'b3[0]', 'op:matvec3', 'op:add3'],
    output: ten('zPost', 2, 0, 7),
    drill: 'z3',
  },
]

/** Ряды истории звена спирали: узловые поля SampleRecord + плоские срезы весов. */
const SPIRAL_SERIES: RenderSeries = {
  node: {
    x: { labels: ['x₁', 'x₂'], pick: { kind: 'record', field: 'x' } },
    y: { labels: ['y'], pick: { kind: 'scalar', field: 'y' } },
    z1: { labels: ['z1[0]', 'z1[1]', 'z1[2]'], pick: { kind: 'nodes', node: 'z1' } },
    a1: { labels: ['a1[0]', 'a1[1]', 'a1[2]'], pick: { kind: 'nodes', node: 'a1' } },
    tanh1: { labels: ['a1[0]', 'a1[1]', 'a1[2]'], pick: { kind: 'nodes', node: 'a1' } },
    z2: { labels: ['z2[0]', 'z2[1]', 'z2[2]'], pick: { kind: 'nodes', node: 'z2' } },
    a2: { labels: ['a2[0]', 'a2[1]', 'a2[2]'], pick: { kind: 'nodes', node: 'a2' } },
    tanh2: { labels: ['a2[0]', 'a2[1]', 'a2[2]'], pick: { kind: 'nodes', node: 'a2' } },
    z3: { labels: ['z3[0]'], pick: { kind: 'nodes', node: 'z3' } },
    σ: { labels: ['ŷ'], pick: { kind: 'scalar', field: 'yhat' } },
    ŷ: { labels: ['ŷ'], pick: { kind: 'scalar', field: 'yhat' } },
    L: { labels: ['L'], pick: { kind: 'scalar', field: 'loss' } },
  },
  weight: {
    W1: { labels: ['W1[0,0]', 'W1[0,1]', 'W1[1,0]', 'W1[1,1]', 'W1[2,0]', 'W1[2,1]'], from: 0, to: 6 },
    b1: { labels: ['b1[0]', 'b1[1]', 'b1[2]'], from: 6, to: 9 },
    W2: { labels: ['W2[0,0]', 'W2[0,1]', 'W2[0,2]', 'W2[1,0]', 'W2[1,1]', 'W2[1,2]', 'W2[2,0]', 'W2[2,1]', 'W2[2,2]'], from: 9, to: 18 },
    b2: { labels: ['b2[0]', 'b2[1]', 'b2[2]'], from: 18, to: 21 },
    W3: { labels: ['W3[0,0]', 'W3[0,1]', 'W3[0,2]'], from: 21, to: 24 },
    b3: { labels: ['b3[0]'], from: 24, to: 25 },
  },
  defaultSymbol: { x: 'x', z1: 'W1', a1: 'a1', z2: 'W2', a2: 'a2', z3: 'W3', yhat: 'ŷ', L: 'L', W: '∂L/∂W' },
}

/**
 * Урок 3 (D-52/D-53, константы апрува 04-01 Task 1 «г»): спираль двух
 * классов, сеть 2-(3-3)-1 tanh/tanh/sigmoid + BCE, lr = 0.3, стартовые веса
 * mulberry32(5)±0.25 буквальными константами. Сходимость по эмпирике:
 * loss ≤ 0.19 и acc ≥ 95% в окне 50–150 эпох (гейт в scenario.test.ts).
 */
export const SPIRAL_SCENARIO: ScenarioModel = {
  id: 'lesson-3-spiral',
  title: 'Урок 3 · Спираль: два класса',
  datasetLabel: '50 точек · 2 рукава',
  shapeLabel: '2-3-3-1',
  datasetMeta: { note: 'спираль TF: r = i/n·5 · t = 0.75·i/n·2π + ΔT · шум U(−1,1)·0.1 · сид 42' },
  net: [
    { inputs: 2, units: 3, activation: 'tanh' },
    { inputs: 3, units: 3, activation: 'tanh' },
    { inputs: 3, units: 1, activation: 'sigmoid' },
  ],
  loss: { kind: 'bce' },
  lr: 0.3,
  samples: spiralSamples(),
  startWeights: SPIRAL_START_WEIGHTS,
  ops: SPIRAL_OPS,
  render: {
    formula: [
      {
        phase: 'forward',
        tokens: [
          { kind: 'sym', sym: 'ŷ' },
          { kind: 'text', text: ' = ' },
          { kind: 'sym', sym: 'σ' },
          { kind: 'text', text: '(' },
          { kind: 'sym', sym: 'W3' },
          { kind: 'text', text: '·' },
          { kind: 'sym', sym: 'tanh2' },
          { kind: 'text', text: '(' },
          { kind: 'sym', sym: 'W2' },
          { kind: 'text', text: '·' },
          { kind: 'sym', sym: 'tanh1' },
          { kind: 'text', text: '(' },
          { kind: 'sym', sym: 'W1' },
          { kind: 'text', text: '·' },
          { kind: 'sym', sym: 'x' },
          { kind: 'text', text: ' + ' },
          { kind: 'sym', sym: 'b1' },
          { kind: 'text', text: ') + ' },
          { kind: 'sym', sym: 'b2' },
          { kind: 'text', text: ') + ' },
          { kind: 'sym', sym: 'b3' },
          { kind: 'text', text: ')' },
        ],
      },
      {
        phase: 'loss',
        tokens: [
          { kind: 'sym', sym: 'L' },
          { kind: 'text', text: ' = −[' },
          { kind: 'sym', sym: 'y' },
          { kind: 'text', text: '·ln ' },
          { kind: 'sym', sym: 'ŷ' },
          { kind: 'text', text: ' + (1−' },
          { kind: 'sym', sym: 'y' },
          { kind: 'text', text: ')·ln(1−' },
          { kind: 'sym', sym: 'ŷ' },
          { kind: 'text', text: ')]' },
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
    layerSymbols: [
      { z: 'z1', h: 'a1', w: 'W1', b: 'b1' },
      { z: 'z2', h: 'a2', w: 'W2', b: 'b2' },
      { z: 'z3', h: 'ŷ', w: 'W3', b: 'b3' },
    ],
    nodes: SPIRAL_NODES,
    edges: SPIRAL_EDGES,
    stepGroups: SPIRAL_STEP_GROUPS,
    segments: SPIRAL_SEGMENTS,
    frames: SPIRAL_FRAMES,
    series: SPIRAL_SERIES,
  },
}

