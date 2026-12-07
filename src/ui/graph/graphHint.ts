/**
 * Живые числа узлов графа (2.1-02, фикс 2): значение/градиент по биндингам
 * спека (D-30) + tier-1 HintData для NumberHint на узлах-звеньях — портал
 * рендерит тултип ПОВЕРХ SVG графа. Чистый модуль без React
 * (fast-refresh-safe); биндинги — те же, что питают станции рендера
 * (инвариант «граф = drill-down = движок»). Lookup render-узлов — ЯВНЫЙ
 * аргумент (ScenarioTables.renderNodeById таблиц урока, 04-08): модульной
 * таблицы урока открытия больше нет — смена урока меняет и биндинги.
 * ∂ под узлом — с хопа волны, не раньше (UAT 2026-12-03 №8): step биндинга
 * гейтит видимость градиента шагом исполненной backward-опы.
 */

import { run } from '../../run/run'
import type { NodeBinding, RenderNode } from '../../run/scenario'
import { expandScalar, type Operand, type SampleCursor, type Tensor, type Value } from '../../tensor'
import type { HintData } from '../numbers/hint'

/** Render-узлы одного урока по id графа (биндинги живых чисел и клика). */
export type RenderNodeLookup = ReadonlyMap<string, RenderNode>

export function renderNodeOf(nodes: RenderNodeLookup, id: string): RenderNode | undefined {
  return nodes.get(id)
}

/** Тензор слота сэмпла по биндингу (zPre/zPost/h по слою; L — скаляр лосса).
 *  Кейс 'grad' читает тот же слот — значение узла = t.grad тензора (D-64 п.5). */
function tensorOf(cursor: SampleCursor, b: NodeBinding): Tensor | null | undefined {
  if (b.kind !== 'tensor' && b.kind !== 'grad') return undefined
  return b.slot === 'L' ? cursor.tensors.L : cursor.tensors[b.slot][b.layer]
}

/**
 * Плоский список станций лосса из корня expander-цепи (UAT 2026-12-03 №10):
 * обход root → parents в пост-порядке с дедупликацией (общие подузлы —
 * как (ŷ−y) в квадрате — считаются один раз), значения — .data узлов Value.
 * Листья (операнды ŷ/y и единичная константа) станциями не считаются, как и
 * вспомогательные единичные дополнения «1−y»/«1−ŷ» ('-'-узлы с листом-единицей
 * «1» — они готовят операнды ln, станций графа не порождают). Порядок
 * зафиксирован контрактом биндинга: mse → [ŷ−y, L]; bce → [ln ŷ, y·ln ŷ,
 * ln(1−ŷ), (1−y)·ln(1−ŷ), сумма, L].
 */
function lossChainList(root: Value): readonly number[] {
  const out: number[] = []
  const seen = new Set<Value>()
  const visit = (v: Value): void => {
    if (seen.has(v)) return
    seen.add(v)
    for (const p of v.parents) visit(p)
    if (v.parents.length === 0) return
    if (v.op === '-' && v.parents.some((p) => p.parents.length === 0 && p.label === '1')) return
    out.push(v.data)
  }
  visit(root)
  return out
}

/** Однослотный кэш цепи лосса на активный курсор (T-4.1-06): после лосс-опы
 *  числа сэмпла не меняются (backward мутирует только .grad, sgd — веса
 *  модели), повторные рендеры шага не пересчитывают цепь; смена сэмпла или
 *  урока = другой курсор = честная перестройка. Слот один — модульное мемо
 *  не растёт (S3 сценарий-гейта: таблицы/производные живут с уроком). */
let lossChainCache: { readonly cursor: SampleCursor; readonly list: readonly number[] } | null = null

/** Цепь лосса курсора через expandScalar (инвариант «drill-down = движок»):
 *  операнды — живые ŷ (h выходного слоя) и y курсора; вид раскрытия — по
 *  loss.kind спека. Строится один раз на курсор, при первом station-рендере. */
function lossChainOf(cursor: SampleCursor, kind: 'bce' | 'mse', pSym: string): readonly number[] {
  if (lossChainCache !== null && lossChainCache.cursor === cursor) return lossChainCache.list
  const K = cursor.tensors.h.length
  const p: Operand = { sym: pSym, get: () => Array.from(cursor.tensors.h[K - 1]!.data) }
  const t: Operand = { sym: 'y', get: () => Array.from(cursor.y.data) }
  const root = expandScalar(kind === 'mse' ? { kind: 'mse', p, t } : { kind: 'bce', p, t }).root
  const list = lossChainList(root)
  lossChainCache = { cursor, list }
  return list
}

/** Живое значение по биндингу (гейт: число доступно, когда операция шага
 *  исполнена в текущем сэмпле — done[step] !== undefined). */
