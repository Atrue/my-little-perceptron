/**
 * Строка подстановки панели операции (re-ревью 2026-12-15, блок 5.1, план
 * 4.1-15): расшифровка вида «z = 1 · −4 = −4» — ВСЕГДА видимая строка под
 * формулой. Числа — ТОЛЬКО из записи шага (AGENTS №5, инвариант «drill-
 * down = движок»), вычислений нет — только чтение записи:
 *  — операнды RHS — снапшот ВХОДА своей записи (порядок hint.snapshotOf:
 *    inputs → outputs → grads — у add «ŷ = z + b» операнд z — zPre, а не
 *    выход zPost того же символа);
 *  — итог строки — ref LHS-символа из словаря (sgd несёт «после», векторы
 *    — первый компонент), без LHS-символа в записи — ключевое число
 *    операции (firstOpValue — то же число, что несёт лента);
 *  — числа — formatKey (display-минус); скаляр — числом (включая пару
 *    «до → после» sgd: total 2 без «+N»-сноски), вектор — глифом (число
 *    первого компонента было бы неверной математикой строки);
 *  — нерезолвable скалярный операнд (например, граница «y» на записи без
 *    неё) — строка не строится (null), панель её не рендерит (не падает).
 * Гранулометрия D-34: один субъект, без React (fast-refresh-safe).
 */

import type { StepRecord, TensorValues } from '../../tensor'
import { formatKey } from '../../format'
import { firstOpValue } from '../../run/stepRecords'
import { formulaTokens, type FormulaToken } from './formulaTokens'

function flat(values: TensorValues): number[] {
  const first = values[0]
  return Array.isArray(first) ? (values as number[][]).flat() : [...(values as number[])]
}

function at(values: TensorValues, index: number): number {
  const all = flat(values)
  return all[Math.min(Math.max(index, 0), all.length - 1)]!
}

function parseRef(ref: string): { sym: string; index: number } {
  const m = /^(.+)\[(\d+)\]$/.exec(ref)
  return m ? { sym: m[1]!, index: Number(m[2]) } : { sym: ref, index: 0 }
}

/** Итог строки (LHS-результат): порядок resolveRef (grads → outputs →
 *  inputs) — ref статьи словаря указывает на авторитетный слот. null —
 *  символа нет в записи. */
function resolveResult(record: StepRecord, ref: string): number | null {
  const { sym, index } = parseRef(ref)
  if (record.grads !== null && sym in record.grads) return at(record.grads[sym]!, index)
  if (record.outputs.sym === sym) return at(record.outputs.values, index)
  const input = record.inputs.find((i) => i.sym === sym)
  if (input !== undefined) return at(input.values, index)
  return null
}

/** Операнд RHS — снапшот ВХОДА (порядок hint.snapshotOf: inputs → outputs
 *  → grads); null — символа нет в записи (глобальные тензоры не читаются). */
function resolveOperand(record: StepRecord, ref: string): number | null {
  const { sym, index } = parseRef(ref)
  const input = record.inputs.find((i) => i.sym === sym)
  if (input !== undefined) return at(input.values, index)
  if (record.outputs.sym === sym) return at(record.outputs.values, index)
  if (record.grads !== null && sym in record.grads) return at(record.grads[sym]!, index)
  return null
}

/** Скаляр операнда — числом; вектор — глифом. Пара «до → после» sgd —
 *  total 2 БЕЗ «+N»-сноски (note null) — число «до», не вектор. */
function isScalarOperand(token: FormulaToken & { kind: 'sym' }): boolean {
  return token.total === 1 || token.note === null
}

/**
 * Строка подстановки одной формулы (null — есть нерезолвable скалярный
 * операнд RHS или в формуле нет «=»).
 */
export function substitutionLine(record: StepRecord, formula: string): string | null {
  const eq = formula.indexOf('=')
  if (eq <= 0) return null
  const tokens = formulaTokens(record, formula)
  // текстовый токен с «=» может нести и хвост RHS (« = W · ∂z») — делим по
  // первому «=», хвост возвращается в RHS (текстовые факторы сохраняются)
  const eqIndex = tokens.findIndex((t) => t.kind === 'text' && t.text.includes('='))
  if (eqIndex < 0) return null
  const eqToken = tokens[eqIndex]!
  if (eqToken.kind !== 'text') return null
  const eqPos = eqToken.text.indexOf('=')
  const postEq = eqToken.text.slice(eqPos + 1)
  const rhs: FormulaToken[] = postEq.length > 0 ? [{ kind: 'text', text: postEq }, ...tokens.slice(eqIndex + 1)] : tokens.slice(eqIndex + 1)
  const lhsSym = tokens.slice(0, eqIndex).find((t) => t.kind === 'sym')

  let body = ''
  for (const token of rhs) {
    if (token.kind === 'text') {
      body += token.text
      continue
    }
    if (!isScalarOperand(token)) {
      body += token.sym
      continue
    }
    const value = resolveOperand(record, token.ref)
    if (value === null) return null
    body += formatKey(value)
  }
  const lhs = formula.slice(0, eq).trim()
  const result = lhsSym?.kind === 'sym' ? resolveResult(record, lhsSym.ref) : firstOpValue(record)
  if (result === null) return null
  return `${lhs} = ${body.trim()} = ${formatKey(result)}`
}

/** Строки подстановки построчно (null в позиции нерезолвable строки). */
export function substitutionLines(record: StepRecord, formulas: readonly string[]): (string | null)[] {
  return formulas.map((line) => substitutionLine(record, line))
}
