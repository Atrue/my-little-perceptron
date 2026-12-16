/**
 * Типы сценария = декларативная модель (D-30; перенос из scenario.ts телом,
 * D-34): спек ScenarioModel — единственный источник топологии сети (net),
 * лосса, lr, датасета, стартовых весов, метаданных операций walkthrough
 * (формулы и нарративы RU) и рендер-меток (render: символы слоёв, граф,
 * рамки-нейроны). Звеньевого слоя нет — формула-хребет удалён целиком
 * (D-64 п.1, супрессия D-26): звеньевые типы удалены; клик по узлу —
 * только drill.
 */

import type { LayerSpec, Phase } from '../../tensor'

export interface ScenarioOpMeta {
  op: string
  layer: number
  phase: Phase
  formula: string
  narrative: string
  // Лосс-шаг предъявляется лентой и индикатором как полноценный шаг
  // forward-pass «до L» (gap-цикл UAT 2026-12-03 №7 — решение владельца,
  // развивающее п.5 D-64): флаг скрытия шага (hidden) удалён вместе с
  // механизмом — фильтром ленты, каскадом advance и nextVisibleIndex.
}

/** Рендер-метки слоя (D-30): символы z/h/w/b для формул, панелей и графа. */
export interface LayerSymbols {
  /** Пребиас-значение слоя (z1/z2) и его производные (∂L/∂z1). */
  z: string
  /** Активация слоя (a1 — скрытый, ŷ — выходной). */
  h: string
  /** Матрица весов слоя (W1/W2). */
  w: string
  /** Биас слоя (b1/b2). */
  b: string
}

/** Живое число узла графа: откуда рендер берёт значение/градиент (D-30). */
export type NodeBinding =
  | { kind: 'input'; index: number; step?: number }
  | { kind: 'target' }
  | { kind: 'weight'; layer: number; index: number; step?: number }
  | { kind: 'bias'; layer: number; index: number; step?: number }
  /** Слот тензора сэмпла; step — гейт видимости (число доступно, когда
   *  операция шага исполнена в текущем сэмпле). */
  | { kind: 'tensor'; slot: 'zPre' | 'zPost' | 'h' | 'L'; layer: number; index: number; step?: number }
  /** Значение узла = градиент тензора слота (∂L/∂·; станция «∂» несёт
   *  ∂L/∂ŷ — D-64 п.5). Гейт видимости — как у 'tensor':
   *  run.sampleOpValues[step] — число появляется после исполненной
   *  backward-опы шага; до неё — «н/д». */
  | { kind: 'grad'; slot: 'zPre' | 'zPost' | 'h' | 'L'; layer: number; index: number; step?: number }
  /** Скалярное произведение строки живых весов на вход слоя (W·x live-весов). */
  | { kind: 'dot'; layer: number; row: number; step: number }

export type RenderNodeKind = 'value' | 'op'
export type RenderNodeRole = 'const' | 'param' | 'computed' | 'op'

/** Узел вычислительного графа: топология + геометрия + живые числа. */
export interface RenderNode {
  id: string
  kind: RenderNodeKind
  role: RenderNodeRole
  /** Display-подпись (z1[0] рендерится с субскриптом); для операций — глиф. */
  label: string
  /** Ранг-колонка топологической глубины (0 = входы/параметры). */
  col: number
  /** Строка раскладки (детерминированная таблица). */
  row: number
  /** Живое значение узла (нет — «н/д» всегда). */
  value?: NodeBinding
  /** Градиент ∂L/∂· (нет — не показывается). */
  grad?: NodeBinding
  /** Клик: drill-реф числа (панель операции; звеньевой клик удалён — D-64 п.1). */
  click?: { drill: string }
}

/**
 * Ребро графа: операнд → операция / операция → операция (2.1-01: результат
 * matvec не порождает звено-пересадку; update-рёбер нет — станция вне графа).
 */
export interface RenderEdge {
  from: string
  to: string
}

/**
 * Рамка-нейрон (2.1-03, фикс 4; ревизия ревью UAT 2026-11-17): контейнер
 * внутренних весов и вычислений нейрона — параметры (w, b) и операции
 * взвешенной суммы («·», «+») — с названием и полупрозрачным фоном;
 * последующие вычисления (z, a1, ŷ), активации и входы — вне рамки.
 * Двойной клик/Enter сворачивает содержимое в один квадратный блок-нейрон
 * (живое z — выход взвешенной суммы), повторный — раскрывает.
 */
