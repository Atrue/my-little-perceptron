import type { StepRecord, TensorValues } from '../../tensor'

/**
 * Чистая модель интерактивной формулы шага (D-64 п.8, план 4.1-04): формула
 * шага → токены {kind:'sym'|'text'}. sym-токены — интерактивные символы
 * панели операции (hover/focus → NumberHint tier-1 с числом записи шага,
 * клик → openDrill расчёта числа); text — операторы/скобки/пробелы и
 * символы чужих операций (на add-шаге «W·x» — прошлое вычисление, текст).
 * Без React (fast-refresh-safe); числа тултипов собирает buildHintData из
 * ЗАПИСИ шага (AGENTS №5), refs резолвит resolveRef (инвариант
 * «drill-down = движок»). ASCII-словарь testid (op-sym-<ascii>) переехал из
 * удалённого FormulaStrip (план 4.1-02) и расширен; потолок интерактивных
 * символов на формулу — анти-«стена цифр» (п.8, UI-SPEC): 8-й символ
 * формулы нового урока — ошибка модели (юнит-гейт падает).
 *
 * Предикат changed — перенос из operationRows телом (тот же маркер записи),
 * строки параметров панели больше не существуют (plan 4.1-04 Task 2).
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

function isChangedSym(step: StepRecord, sym: string): boolean {
  const n = normalizeSym(sym)
  return step.changed.some((c) => n === c || n.startsWith(c))
}

/** ASCII-слаг символа — детерминированный контракт testid op-sym-<ascii>
 *  (словарь FormulaStrip + расширение на градиенты/нумерованные слои).
 *  «∂L/∂W» → 'dL-dW', «∂L/∂ŷ» → 'dL-dyhat', «ŷ» → 'yhat', «σ» → 'sigma',
 *  «η» → 'eta', латиница с цифрами — как есть («x1», «W3», «tanh2»). */
const ASCII_SPECIALS: Readonly<Record<string, string>> = {
  'ŷ': 'yhat',
  'σ': 'sigma',
  'η': 'eta',
}

export function symToAscii(sym: string): string {
  const grad = /^∂L\/∂(.+)$/.exec(sym)
  if (grad !== null) return `dL-d${symToAscii(grad[1]!)}`
  const special = ASCII_SPECIALS[sym]
  if (special !== undefined) return special
  const plain = sym.replace(/[^A-Za-z0-9]/g, '')
  return plain.length > 0 ? plain : 'sym'
}

/** Плоская длина тензора записи (число компонентов — потолок «+N»-сноски). */
function flatLength(values: TensorValues): number {
  const first = values[0]
  if (Array.isArray(first)) return (values as number[][]).flat().length
  return (values as number[]).length
}

const INDEX_SUFFIX = /\[[^\]]*\]$/

/** Символ уровня формулы: снапшоты sgd-шага несут компонент в самом имени
 *  Io («W[0,0]», «∂L/∂W[0,0]») — формула пишет базовый символ («W»). */
function stripIndexSuffix(sym: string): string {
  return sym.replace(INDEX_SUFFIX, '')
}

/** Словарная статья: ref числа записи по ref-правилам плана. Скаляр — сам
 *  символ; тензор/матрица — первый компонент («sym[0]»); Io-символ с
 *  компонентным индексом (sgd) наращивает компонент сверху. Результат
 *  update-опы — значение ПОСЛЕ («до → после»): тот же номер, что несёт
 *  лента шагов (firstOpValue), ref из записи шага, не живого тензора. */
function entryOf(
  record: StepRecord,
  io: { sym: string; values: TensorValues },
  isResult: boolean,
): { base: string; ref: string; total: number; note: string | null; isResult: boolean } | null {
  const flat = flatLength(io.values)
  if (flat === 0) return null
  const indexed = INDEX_SUFFIX.test(io.sym)
  const componentIndex = isResult && record.op === 'sgd' ? flat - 1 : 0
  const ref = indexed
    ? `${io.sym}[${String(componentIndex)}]`
    : flat > 1
      ? `${io.sym}[0]`
      : io.sym
  // «+N»-сноска — только настоящий вектор/матрица; пара «до → после» sgd — не вектор
  const note = flat > 1 && !(isResult && record.op === 'sgd') ? `+${String(flat - 1)}` : null
  return { base: stripIndexSuffix(io.sym), ref, total: flat, note, isResult }
}

