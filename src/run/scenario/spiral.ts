/**
 * Урок 3 «Спираль: два класса» (D-52/D-53, фаза 4; план 4.1-10 — UAT
 * 2026-12-03 №7/№10, план 4.1-11 — UAT 2026-12-03 №8): честная классификация
 * 2-(3-3)-1 — два скрытых tanh-слоя по 3 нейрона, выход sigmoid+BCE. Данные
 * одного субъекта по образцу xor.ts (многослойный образец: граф циклами по
 * слоям, буквальные стартовые веса): 21 опа walkthrough (walk 6K+3 при K = 3 —
 * backward-опа слоя расщеплена на add-grad/matvec-grad, UAT №8), граф 70 узлов
 * (y и станция «∂» ∂L/∂ŷ на графе — D-64 п.5, единое правило A1; рамка «Лосс»
 * — шесть станций BCE-цепи с коллапсом в L — план 4.1-10). Звеньевого слоя нет —
 * формула-хребет удалён целиком (D-64 п.1, супрессия D-26): сегменты/серии/
 * формула-строка и звеньевые клики удалены, drill-клики узлов сохранены.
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

import { bB, dot, flow, gradB, inB, ten, wB } from './bindings'
import type { RenderEdge, RenderFrame, RenderNode, ScenarioModel, ScenarioOpMeta, ScenarioStepMeta, StepPhase } from './types'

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

/** Метаданные 21 операции walkthrough спирали (формулы/нарративы RU;
 *  backward-опа слоя — два шага: add-grad (биас) → matvec-grad (вес/вход),
 *  UAT 2026-12-03 №8). */
