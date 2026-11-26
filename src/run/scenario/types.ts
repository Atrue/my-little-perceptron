/**
 * Типы сценария = декларативная модель (D-30; перенос из scenario.ts телом,
 * D-34): спек ScenarioModel — единственный источник топологии сети (net),
 * лосса, lr, датасета, стартовых весов, метаданных операций walkthrough
 * (формулы и нарративы RU) и рендер-меток (render: формула-строка, символы
 * слоёв, граф, звенья цепи, серии истории).
 */

import type { LayerSpec, Phase } from '../../tensor'

export interface ScenarioOpMeta {
  op: string
  layer: number
  phase: Phase
  formula: string
  narrative: string
  /** Шаг не предъявляется в ленте (D-64 п.5): loss-опа исполняется движком
   *  (лосс-чарт, экран эпохи, вердикт), но клика «Шаг» не требует — индикатор
   *  и лента проскакивают к следующей видимой опе. Индекс = walked-опа,
   *  адресация buildStepRecord не меняется. */
  hidden?: boolean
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

/** Токен формулы-строки: интерактивный символ или статический текст. */
export type FormulaToken = { kind: 'sym'; sym: string } | { kind: 'text'; text: string }

/** Сегмент формулы-строки с фазной окраской разделителей (D-26). */
export interface FormulaSeg {
  phase: 'forward' | 'loss' | 'update'
  tokens: readonly FormulaToken[]
}

/** Живое число узла графа: откуда рендер берёт значение/градиент (D-30). */
export type NodeBinding =
  | { kind: 'input'; index: number }
  | { kind: 'target' }
  | { kind: 'weight'; layer: number; index: number }
  | { kind: 'bias'; layer: number; index: number }
  /** Слот тензора сэмпла; step — гейт видимости (число доступно, когда
   *  операция шага исполнена в текущем сэмпле). */
  | { kind: 'tensor'; slot: 'zPre' | 'zPost' | 'h' | 'L'; layer: number; index: number; step?: number }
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
  /** Клик: drill-реф числа или выбор звена цепи (сегмент + символ). */
  click?: { drill: string } | { segment: string; symbol: string }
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
}

/** Звено цепи формулы-хребта: заголовок/формула/символы + геометрия группы. */
export interface RenderSegment {
  id: string
  /** Заголовок звена (RU, символ формулы первым). */
  title: string
  formula: string
  /** Символы формулы-строки, выбирающие это звено. */
  symbols: readonly string[]
  /** Живые числа панели звена. */
  numberSyms: readonly string[]
  /** Узлы группы звена на графе (подсветка выбора). */
  nodes: readonly string[]
  /** Точечные подмножества символа внутри звена (подсветка символа). */
  symbolNodes: Readonly<Record<string, readonly string[]>>
}

/** Откуда узловый ряд берёт числа записи истории. */
export type SeriesNodePick =
  | { kind: 'scalar'; field: 'y' | 'yhat' | 'loss' }
  | { kind: 'record'; field: 'x' }
  | { kind: 'nodes'; node: string }

/** Ряды истории звена: узловые (запись/узлы спека) и весовые (плоский срез). */
export interface RenderSeries {
  node: Readonly<Record<string, { labels: readonly string[]; pick: SeriesNodePick }>>
  weight: Readonly<Record<string, { labels: readonly string[]; from: number; to: number }>>
  /** Символ звена по умолчанию (выбор без символа). */
  defaultSymbol: Readonly<Record<string, string>>
}

/** Рендер-метки сценария (D-30): «часть полей вычисляется рендером». */
export interface ScenarioRender {
  /** Формула-строка: последовательность сегментов с интерактивными символами. */
  formula: readonly FormulaSeg[]
  /** Символы слоёв по индексу слоя (топология → подписи). */
  layerSymbols: readonly LayerSymbols[]
  /** Узлы вычислительного графа (топология + живые числа). */
  nodes: readonly RenderNode[]
  /** Рёбра графа. */
  edges: readonly RenderEdge[]
  /** Группы узлов ленты шагов (по индексу walked-опы). */
  stepGroups: readonly (readonly string[])[]
  /** Звенья цепи формулы-хребта. */
  segments: readonly RenderSegment[]
  /** Рамки-нейроны (2.1-03): контейнеры звеньев с коллапсом. */
  frames: readonly RenderFrame[]
  /** Ряды истории звена. */
  series: RenderSeries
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
  /** Датасет для режимов «Примеров» (D-60, план 04-05): линейные уроки —
   *  формула + диапазон, спираль — только описание генерации. target —
   *  символ целевой переменной в таблице «Примеров» (UI-SPEC: урок 2 —
   *  переменная плоскости «z»; нет — «y»). */
  datasetMeta?: { formula?: string; note: string; target?: string }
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