export interface RenderFrame {
  id: string
  /** RU-заголовок рамки («Нейрон 1»). */
  title: string
  /** Узлы-члены рамки: параметры + «·»/«+» (скрываются при коллапсе). */
  nodes: readonly string[]
  /** Живое выходное значение взвешенной суммы z (коллапс-блок, station-value). */
  output: NodeBinding
  /** Drill-реф выходного значения (клик по коллапс-блоку). */
  drill: string
  /** Метка коллапс-блока рамки («L» у рамки лосса — UAT 2026-12-03 №10);
   *  нет — прежнее поведение (в блоке — id рамки). */
  blockLabel?: string
}

/**
 * Фаза предъявляемого шага (ревью владельца 2026-12-15, блок 1): ровно три —
 * forward → backward → update. Лосс исполняется молча внутри клика «∂» и
 * никогда не презентуется (engine-тип Phase в src/tensor шире — 'loss'
 * остаётся фазой walked-опы, но предъявляемых шагов с ней нет).
 */
export type StepPhase = 'forward' | 'backward' | 'update'

/**
 * Шаг презентации — «вызов в описании модели» (ревью владельца 2026-12-15,
 * блок 1): один клик «Шаг» = один переход на графе — анимация одного хопа,
 * подсветка станций шага, значения появляются только на узлах, до которых
 * волна дошла (гейты биндингов — индекс шага). Детерминированная цепочка
 * вместо «клик = опа движка». ops — индексы walked-оп, исполняемых кликом
 * ([] у hop-шагов — движок не вызывается, значение приходит с предыдущего
 * шага); anchor — станция-гало (halo); lit — прочие подсвеченные станции
 * шага (послойные группы спирали, параметры update); edges — рёбра хопа
 * (явные, id совпадают с рёбрами графа — подсветка матчит по id).
 */
export interface ScenarioStepMeta {
  id: string
  ops: readonly number[]
  phase: StepPhase
  anchor: string
  lit: readonly string[]
  edges: readonly RenderEdge[]
  formula: string
  narrative: string
}

/** Рендер-метки сценария (D-30): «часть полей вычисляется рендером». */
export interface ScenarioRender {
  /** Символы слоёв по индексу слоя (топология → подписи). */
  layerSymbols: readonly LayerSymbols[]
  /** Узлы вычислительного графа (топология + живые числа). */
  nodes: readonly RenderNode[]
  /** Рёбра графа. */
  edges: readonly RenderEdge[]
  /** Цепочка шагов сэмпла (модель-цепочка): длина = кликов «Шаг» на сэмпл.
   *  Сумма ops[] по цепочке = walk.length (гейт полноты покрытия). */
  steps: readonly ScenarioStepMeta[]
  /** Рамки-нейроны (2.1-03): контейнеры звеньев с коллапсом. */
  frames: readonly RenderFrame[]
}

export interface ScenarioModel {
  /** Слаг урока пути /lesson-N-slug — литеральный union «ровно трёх»
   *  (url.ts: LESSON_SLUGS; D-54). Слаг и спек приходят вместе: кортеж
   *  принимается только со спеком в реестре (инвариант round-trip
   *  url.test.ts). */
  id: 'lesson-1-line' | 'lesson-2-plane' | 'lesson-3-spiral'
  /** RU-заголовок урока — шапка приложения (RU-first, строки в данных спека). */
  title: string
  /** RU-метка датасета — карточка «Примеры» («10 точек: y = 2x + 10»). */
  datasetLabel: string
  /** Каноническая метка архитектуры урока (D-53/D-57: «1-1-1»/«2-2-1»/
   *  «2-3-3-1» — вход-скрытый-выход из описания библиотеки, не механическая
   *  производная net: линейные уроки однослойны и нейрон совпадает с выходом).
   *  Моно-мета пункта меню переключателя; нет — fallback netShapeOf. */
  shapeLabel?: string
  /** Символ целевой переменной таблицы «Примеров» и осей scatter-карточки
   *  (UI-SPEC: урок 2 — переменная плоскости «z»; нет — «y»). Описание
   *  датасета удалено (замечание владельца UAT 2026-12-03 №4: формула —
   *  в названии урока, строка под шапкой «Примеров» умерла вместе с
   *  последним потребителем — конвенция D-38). */
  datasetMeta?: { target?: string }
  /** Декларативная структура сети — источник топологии. */
  net: readonly LayerSpec[]
  /** Модель + функция потерь в одном объекте (D-30; mse — D-51). */
  loss: { kind: 'bce' | 'mse' }
  lr: number
  samples: readonly { x: readonly number[]; y: number }[]
  /** Стартовые веса по слоям: ключи `w1`/`b1`… — 1-based номер слоя. */
  startWeights: Readonly<Record<string, number[][] | number[]>>
  /** Метаданы операций walkthrough: формулы/нарративы RU (длина = walked-опы). */
  ops: readonly ScenarioOpMeta[]
  /** Рендер-метки. */
  render: ScenarioRender
}
