/**
 * Контент tier-1 подсказок NumberHint (перенос из hintData.ts телом, D-34):
 * значение + формула с подстановкой (скалярные раскрытия экспандеров
 * 01.1-02 над снапшотами записи шага) + градиент ∂L/∂sym при наличии.
 * Тултип ≠ замена drill: контент анонсирует, полный разбор — клик.
 */

import { run } from '../../run/run'
import { expandScalar, type ExpandRequest, type Operand, type StepRecord, type TensorValues } from '../../tensor'
import { flattenTensorValues, resolveRef } from './resolve'

export interface HintData {
  sym: string
  value: number
  /** Формула с подстановкой из экспандеров (скалярное раскрытие) — при наличии. */
  formula: string | null
  /** Градиент ∂L/∂sym с тем же индексом — при наличии в записи шага. */
  gradient: number | null
  /** Дополнительная строка-контекст (например, «эпоха 2» в таблице весов). */
  note: string | null
}

const GRAD_PREFIX = '∂L/∂'

function indexOf(ref: string): number {
  const m = /^(.+)\[(\d+)\]$/.exec(ref)
  return m ? Number(m[2]) : 0
}

function at(values: readonly number[], i: number): number {
  return values[Math.min(Math.max(i, 0), values.length - 1)]!
}

/** Снапшот символа из записи: inputs → outputs → grads (замороженные числа). */
function snapshotOf(record: StepRecord, sym: string): TensorValues | null {
  const input = record.inputs.find((io) => io.sym === sym)
  if (input !== undefined) return input.values
  if (record.outputs.sym === sym) return record.outputs.values
  if (record.grads !== null && sym in record.grads) return record.grads[sym]!
  return null
}

/** Проходная операция (D-51: identity «ŷ = z», identity-grad «∂L/∂z =
 *  ∂L/∂ŷ») — выход равен единственному входу. Её экспандер — лист без
 *  родителей, формула листа называет лишь вход («z[0] = 1»); подстановка
 *  тултипа — «выход[i] = вход[i] = число»: число и его формат остаются
 *  экспандера, как у остальных формул. */
function passThrough(record: StepRecord, index: number, formula: string): string {
  return `${record.outputs.sym}[${String(index)}] = ${formula}`
}

/** Формула с подстановкой ВЫХОДА текущей операции (скалярное раскрытие
 *  экспандеров); null — в записи нет нужных операндов. Операнды — снапшоты
 *  самой записи: числа формулы соответствуют шагу в точности (включая
 *  «до»-значение sgd-обновления). Символы — layerSymbols урока прогона
 *  (D-30): один код служит всем трём урокам. Вид формул и порядок
 *  вычисления — экспандеры src/tensor (инвариант «drill-down = движок»).
 *  Кейс есть у каждой операции каждого урока (04-08, WINDOWS #6; гейт —
 *  hint.test.ts). */
