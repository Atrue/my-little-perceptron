/**
 * Строки подстановки панели операции (re-ревью 2026-12-15, блок 5.1, план
 * 4.1-15; построчные строки компонент — решение владельца 2026-12-21, ревью
 * CodeRabbit PR #5). Числа — ТОЛЬКО из записи шага (AGENTS №5, инвариант
 * «drill-down = движок»), вычислений на рендере нет — только чтение записи:
 *  — операнды RHS — снапшот ВХОДА своей записи (порядок hint.snapshotOf:
 *    inputs → outputs → grads — у add «ŷ = z + b» операнд z — zPre, а не
 *    выход zPost того же символа);
 *  — скалярный результат — одна строка с итогом («z = 1 · −4 = −4»; sgd —
 *    пара «до → после»);
 *  — ВЕКТОРНЫЙ результат (2–3 компоненты) — строка на КАЖДУЮ компоненту:
 *    matvec — термы строки матвека («z1,1 = 2 · −4 + 3 · 5 = 7», как
 *    матвек-экспандер), поэлементные операции — числа компонент в скелете
 *    формулы («∂z1,1 = 0.64 · −2 = …»); итог каждой строки — компонента
 *    записи. Неверная математика «первого компонента вместо вектора»
 *    устранена (former «z1 = W1 · x = 4.7»);
 *  — МАТРИЧНЫЙ результат (∂W) или вектор >3 — одна строка БЕЗ итога
 *    (скалярный хвост был бы неверной математикой целой строки);
 *  — числа — formatKey (display-минус); векторный ОПЕРАНД в скалярной
 *    строке — глифом;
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

/** Полный тензор результата LHS (форма — скаляр/вектор/матрица — выбирает
 *  ветку строк подстановки). null — символа нет в записи. */