const SPIRAL_OPS: readonly ScenarioOpMeta[] = [
  {
    op: 'matvec',
    layer: 1,
    phase: 'forward',
    formula: 'z1 = W1 · x',
    narrative: 'Первый скрытый слой: каждый из трёх нейронов считает скалярное произведение своей строки W1 на вход x = (x₁, x₂) — координаты точки на плоскости. Символы слоёв (W1, b1…) в формулах кратки: на графе каждый вес подписан своим индексом (w1,1…).',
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
    formula: 'z2 = W2 · a1',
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
    formula: 'z3 = W3 · a2',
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
    formula: 'L = −[y · ln ŷ + (1 − y) · ln(1 − ŷ)]',
    narrative: 'Binary cross-entropy измеряет, насколько прогноз ŷ промахнулся относительно метки y ∈ {0, 1}. Именно это число будем уменьшать.',
  },
  {
    op: 'bce-grad',
    layer: 3,
    phase: 'backward',
    formula: '∂ŷ = −(y − ŷ)/(ŷ(1 − ŷ))',
    narrative: 'Старт backward-pass: насколько нужно сдвинуть ŷ, чтобы L уменьшился. Это производная BCE по прогнозу.',
  },
  {
    op: 'sigmoid-grad',
    layer: 3,
    phase: 'backward',
    formula: '∂z3 = ŷ(1 − ŷ) · ∂ŷ',
    narrative: 'Цепное правило: градиент протекает через σ обратно к z3 — локальная производная σ(z3) = ŷ(1−ŷ) стоит первой, входящий ∂ŷ заканчивает строку.',
  },
  {
    op: 'add-grad',
    layer: 3,
    phase: 'backward',
    formula: '∂b3 = ∂z3',
    narrative: 'Градиенты дошли до выходного слоя: восходящий градиент ∂z3 достаётся биасу b3 без изменений — сдвиг биаса сдвигает z3 на ту же величину.',
  },
  {
    op: 'matvec-grad',
    layer: 3,
    phase: 'backward',
    formula: '∂W3[j,i] = a2[i] · ∂z3[j]',
    formulas: ['∂W3[j,i] = a2[i] · ∂z3[j]', '∂a2 = W3ᵀ · ∂z3'],
    narrative: 'Градиент matvec-а выходного слоя: обе строки веера заканчиваются входящим ∂z3 (канон «локальная · входящий»); ∂a2 уходит вглубь сети.',
  },
  {
    op: 'tanh-grad',
    layer: 2,
    phase: 'backward',
    formula: '∂z2 = (1 − a2^2) · ∂a2',
    narrative: 'Через tanh второго слоя: локальная производная (1 − a2^2) стоит первой, входящий ∂a2 заканчивает строку.',
  },
  {
    op: 'add-grad',
    layer: 2,
    phase: 'backward',
    formula: '∂b2 = ∂z2',
    narrative: 'Биасы b2 второго скрытого слоя получают восходящий градиент ∂z2 без изменений — сдвиг биаса сдвигает свою компоненту z2 на ту же величину.',
  },
  {
    op: 'matvec-grad',
    layer: 2,
    phase: 'backward',
    formula: '∂W2[j,i] = a1[i] · ∂z2[j]',
    formulas: ['∂W2[j,i] = a1[i] · ∂z2[j]', '∂a1 = W2ᵀ · ∂z2'],
    narrative: 'Градиенты второго скрытого слоя по весам: обе строки заканчиваются входящим ∂z2; ∂a1 течёт к первому слою.',
  },
  {
    op: 'tanh-grad',
    layer: 1,
    phase: 'backward',
    formula: '∂z1 = (1 − a1^2) · ∂a1',
    narrative: 'Через tanh первого слоя: локальная производная (1 − a1^2) стоит первой, входящий ∂a1 заканчивает строку.',
  },
  {
    op: 'add-grad',
    layer: 1,
    phase: 'backward',
    formula: '∂b1 = ∂z1',
    narrative: 'Биасы b1 первого скрытого слоя получают восходящий градиент ∂z1 без изменений.',
  },
  {
    op: 'matvec-grad',
    layer: 1,
    phase: 'backward',
    formula: '∂W1[j,i] = x[i] · ∂z1[j]',
    formulas: ['∂W1[j,i] = x[i] · ∂z1[j]', '∂x = W1ᵀ · ∂z1'],
    narrative: 'Градиенты первого слоя по весам: обе строки заканчиваются входящим ∂z1. ∂x дальше не распространяется: x — вход, старт цепного правила.',
  },
  {
    op: 'sgd',
    layer: 0,
    phase: 'update',
    formula: 'W = W − η · ∂w1,1',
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
 * Узлы спирали (70; генерация циклами по слоям из спека — anti-pattern
 * ручных координатных таблиц, RESEARCH): 2 входа; скрытые слои — нейроны на
 * строках 0/4/8 (первый) и 1/5/9 (второй); выходной нейрон в строке 5.
 * b-узлы — в колонке своих «·», под ними; update вне графа; backward-опа
 * лосс-градиента — зеркало MSE-уроков (D-64 п.5, A1): узел-метка y под ŷ и
 * станция «∂» правее. Нотация меток — канон владельца (блок 2.4 re-ревью
 * 2026-12-15, план 4.1-14): элементные метки внутри рамок нейронов — те же,
 * что у линейных уроков (у каждого нейрона свои w1,1/w2,1…/b1 — различение
 * несёт рамка «Нейрон N»); z/a слоёв — z1,1/z2,3-стиль (слой,нейрон), 1-based
 * без скобок; ids/drill-рефы/биндинги не меняются. Клики op-станциям
 * возвращены (блок 2.2): «·»/«+» → реф z-результата (z1[j]/z2[j]/z3 по
 * словарю записи), tanh → реф a, σ → реф ŷ, «∂» → реф ∂L/∂ŷ. Подписи ∂ под
 * узлами именуются целью (gradLabel): op — явно (∂z1,1…/∂a1,1…/∂ŷ), value —
 * дефолт рендера «∂» + label.
 * Grad-биндинги — гейт волны ∂ по правилу прихода (канон владельца
 * 2026-12-18, планы 4.1-19/4.1-24 — «значение появляется на станции, куда
 * пришла волна»; цепочка 33 — приход ∂z на вертикаль отдельным шагом, НЕ
 * на веере): ŷ 16 (приход), σ 17 (sigmoid-grad), z3 18 (приход ∂z3),
 * «+»3 19 (∂z3 на станции, add3-grad), веер L3 («·»3/b3) 20, приход L3
 * (a2/W3) 21, tanh2 22 (СВОЙ tanh-grad шаг — план 4.1-28: на приходе веера
 * станция чистая, горит и считает только на своём шаге), z2 23 (приход
 * ∂z2), «+»2 24 (add2-grad), веер L2 («·»2/b2) 25, приход L2 (a1/W2) 26,
 * tanh1 27 (свой tanh-grad шаг — план 4.1-28), z1 28 (приход ∂z1), «+»1 29
 * (add1-grad), веер L1 («·»1/b1) 30, приход L1 (x/W1) 31; значение станции
 * «∂» — 15. Value-биндинги вертикалей — шаг ПРИХОДА forward (число z1,1
 * появляется на s3, а не молча на шаге «+» — суперседит появление на опе
 * слоя): z1 2, a1 4, z2 7, a2 9, z3 12, ŷ 14.
 */
const SPIRAL_NODES: readonly RenderNode[] = [
  { id: 'x[0]', kind: 'value', role: 'const', label: 'x1', col: 0, row: 3, value: inB(0), grad: inB(0, 31), click: { drill: 'x[0]' } },
  { id: 'x[1]', kind: 'value', role: 'const', label: 'x2', col: 0, row: 5, value: inB(1), grad: inB(1, 31), click: { drill: 'x[1]' } },
  ...BASE_ROWS.flatMap((base, j): RenderNode[] => [
    {
      id: W1_IDS[j * 2]!,
      kind: 'value',
      role: 'param',
      // элементная метка веса внутри рамки нейрона (вход 1, нейрон 1) —
      // различение нейронов несёт заголовок рамки «Нейрон N» (блок 2.4)
      label: 'w1,1',
      col: 1,
      row: base,
      value: wB(0, j * 2),
      grad: wB(0, j * 2, 31),
      click: { drill: W1_IDS[j * 2]! },
    },
    {
      id: W1_IDS[j * 2 + 1]!,
      kind: 'value',
      role: 'param',
      label: 'w2,1',
      col: 1,
      row: base + 1,
      value: wB(0, j * 2 + 1),
      grad: wB(0, j * 2 + 1, 31),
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
      grad: ten('zPost', 0, j, 30),
      gradLabel: `∂z1,${String(j + 1)}`,
      click: { drill: `z1[${String(j)}]` },
    },
    {
      id: B1_IDS[j]!,
      kind: 'value',
      role: 'param',
      label: 'b1',
      col: 2,
      row: base + 1,
      value: bB(0, j),
      grad: bB(0, j, 30),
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
      grad: ten('zPost', 0, j, 29),
      gradLabel: `∂z1,${String(j + 1)}`,
      click: { drill: `z1[${String(j)}]` },
    },
    { id: `z1[${String(j)}]`, kind: 'value', role: 'computed', label: `z1,${String(j + 1)}`, col: 4, row: base, value: ten('zPost', 0, j, 2), grad: ten('zPost', 0, j, 28) },
    {
      id: `op:tanh1[${String(j)}]`,
      kind: 'op',
      role: 'op',
      label: 'tanh',
      col: 5,
      row: base,
      value: ten('h', 0, j, 3),
      // grad-гейт — СВОЙ tanh-grad шаг (s28 = 0-based 27; канон владельца
      // 2026-12-18: станция горит и считает только на своём шаге — на приходе
      // веера L2 (s27) станция чистая, ∂a1 виден под a1-вертикалью)
      grad: ten('h', 0, j, 27),
      gradLabel: `∂a1,${String(j + 1)}`,
      click: { drill: `a1[${String(j)}]` },
    },
    { id: `a1[${String(j)}]`, kind: 'value', role: 'computed', label: `a1,${String(j + 1)}`, col: 6, row: base, value: ten('h', 0, j, 4), grad: ten('h', 0, j, 26), click: { drill: `a1[${String(j)}]` } },
  ]),
  ...BASE_ROWS.flatMap((base, j): RenderNode[] => [
    ...[0, 1, 2].map((m): RenderNode => ({
      id: W2_IDS[j * 3 + m]!,
      kind: 'value',
      role: 'param',
      // вход m+1 нейрона второго слоя; нейрон внутри своей рамки — «1»
      label: `w${String(m + 1)},1`,
      col: 7,
      row: base + m,
      value: wB(1, j * 3 + m),
      grad: wB(1, j * 3 + m, 26),
      click: { drill: W2_IDS[j * 3 + m]! },
    })),
    {
      id: `op:matvec2[${String(j)}]`,
      kind: 'op',
      role: 'op',
      label: '·',
      col: 8,
      row: base + 1,
      value: dot(1, j, 5),
      grad: ten('zPost', 1, j, 25),
      gradLabel: `∂z2,${String(j + 1)}`,
      click: { drill: `z2[${String(j)}]` },
    },
    {
      id: B2_IDS[j]!,
      kind: 'value',
      role: 'param',
      label: 'b1',
      col: 8,
      row: base + 2,
      value: bB(1, j),
      grad: bB(1, j, 25),
      click: { drill: B2_IDS[j]! },
    },
    {
      id: `op:add2[${String(j)}]`,
      kind: 'op',
      role: 'op',
      label: '+',
      col: 9,
      row: base + 1,
      value: ten('zPost', 1, j, 6),
      grad: ten('zPost', 1, j, 24),
      gradLabel: `∂z2,${String(j + 1)}`,
      click: { drill: `z2[${String(j)}]` },
    },
    { id: `z2[${String(j)}]`, kind: 'value', role: 'computed', label: `z2,${String(j + 1)}`, col: 10, row: base + 1, value: ten('zPost', 1, j, 7), grad: ten('zPost', 1, j, 23) },
    {
      id: `op:tanh2[${String(j)}]`,
      kind: 'op',
      role: 'op',
      label: 'tanh',
      col: 11,
      row: base + 1,
      value: ten('h', 1, j, 8),
      // grad-гейт — СВОЙ tanh-grad шаг (s23 = 0-based 22; канон владельца
      // 2026-12-18: станция горит и считает только на своём шаге — на приходе
      // веера L3 (s22) станция чистая, ∂a2 виден под a2-вертикалью)
      grad: ten('h', 1, j, 22),
      gradLabel: `∂a2,${String(j + 1)}`,
      click: { drill: `a2[${String(j)}]` },
    },
    { id: `a2[${String(j)}]`, kind: 'value', role: 'computed', label: `a2,${String(j + 1)}`, col: 12, row: base + 1, value: ten('h', 1, j, 9), grad: ten('h', 1, j, 21), click: { drill: `a2[${String(j)}]` } },
  ]),
  ...W3_IDS.map((id, m): RenderNode => ({
    id,
    kind: 'value',
    role: 'param',
    label: `w${String(m + 1)},1`,
    col: 13,
    row: m === 0 ? 3 : m === 1 ? 4 : 6,
    value: wB(2, m),
    grad: wB(2, m, 21),
    click: { drill: id },
  })),
  { id: 'op:matvec3', kind: 'op', role: 'op', label: '·', col: 14, row: 5, value: dot(2, 0, 10), grad: ten('zPost', 2, 0, 20), gradLabel: '∂z3,1', click: { drill: 'z3' } },
  { id: 'b3[0]', kind: 'value', role: 'param', label: 'b1', col: 14, row: 7, value: bB(2, 0), grad: bB(2, 0, 20), click: { drill: 'b3[0]' } },
  { id: 'op:add3', kind: 'op', role: 'op', label: '+', col: 15, row: 5, value: ten('zPost', 2, 0, 11), grad: ten('zPost', 2, 0, 19), gradLabel: '∂z3,1', click: { drill: 'z3' } },
  { id: 'z3', kind: 'value', role: 'computed', label: 'z3,1', col: 16, row: 5, value: ten('zPost', 2, 0, 12), grad: ten('zPost', 2, 0, 18) },
  { id: 'op:sigmoid', kind: 'op', role: 'op', label: 'σ', col: 17, row: 5, value: ten('h', 2, 0, 13), grad: ten('h', 2, 0, 17), gradLabel: '∂ŷ', click: { drill: 'ŷ' } },
  { id: 'ŷ', kind: 'value', role: 'computed', label: 'ŷ', col: 18, row: 5, value: ten('h', 2, 0, 14), grad: ten('h', 2, 0, 16), click: { drill: 'ŷ' } },
  { id: 'y', kind: 'value', role: 'const', label: 'y', col: 18, row: 7, value: { kind: 'target' }, click: { drill: 'y' } },
  // станция «∂» (∂L/∂ŷ, D-64 п.5) — единственный потребитель ŷ/y после
  // удаления рамки «Лосс» (re-ревью 2026-12-15); гейты — презентационные
  // шаги (канон владельца 2026-12-18, цепочка 33 — план 4.1-24): значение
  // «∂» на шаге 15 (клик «∂» — последний FORWARD-шаг, лосс молча), приход
  // на ŷ — 16
  { id: 'op:bce-grad', kind: 'op', role: 'op', label: '∂', col: 20, row: 7, value: gradB('h', 2, 0, 15), gradLabel: '∂ŷ', click: { drill: '∂L/∂ŷ' } },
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
  flow('ŷ', 'op:bce-grad'),
  flow('y', 'op:bce-grad'),
]

/**
 * Цепочка шагов сэмпла — каноническое правило прихода владельца (2026-12-18,
 * план 4.1-19; gap-цикл 4, направление A — план 4.1-24, схема 33 шагов
 * утверждена владельцем дословно): 33 клика. Forward 16 (слои 2-(3-3)-1;
 * станции слоя подсвечиваются вместе — одна матричная опа; после каждой
 * операции слоя волна ДОХОДИТ до вертикали значений отдельным приход-шагом —
 * z1 → a1 → z2 → a2 → z3,1 → ŷ; клик «∂» (s16) — ПОСЛЕДНИЙ FORWARD-шаг,
 * лосс молча (ops[9,10]) — значение L живёт в графике «Лосс»); hop (s17)
 * доставляет ∂L/∂ŷ на ŷ; backward 16 (однохопные группы UAT №8; приход ∂z —
 * на вертикали отдельным шагом ПОСЛЕ вычисляющей опы и ДО add-grad: s19 ∂z3,1
 * → s24 ∂z2 → s29 ∂z1; приходы вееров слоя — ∂W/∂a разом — s22/s27/s32);
 * update (s33). Приход вертикали = ОДИН шаг: все элементы вертикали в nodes
 * разом (уточнение владельца «по вертикали загораются сразу все значения»);
 * приход-шаги — hop-ы БЕЗ вызова движка (sum(ops) = walk.length = 21).
 * Веер = «·» + b ВМЕСТЕ — потребители градиента (канон владельца
 * 2026-12-18, re-приёмка cycle 5, план 4.1-30): anchor вееров s21/s26/s31 —
 * «·»-станция, lit — b-узлы своего слоя (зеркало s7 урока 1), рёбра
 * «·»→«+»-станция + b→«+»-станция (реверс до lit); «+»-grad шаги
 * (s20/s25/s30) горят только «+» — b до веера чист (без подсветки и ∂).
 * Рёбра: forward выводится из топологии (edgesInto — входящие станции,
 * анимация до lit-станции), backward — ЯВНЫЕ рёбра у КАЖДОГО шага (канон
 * детерминированности владельца 2026-12-18 — re-приёмка cycle 4 блок 1,
 * план 4.1-28: «анимация идёт до выделенного элемента… нужна
 * детерминированность везде» — ребро(а) шага соединяют lit-узел(ы) с
 * источником волны (группа предыдущего шага), реверс-анимация
 * (data-flow=backward) заканчивается НА lit, ни один сегмент не лежит «за»
 * выделенным; derive-правило edgesTouching (рёбра в обе стороны) удалено);
 * гейты биндингов — презентационные индексы (приходы forward 3/5/8/10/13/15,
 * backward 19/24/29; приходы вееров 22/27/32 — ТОЛЬКО value-узлы, станции
 * tanh чистые; станции горят/считают только на СВОЁМ шаге — tanh-grad
 * 23/28; числа вертикалей — на шаге прихода, на клик позже шага операции —
 * канон).
 */
type StepDef = {
  readonly ops: readonly number[]
  readonly phase: StepPhase
  readonly nodes: readonly string[]
  /**
   * Явные рёбра шага. Forward-шаги без поля выводятся из топологии
   * (edgesInto(nodes)); КАЖДЫЙ backward-шаг поле ОБЯЗАН нести (план 4.1-28:
   * рёбра «до выделенного элемента» — derive по backward-фазе удалён).
   */
  readonly edges?: readonly RenderEdge[]
  /** Оп-источник формулы/нарратива (hop: bce-grad); нет — последняя опа. */
  readonly sourceOp?: number
}

const edgesInto = (ids: readonly string[]): RenderEdge[] => SPIRAL_EDGES.filter((e) => ids.includes(e.to))

const SPIRAL_STEP_TABLE: readonly StepDef[] = [
  { ops: [0], phase: 'forward', nodes: ['op:matvec1[0]', 'op:matvec1[1]', 'op:matvec1[2]'] },
  { ops: [1], phase: 'forward', nodes: ['op:add1[0]', 'op:add1[1]', 'op:add1[2]'] },
  // приход z1: вертикаль разом (hop без оп; источник записи — add слоя)
  { ops: [], phase: 'forward', nodes: ['z1[0]', 'z1[1]', 'z1[2]'], edges: edgesInto(['z1[0]', 'z1[1]', 'z1[2]']), sourceOp: 1 },
  { ops: [2], phase: 'forward', nodes: ['op:tanh1[0]', 'op:tanh1[1]', 'op:tanh1[2]'] },
  // приход a1
  { ops: [], phase: 'forward', nodes: ['a1[0]', 'a1[1]', 'a1[2]'], edges: edgesInto(['a1[0]', 'a1[1]', 'a1[2]']), sourceOp: 2 },
  { ops: [3], phase: 'forward', nodes: ['op:matvec2[0]', 'op:matvec2[1]', 'op:matvec2[2]'] },
  { ops: [4], phase: 'forward', nodes: ['op:add2[0]', 'op:add2[1]', 'op:add2[2]'] },
  // приход z2
  { ops: [], phase: 'forward', nodes: ['z2[0]', 'z2[1]', 'z2[2]'], edges: edgesInto(['z2[0]', 'z2[1]', 'z2[2]']), sourceOp: 4 },
  { ops: [5], phase: 'forward', nodes: ['op:tanh2[0]', 'op:tanh2[1]', 'op:tanh2[2]'] },
  // приход a2
  { ops: [], phase: 'forward', nodes: ['a2[0]', 'a2[1]', 'a2[2]'], edges: edgesInto(['a2[0]', 'a2[1]', 'a2[2]']), sourceOp: 5 },
  { ops: [6], phase: 'forward', nodes: ['op:matvec3'] },
  { ops: [7], phase: 'forward', nodes: ['op:add3'] },
  // приход z3,1
  { ops: [], phase: 'forward', nodes: ['z3'], edges: edgesInto(['z3']), sourceOp: 7 },
  { ops: [8], phase: 'forward', nodes: ['op:sigmoid'] },
  // приход ŷ (зеркало copy('ŷ') урока 1: σ уже посчитала, число — на станции прихода)
  { ops: [], phase: 'forward', nodes: ['ŷ'], edges: edgesInto(['ŷ']), sourceOp: 8 },
  // «∂» — ПОСЛЕДНИЙ FORWARD-шаг (канон владельца 2026-12-18): лосс молча в
  // клике; backward начинается с прихода ∂ŷ на ŷ (следующий шаг)
  { ops: [9, 10], phase: 'forward', nodes: ['op:bce-grad'] },
  // ---- backward (план 4.1-28 — канон детерминированности владельца
  // 2026-12-18): КАЖДЫЙ шаг несёт ЯВНЫЕ рёбра «до выделенного элемента» —
  // ребро(а) соединяют lit-узел(ы) с источником волны (группа предыдущего
  // шага), реверс-анимация заканчивается НА lit, ничего «за» ним
  { ops: [], phase: 'backward', nodes: ['ŷ'], edges: [flow('ŷ', 'op:bce-grad')], sourceOp: 10 },
  // σ-grad: волна от ŷ к lit σ (ребро σ→ŷ, реверс — до σ)
  { ops: [11], phase: 'backward', nodes: ['op:sigmoid'], edges: [flow('op:sigmoid', 'ŷ')] },
  // приход ∂z3,1 на z3 (после sigmoid-grad, ДО add3-grad — значение не обгоняет
  // волну); ребро z3→σ: реверс идёт от σ до lit z3, «за» z3 не продолжается
  { ops: [], phase: 'backward', nodes: ['z3'], edges: [flow('z3', 'op:sigmoid')], sourceOp: 11 },
  // «+»3-grad: волна от z3 (b3 не lit — его сторона не анимируется)
  { ops: [12], phase: 'backward', nodes: ['op:add3'], edges: [flow('op:add3', 'z3')] },
  // веер L3: волна от «+»3 — веер = «·» + b3 ВМЕСТЕ (потребители градиента;
  // канон владельца 2026-12-18 — re-приёмка cycle 5, план 4.1-30): зеркало
  // s7 урока 1 — anchor «·», lit b3, рёбра «·»→«+» и b→«+» (реверс до lit)
  {
    ops: [13],
    phase: 'backward',
    nodes: ['op:matvec3', 'b3[0]'],
    edges: [flow('op:matvec3', 'op:add3'), flow('b3[0]', 'op:add3')],
  },
  // arrival L3: ∂W3 под весами, ∂a2 под активациями (волна пришла в слой —
  // значения отдельным шагом, как ∂w₁,₁/∂x урока 1). ТОЛЬКО value-узлы:
  // станции tanh2 не горят и не посчитаны на приходе (их шаг — s23; вердикт
  // владельца 2026-12-18). Веерные рёбра W3/a2→«·»3 анимируются реверсом —
  // конец на W3/a2
  {
    ops: [],
    phase: 'backward',
    nodes: [...W3_IDS, 'a2[0]', 'a2[1]', 'a2[2]'],
    edges: edgesInto(['op:matvec3']),
    sourceOp: 13,
  },
  // tanh2-grad: станции горят и считают — рёбра tanh2→a2 (реверс до lit tanh2)
  {
    ops: [14],
    phase: 'backward',
    nodes: ['op:tanh2[0]', 'op:tanh2[1]', 'op:tanh2[2]'],
    edges: [flow('op:tanh2[0]', 'a2[0]'), flow('op:tanh2[1]', 'a2[1]'), flow('op:tanh2[2]', 'a2[2]')],
  },
  // приход ∂z2 на z2-вертикаль (после tanh2-grad, ДО add2-grad); рёбра
  // z2→tanh2 — реверс от станции до lit z2
  {
    ops: [],
    phase: 'backward',
    nodes: ['z2[0]', 'z2[1]', 'z2[2]'],
    edges: [flow('z2[0]', 'op:tanh2[0]'), flow('z2[1]', 'op:tanh2[1]'), flow('z2[2]', 'op:tanh2[2]')],
    sourceOp: 14,
  },
  // «+»2-grad: волна от z2
  {
    ops: [15],
    phase: 'backward',
    nodes: ['op:add2[0]', 'op:add2[1]', 'op:add2[2]'],
    edges: [flow('op:add2[0]', 'z2[0]'), flow('op:add2[1]', 'z2[1]'), flow('op:add2[2]', 'z2[2]')],
  },
  // веер L2: волна от «+»2 — веер = «·» + b2 (канон cycle 6, план 4.1-30):
  // по каждому нейрону рёбра «·»→«+» и b→«+» (реверс до lit «·»/b2)
  {
    ops: [16],
    phase: 'backward',
    nodes: ['op:matvec2[0]', 'op:matvec2[1]', 'op:matvec2[2]', 'b2[0]', 'b2[1]', 'b2[2]'],
    edges: [
      flow('op:matvec2[0]', 'op:add2[0]'),
      flow('op:matvec2[1]', 'op:add2[1]'),
      flow('op:matvec2[2]', 'op:add2[2]'),
      flow('b2[0]', 'op:add2[0]'),
      flow('b2[1]', 'op:add2[1]'),
      flow('b2[2]', 'op:add2[2]'),
    ],
  },
  // arrival L2: ∂W2 под весами, ∂a1 под активациями — только value-узлы
  // (tanh1 — свой шаг s28); веерные рёбра W2/a1→«·»2
  {
    ops: [],
    phase: 'backward',
    nodes: [...W2_IDS, 'a1[0]', 'a1[1]', 'a1[2]'],
    edges: edgesInto(['op:matvec2[0]', 'op:matvec2[1]', 'op:matvec2[2]']),
    sourceOp: 16,
  },
  // tanh1-grad: станции горят и считают — рёбра tanh1→a1
  {
    ops: [17],
    phase: 'backward',
    nodes: ['op:tanh1[0]', 'op:tanh1[1]', 'op:tanh1[2]'],
    edges: [flow('op:tanh1[0]', 'a1[0]'), flow('op:tanh1[1]', 'a1[1]'), flow('op:tanh1[2]', 'a1[2]')],
  },
  // приход ∂z1 на z1-вертикаль (после tanh1-grad, ДО add1-grad); рёбра z1→tanh1
  {
    ops: [],
    phase: 'backward',
    nodes: ['z1[0]', 'z1[1]', 'z1[2]'],
    edges: [flow('z1[0]', 'op:tanh1[0]'), flow('z1[1]', 'op:tanh1[1]'), flow('z1[2]', 'op:tanh1[2]')],
    sourceOp: 17,
  },
  // «+»1-grad: волна от z1
  {
    ops: [18],
    phase: 'backward',
    nodes: ['op:add1[0]', 'op:add1[1]', 'op:add1[2]'],
    edges: [flow('op:add1[0]', 'z1[0]'), flow('op:add1[1]', 'z1[1]'), flow('op:add1[2]', 'z1[2]')],
  },
  // веер L1: волна от «+»1 — веер = «·» + b1 (канон cycle 6, план 4.1-30):
  // по каждому нейрону рёбра «·»→«+» и b→«+» (реверс до lit «·»/b1)
  {
    ops: [19],
    phase: 'backward',
    nodes: ['op:matvec1[0]', 'op:matvec1[1]', 'op:matvec1[2]', 'b1[0]', 'b1[1]', 'b1[2]'],
    edges: [
      flow('op:matvec1[0]', 'op:add1[0]'),
      flow('op:matvec1[1]', 'op:add1[1]'),
      flow('op:matvec1[2]', 'op:add1[2]'),
      flow('b1[0]', 'op:add1[0]'),
      flow('b1[1]', 'op:add1[1]'),
      flow('b1[2]', 'op:add1[2]'),
    ],
  },
  // arrival L1: ∂W1 под весами, ∂x под входами (у входов tanh-аналога нет —
  // входы = листья, как x урока 1; дальше волна не идёт); веерные рёбра
  // W1/x→«·»1
  {
    ops: [],
    phase: 'backward',
    nodes: [...W1_IDS, 'x[0]', 'x[1]'],
    edges: edgesInto(['op:matvec1[0]', 'op:matvec1[1]', 'op:matvec1[2]']),
    sourceOp: 19,
  },
  { ops: [20], phase: 'update', nodes: [...ALL_PARAMS], edges: [] },
]

/** Индекс шага презентации, исполняющего walked-опу (SPIRAL_STEP_TABLE,
 *  0-based): живой z рамки-нейрона гейтится шагом её add — литералы 4/7
 *  устарели после перестройки цепочки 33 (слоты держали приходы a1/z2 —
 *  drill свёрнутой рамки выбирал чужую запись, ревью CodeRabbit PR #5).
 *  Нет такого шага — ошибка: цепочка и опы разъехались. */
function stepIndexForOp(op: number): number {
  const idx = SPIRAL_STEP_TABLE.findIndex((s) => s.ops.includes(op))
  if (idx < 0) throw new Error(`stepIndexForOp: в цепочке нет шага для опы ${String(op)}`)
  return idx
}

const SPIRAL_STEPS: readonly ScenarioStepMeta[] = SPIRAL_STEP_TABLE.map((d, i): ScenarioStepMeta => {
  const source = d.sourceOp ?? d.ops[d.ops.length - 1]!
  // derive только для forward (входящие станции — анимация до lit); backward
  // без явных рёбер — гейт класса ошибки (план 4.1-28), пусто = баг таблицы
  const derived = d.edges ?? (d.phase === 'forward' ? edgesInto(d.nodes) : [])
  return {
    id: `s${String(i + 1)}`,
    ops: d.ops,
    phase: d.phase,
    anchor: d.nodes[0]!,
    lit: d.nodes.slice(1),
    edges: derived,
    formula: SPIRAL_OPS[source]!.formula,
    formulas: SPIRAL_OPS[source]!.formulas ?? [SPIRAL_OPS[source]!.formula],
    narrative: SPIRAL_OPS[source]!.narrative,
  }
})

/**
 * Рамки-нейроны спирали (2.1-03, семантика ревью UAT 2026-11-17): 3 + 3
 * скрытых + выходной; члены — внутренние веса и вычисления нейрона
 * (параметры W/b + «·»/«+»); z/a, tanh, z3/σ/ŷ — последующие вычисления —
 * вне рамок. Коллапс-блок несёт живое z своего нейрона. (Рамка «Лосс»
 * удалена — re-ревью 2026-12-15, лосс не отображается на графе.)
 */
const SPIRAL_FRAMES: readonly RenderFrame[] = [
  ...BASE_ROWS.map((_, j): RenderFrame => ({
    id: `n${String(j + 1)}`,
    title: `Нейрон ${String(j + 1)}`,
    nodes: [W1_IDS[j * 2]!, W1_IDS[j * 2 + 1]!, B1_IDS[j]!, `op:matvec1[${String(j)}]`, `op:add1[${String(j)}]`],
    output: ten('zPost', 0, j, stepIndexForOp(1)),
    drill: `z1[${String(j)}]`,
  })),
  ...BASE_ROWS.map((_, j): RenderFrame => ({
    id: `n${String(j + 4)}`,
    title: `Нейрон ${String(j + 4)}`,
    nodes: [W2_IDS[j * 3]!, W2_IDS[j * 3 + 1]!, W2_IDS[j * 3 + 2]!, B2_IDS[j]!, `op:matvec2[${String(j)}]`, `op:add2[${String(j)}]`],
    output: ten('zPost', 1, j, stepIndexForOp(4)),
    drill: `z2[${String(j)}]`,
  })),
  {
    id: 'n7',
    title: 'Нейрон 7',
    nodes: [...W3_IDS, 'b3[0]', 'op:matvec3', 'op:add3'],
    output: ten('zPost', 2, 0, stepIndexForOp(7)),
    drill: 'z3',
  },
]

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
    layerSymbols: [
      { z: 'z1', h: 'a1', w: 'W1', b: 'b1' },
      { z: 'z2', h: 'a2', w: 'W2', b: 'b2' },
      { z: 'z3', h: 'ŷ', w: 'W3', b: 'b3' },
    ],
    nodes: SPIRAL_NODES,
    edges: SPIRAL_EDGES,
    steps: SPIRAL_STEPS,
    frames: SPIRAL_FRAMES,
  },
}