function outputFormula(record: StepRecord, flatIndex: number): string | null {
  const L = run.scenario.render.layerSymbols
  const K = L.length
  // meta.layer — 1-based номер слоя (sgd: 0 — особый случай ниже)
  const k = record.layer - 1
  const operand = (sym: string): Operand | null => {
    const values = snapshotOf(record, sym)
    return values === null ? null : { sym, get: () => values }
  }
  const need = (...syms: string[]): Operand[] | null => {
    const ops = syms.map(operand)
    return ops.some((o) => o === null) ? null : (ops as Operand[])
  }
  const inputSym = (layer: number): string => (layer === 0 ? 'x' : L[layer - 1]!.h)
  /** Тултипу нужна только строка формулы раскрытия. */
  const formulaOf = (req: ExpandRequest): string => expandScalar(req).formula
  switch (record.op) {
    case 'matvec': {
      const o = need(L[k]!.w, inputSym(k))
      return o === null ? null : formulaOf({ kind: 'matvec', w: o[0]!, x: o[1]!, row: flatIndex })
    }
    case 'add': {
      const o = need(L[k]!.z, L[k]!.b)
      return o === null ? null : formulaOf({ kind: 'add', a: o[0]!, b: o[1]!, index: flatIndex })
    }
    case 'tanh': {
      const o = need(L[k]!.z)
      return o === null ? null : formulaOf({ kind: 'tanh', z: o[0]!, index: flatIndex })
    }
    case 'sigmoid': {
      const o = need(L[k]!.z)
      return o === null ? null : formulaOf({ kind: 'sigmoid', z: o[0]!, index: flatIndex })
    }
    case 'identity': {
      // ŷ = z — проходная активация линейных уроков (D-51)
      const o = need(L[k]!.z)
      return o === null ? null : passThrough(record, flatIndex, formulaOf({ kind: 'identity', z: o[0]!, index: flatIndex }))
    }
    case 'bce': {
      const o = need(L[K - 1]!.h, 'y')
      return o === null ? null : formulaOf({ kind: 'bce', p: o[0]!, t: o[1]! })
    }
    case 'bce-grad': {
      const o = need(L[K - 1]!.h, 'y')
      return o === null ? null : formulaOf({ kind: 'bce-grad', p: o[0]!, t: o[1]! })
    }
    case 'mse': {
      // L = (ŷ − y)² — квадрат одной разности, как mseForward
      const o = need(L[K - 1]!.h, 'y')
      return o === null ? null : formulaOf({ kind: 'mse', p: o[0]!, t: o[1]! })
    }
    case 'mse-grad': {
      // ∂L/∂ŷ = 2(ŷ − y), как mseGradP
      const o = need(L[K - 1]!.h, 'y')
      return o === null ? null : formulaOf({ kind: 'mse-grad', p: o[0]!, t: o[1]! })
    }
    case 'tanh-grad': {
      const o = need(L[k]!.h, `∂L/∂${L[k]!.h as string}`)
      return o === null ? null : formulaOf({ kind: 'tanh-grad', a: o[0]!, gOut: o[1]!, index: flatIndex })
    }
    case 'sigmoid-grad': {
      const o = need(L[k]!.h, `∂L/∂${L[k]!.h as string}`)
      return o === null ? null : formulaOf({ kind: 'sigmoid-grad', out: o[0]!, gOut: o[1]!, index: flatIndex })
    }
    case 'identity-grad': {
      // ∂L/∂z = ∂L/∂ŷ — проходная производная тождества (D-51)
      const o = need(`∂L/∂${L[k]!.h as string}`)
      return o === null ? null : passThrough(record, flatIndex, formulaOf({ kind: 'identity-grad', gOut: o[0]!, index: flatIndex }))
    }
    case 'add-grad': {
      // ∂L/∂b = ∂L/∂z — биас-часть backward-опы слоя (UAT 2026-12-03 №8):
      // раскрытие-лист expander'а add-grad называет восходящий градиент,
      // подстановка через passThrough (∂L/∂b[0] = ∂L/∂z[0] = −2)
      const o = need(`∂L/∂${L[k]!.z as string}`)
      return o === null ? null : passThrough(record, flatIndex, formulaOf({ kind: 'add-grad', gOut: o[0]!, index: flatIndex }))
    }
    case 'matvec-grad': {
      // выход ∂L/∂W [units, inputs]: плоский индекс → row/col по форме слоя
      // (вес/вход-часть backward-опы слоя, UAT 2026-12-03 №8)
      const o = need(`∂L/∂${L[k]!.z as string}`, inputSym(k))
      if (o === null) return null
      const inputs = record.outputs.shape[1] ?? 1
      return formulaOf({ kind: 'matvec-grad-w', gOut: o[0]!, x: o[1]!, row: Math.floor(flatIndex / inputs), col: flatIndex % inputs })
    }
    case 'sgd': {
      const wSym = L[K - 1]!.w
      const before = snapshotOf(record, `${wSym}[0,0]`)
      const grad = snapshotOf(record, `∂L/∂${wSym}[0,0]`)
      const lr = snapshotOf(record, 'η')
      if (before === null || grad === null || lr === null) return null
      const w: Operand = { sym: wSym, get: () => flattenTensorValues(before) }
      const g: Operand = { sym: `∂L/∂${wSym}`, get: () => flattenTensorValues(grad) }
      return formulaOf({ kind: 'sgd', w, g, lr: flattenTensorValues(lr)[0]!, index: 0 })
    }
    default:
      return null
  }
}

/** Контент tier 1 для ref: значение (resolveRef) + формула (выход операции)
 *  + градиент ∂L/∂sym при наличии. null — данных нет, тултип не показываем.
 *  prefer 'input' (input-статьи словаря формулы, ревью CodeRabbit PR #5):
 *  ref резолвится входом записи («до»); формулы выхода нет — символ в этой
 *  позиции формулы используется как вход. */
export function buildHintData(record: StepRecord | null, ref: string, prefer?: 'input'): HintData | null {
  if (record === null) return null
  const resolved = resolveRef(record, ref, prefer)
  if (resolved === null) return null
  const i = indexOf(ref)
  const formula = prefer === 'input' ? null : resolved.sym === record.outputs.sym ? outputFormula(record, i) : null
  const gradValues =
    record.grads !== null && resolved.sym !== record.outputs.sym
      ? record.grads[`${GRAD_PREFIX}${resolved.sym}`]
      : undefined
  const gradient = gradValues === undefined ? null : at(flattenTensorValues(gradValues), i)
  return { sym: resolved.sym, value: resolved.value, formula, gradient, note: null }
}