export function bindingValue(b: NodeBinding): number | undefined {
  const cursor = run.activeCursor
  switch (b.kind) {
    case 'input':
      return cursor.x.data[b.index]
    case 'target':
      return cursor.y.data[0]
    case 'weight':
      return run.model.weights[b.layer]!.data[b.index]
    case 'bias':
      return run.model.biases[b.layer]!.data[b.index]
    case 'tensor': {
      if (b.step !== undefined && run.sampleOpValues[b.step] === undefined) return undefined
      const t = tensorOf(cursor, b)
      return t === null || t === undefined ? undefined : t.data[b.index]
    }
    case 'grad': {
      if (b.step !== undefined && run.sampleOpValues[b.step] === undefined) return undefined
      const t = tensorOf(cursor, b)
      return t === null || t === undefined || t.grad === null ? undefined : t.grad[b.index]
    }
    case 'dot': {
      if (run.sampleOpValues[b.step] === undefined) return undefined
      const src: Tensor | null = b.layer === 0 ? cursor.x : cursor.tensors.h[b.layer - 1] ?? null
      if (src === null) return undefined
      const w = run.model.weights[b.layer]!
      const cols = src.data.length
      let acc = 0
      for (let i = 0; i < cols; i++) acc += w.data[b.row * cols + i]! * src.data[i]!
      return acc
    }
    case 'lossChain': {
      if (run.sampleOpValues[b.step] === undefined) return undefined
      const spec = run.scenario
      const list = lossChainOf(cursor, spec.loss.kind, spec.render.layerSymbols[spec.net.length - 1]!.h)
      return list[b.index]
    }
  }
}

/** Градиент ∂L/∂· по биндингу — после соответствующей backward-опы; иначе
 *  undefined. Гейт волны (UAT 2026-12-03 №8): для биндингов со step — ранний
 *  undefined, пока шаг хопа не исполнен в текущем сэмпле (run.sampleOpValues
 *  — тот же паттерн, что bindingValue): ∂ под узлом появляется ровно шагом
 *  своей backward-опы, не раньше. */
export function bindingGrad(b: NodeBinding): number | undefined {
  const cursor = run.activeCursor
  const gated = (step: number | undefined): boolean => step !== undefined && run.sampleOpValues[step] === undefined
  const g = (t: Tensor | null | undefined, i: number): number | undefined =>
    t === null || t === undefined || t.grad === null ? undefined : t.grad[i]
  switch (b.kind) {
    case 'input':
      if (gated(b.step)) return undefined
      return g(cursor.x, b.index)
    case 'target':
      return undefined
    case 'weight':
      if (gated(b.step)) return undefined
      return g(run.model.weights[b.layer]!, b.index)
    case 'bias':
      if (gated(b.step)) return undefined
      return g(run.model.biases[b.layer]!, b.index)
    case 'tensor':
      if (gated(b.step)) return undefined
      return g(tensorOf(cursor, b), b.index)
    /** Значение узла «∂» — уже градиент (∂L/∂ŷ); ∂-текста под станцией нет. */
    case 'grad':
      return undefined
    case 'dot':
      if (gated(b.step)) return undefined
      return g(b.layer === 0 ? cursor.tensors.zPost[0] : cursor.tensors.zPost[b.layer], b.row)
    /** Значение узла lossChain — чистое значение станции из цепи лосса;
     *  ∂-текста под станцией нет (градиент несёт станция «∂»). */
    case 'lossChain':
      return undefined
  }
}

/** Живое значение звена (число доступно, когда операция исполнена). */
export function nodeValue(nodes: RenderNodeLookup, id: string): number | undefined {
  const rn = nodes.get(id)
  return rn?.value === undefined ? undefined : bindingValue(rn.value)
}

/** Градиент звена (∂L/∂·) — после соответствующей backward-опы; иначе undefined. */
export function nodeGrad(nodes: RenderNodeLookup, id: string): number | undefined {
  const rn = nodes.get(id)
  return rn?.grad === undefined ? undefined : bindingGrad(rn.grad)
}

/**
 * Tier-1 подсказка узла-звена (NumberHint): метка + живое значение +
 * градиент при наличии. Разрешена узлам kind 'value' и op-станциям С
 * value-биндингом (станция «∂» несёт ∂L/∂ŷ — D-64 п.5; formula = null —
 * тултип из живых чисел, без хардкода формулы). null — данных нет (н/д)
 * или узел не число (op без value-биндинга).
 */
export function nodeHint(nodes: RenderNodeLookup, id: string): HintData | null {
  const rn = nodes.get(id)
  if (rn === undefined || rn.value === undefined) return null
  const value = nodeValue(nodes, id)
  if (value === undefined) return null
  const gradient = nodeGrad(nodes, id)
  return { sym: rn.label, value, formula: null, gradient: gradient === undefined ? null : gradient, note: null }
}