function resolveResultValues(record: StepRecord, ref: string): TensorValues | null {
  const { sym } = parseRef(ref)
  if (record.outputs.sym === sym) return record.outputs.values
  const input = record.inputs.find((i) => i.sym === sym)
  if (input !== undefined) return input.values
  if (record.grads !== null && sym in record.grads) return record.grads[sym]!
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

/** Полный тензор статьи (форма решает ветку строки: скаляр/вектор/матрица). */
function operandValuesOf(record: StepRecord, ref: string): TensorValues | null {
  const { sym } = parseRef(ref)
  const input = record.inputs.find((i) => i.sym === sym)
  if (input !== undefined) return input.values
  if (record.outputs.sym === sym) return record.outputs.values
  if (record.grads !== null && sym in record.grads) return record.grads[sym]!
  return null
}

/**
 * Строки подстановки одной формулы (null — есть нерезолвable скалярный
 * операнд RHS или в формуле нет «=»); скаляр — одна строка, вектор 2–3 —
 * по строке на компоненту, матрица/длинный вектор — строка без итога.
 */
export function substitutionLineList(record: StepRecord, formula: string): readonly string[] | null {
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
  const lhsSym = tokens.slice(0, eqIndex).find((t): t is Extract<FormulaToken, { kind: 'sym' }> => t.kind === 'sym')
  const lhs = formula.slice(0, eq).trim()

  const bodyOf = (): string | null => {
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
    return body
  }

  const resultValues = lhsSym !== undefined ? resolveResultValues(record, lhsSym.ref) : null
  const flatResult = resultValues === null ? null : flat(resultValues)
  // матрица — 2D с числом компонентов > 1 (градиенты весов ∂W); «матрица»
  // 1×1 — скаляр (∂w1,1 = [[8]]), пара «до → после» sgd — не вектор
  const isMatrix = flatResult !== null && Array.isArray(resultValues![0]) && flatResult.length > 1
  const isSgdPair = record.op === 'sgd' && flatResult !== null && flatResult.length === 2
  if (lhsSym === undefined || resultValues === null || isMatrix || (flatResult !== null && flatResult.length > 3)) {
    // нет LHS-символа в записи — ключевое число операции (firstOpValue —
    // то же число, что несёт лента); матрица/длинный вектор — строка БЕЗ
    // итога: скалярный хвост был бы неверной математикой целой строки
    const body = bodyOf()
    if (body === null) return null
    const tail = lhsSym === undefined ? ` = ${formatKey(firstOpValue(record))}` : ''
    return [`${lhs} = ${body.trim()}${tail}`]
  }
  if (flatResult !== null && (flatResult.length === 1 || isSgdPair)) {
    // скаляр (в т.ч. 1×1-матрица весов линейного урока) — строка с итогом;
    // sgd — значение ПОСЛЕ (число ленты, пара «до → после»)
    const body = bodyOf()
    if (body === null) return null
    const tail = isSgdPair ? flatResult.at(-1)! : flatResult[0]!
    return [`${lhs} = ${body.trim()} = ${formatKey(tail)}`]
  }

  // вектор 2–3 компоненты — по строке на компоненту (метка «z1,1» — из тех
  // же источников, что подписи узлов графа; итог — компонента записи)
  const vector = flatResult as number[]
  const label = lhsSym.sym
  if (record.op === 'matvec') {
    // термы строки матвека: строка матрицы × вектор (как матвек-экспандер)
    const symTokens = rhs.filter((t): t is Extract<FormulaToken, { kind: 'sym' }> => t.kind === 'sym')
    const values = symTokens.map((t) => operandValuesOf(record, t.ref))
    const matrix = values.find((v): v is number[][] => v !== null && Array.isArray(v[0]))
    const vec = values.find((v): v is number[] => v !== null && !Array.isArray(v[0]))
    const prodOp = (
      rhs.find((t): t is Extract<FormulaToken, { kind: 'text' }> => t.kind === 'text' && t.text.trim().length > 0)?.text ?? '·'
    ).trim()
    if (matrix !== undefined && vec !== undefined && matrix.every((row) => row.length <= vec.length)) {
      return vector.map((r, j) => {
        const row = matrix[j] ?? []
        const terms = row.map((w, m) => `${formatKey(w)} ${prodOp} ${formatKey(vec[m]!)}`)
        return `${label},${String(j + 1)} = ${terms.join(' + ')} = ${formatKey(r)}`
      })
    }
  }
  if (record.op === 'matvec-grad') {
    // вторая строка пары — восходящий градиент «∂a = Wᵀ · ∂z»: матрицы W в
    // записи нет (текстовый глиф). Компонентная подстановка ∂z давала бы
    // «скаляр = Wᵀ · скаляр», голый скелет — «скаляр = вектор» (ревью
    // CodeRabbit PR #5, третий заход): произведение зависит от ВСЕХ компонент
    // ∂z, поэтому селектор стоит на ВСЁМ произведении — 1-based, как метка
    // слева (∂a1,1 ↔ [1]; канон селекторов ∂z2[j] раунда 1). Итог — компонента
    // записи
    return vector.map((r, j) => {
      let body = ''
      for (const token of rhs) {
        body += token.kind === 'text' ? token.text : token.sym
      }
      return `${label},${String(j + 1)} = (${body.trim()})[${String(j + 1)}] = ${formatKey(r)}`
    })
  }
  // поэлементные операции: числа компонент в скелете формулы
  return vector.map((r, j) => {
    let body = ''
    for (const token of rhs) {
      if (token.kind === 'text') {
        body += token.text
        continue
      }
      const values = operandValuesOf(record, token.ref)
      if (values === null || Array.isArray(values[0])) {
        body += token.sym
        continue
      }
      body += formatKey((values as number[])[Math.min(j, values.length - 1)]!)
    }
    return `${label},${String(j + 1)} = ${body.trim()} = ${formatKey(r)}`
  })
}

/** Строки подстановки построчно: на формулу — список строк (скаляр — одна,
 *  вектор — по компоненте, матрица — одна без итога) или null. */
export function substitutionLines(record: StepRecord, formulas: readonly string[]): (readonly string[] | null)[] {
  return formulas.map((line) => substitutionLineList(record, line))
}

/**
 * Первая строка подстановки (совместимость: скалярные шаги — единственная).
 */
export function substitutionLine(record: StepRecord, formula: string): string | null {
  return substitutionLineList(record, formula)?.[0] ?? null
}
