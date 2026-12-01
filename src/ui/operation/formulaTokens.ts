import type { StepRecord } from '../../tensor'

/**
 * Чистая модель интерактивной формулы шага (D-64 п.8, план 4.1-04 Task 1):
 * формула шага → токены {kind:'sym'|'text'}. sym-токены — интерактивные
 * символы панели операции (hover → NumberHint tier-1, клик → openDrill),
 * text — операторы/скобки/пробелы. ASCII-словарь testid (op-sym-<ascii>)
 * переехал из удалённого FormulaStrip (план 4.1-02) и расширен; потолок
 * интерактивных символов на формулу — анти-«стена цифр» (п.8, UI-SPEC).
 *
 * RED-заглушка Task 1 (tracer, tdd): контракт объявлен юнит-гейтами
 * formulaTokens.test.ts — реализация следует отдельным feat-коммитом
 * того же задания (tracer-цикл внутри задачи).
 */

// жёсткий потолок интерактивных символов на формулу
export const KEY_SYMBOL_CAP = 7

/** Интерактивный символ формулы: hover/клик → число записи шага. */
export interface FormulaSymToken {
  kind: 'sym'
  /** Символ уровня формулы («z», «W», «∂L/∂ŷ», «η») — без компонентного индекса. */
  sym: string
  /** ref числа записи шага: resolveRef/openDrill (tier-1 тултип, tier-2 drill). */
  ref: string
  /** Изменившееся на шаге (предикат changed-маркеров записи — перенос из operationRows). */
  changed: boolean
  /** ASCII-слаг testid op-sym-<ascii> (детерминированный symToAscii). */
  ascii: string
  /** Компонентов символа в записи (1 — скаляр). */
  total: number
  /** «+N»-сноска вектора в тултипе (note NumberHint; null — скаляр/пара sgd). */
  note: string | null
  /** Результат формулы (outputs.sym): hover — подстановка чисел + итог. */
  isResult: boolean
}

/** Неинтерактивный фрагмент формулы (операторы, скобки, пробелы, чужие символы). */
export interface FormulaTextToken {
  kind: 'text'
  text: string
}

export type FormulaToken = FormulaSymToken | FormulaTextToken

/** «∂L/∂W2» → «dW2», «ŷ» → «yhat»: соответствие ASCII-ключам changed записи
 *  (перенос предиката из operationRows телом — единый источник, без дубля). */
export function normalizeSym(sym: string): string {
  return sym.replace('∂L/∂', 'd').replace('ŷ', 'yhat')
}

export function symToAscii(_sym: string): string {
  throw new Error('symToAscii: RED — реализация следует за гейтами (4.1-04 Task 1)')
}

export function formulaTokens(_record: StepRecord, _formula: string): FormulaToken[] {
  throw new Error('formulaTokens: RED — реализация следует за гейтами (4.1-04 Task 1)')
}