/** Словарь символов записи: inputs syms + grads keys + outputs.sym (результат
 *  старше входа того же символа — add: zPre-вход и zPost-выход) + 'y'/'η'
 *  (границы графа — resolveRef достаёт y из живых тензоров прогона; η входит
 *  в запись sgd-шага). Формулы sgd пишут выходной слой без номера
 *  («W = W − η·∂L/∂W» у спирали, запись шага — W3[0,0]/∂L/∂W3[0,0]):
 *  нумерованный символ слоя, ОТСУТСТВУЮЩИЙ в формуле, получает алиас без
 *  номера — та же статья словаря (ref/total/note); longest-match всегда
 *  выбирает нумерованный символ, алиас работает только на «безымянных»
 *  глифах формулы. */
function dictionaryOf(
  record: StepRecord,
  formula: string,
): Map<string, { ref: string; total: number; note: string | null; isResult: boolean }> {
  const dict = new Map<string, { ref: string; total: number; note: string | null; isResult: boolean }>()
  const put = (entry: { base: string; ref: string; total: number; note: string | null; isResult: boolean } | null): void => {
    if (entry === null) return
    const existing = dict.get(entry.base)
    if (existing === undefined || (entry.isResult && !existing.isResult)) dict.set(entry.base, entry)
  }
  const asIo = (sym: string, values: TensorValues): { sym: string; values: TensorValues } => ({ sym, values })
  for (const input of record.inputs) put(entryOf(record, asIo(input.sym, input.values), false))
  if (record.grads !== null) {
    for (const [sym, values] of Object.entries(record.grads)) put(entryOf(record, asIo(sym, values), false))
  }
  put(entryOf(record, asIo(record.outputs.sym, record.outputs.values), true))
  for (const boundary of ['y', 'η']) {
    if (!dict.has(boundary)) dict.set(boundary, { ref: boundary, total: 1, note: null, isResult: false })
  }
  const numbered = /^([^0-9]+)([0-9]+)$/
  for (const [base, entry] of [...dict]) {
    const m = numbered.exec(base)
    if (m !== null && !formula.includes(base)) {
      const alias = m[1]!
      if (!dict.has(alias)) dict.set(alias, entry)
    }
  }
  return dict
}

/**
 * Формула шага → токены (longest-match словаря записи: «∂L/∂ŷ» старше «ŷ»).
 * Больше KEY_SYMBOL_CAP интерактивных символов — ошибка: будущий урок с
 * 8+ символами формулы падает юнит-гейтом, а не молча рисует «стену цифр».
 */
export function formulaTokens(record: StepRecord, formula: string): FormulaToken[] {
  const dict = dictionaryOf(record, formula)
  const bases = [...dict.keys()].sort((a, b) => b.length - a.length)
  const tokens: FormulaToken[] = []
  let text = ''
  let i = 0
  while (i < formula.length) {
    // longest-match: базы отсортированы по длине — первый startswith и есть матч
    let base: string | undefined
    for (const b of bases) {
      if (formula.startsWith(b, i)) {
        base = b
        break
      }
    }
    if (base !== undefined) {
      const entry = dict.get(base)
      if (entry !== undefined) {
        if (text.length > 0) {
          tokens.push({ kind: 'text', text })
          text = ''
        }
        tokens.push({
          kind: 'sym',
          sym: base,
          ref: entry.ref,
          changed: isChangedSym(record, base),
          ascii: symToAscii(base),
          total: entry.total,
          note: entry.note,
          isResult: entry.isResult,
        })
        i += base.length
        continue
      }
    }
    text += formula.charAt(i)
    i += 1
  }
  if (text.length > 0) tokens.push({ kind: 'text', text })
  const symCount = tokens.filter((t) => t.kind === 'sym').length
  if (symCount > KEY_SYMBOL_CAP) {
    throw new Error(
      `formulaTokens: ${String(symCount)} интерактивных символов формулы — потолок ${String(KEY_SYMBOL_CAP)} (анти-«стена цифр», D-64 п.8)`,
    )
  }
  return tokens
}
