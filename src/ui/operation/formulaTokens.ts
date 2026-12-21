import type { StepRecord, TensorValues } from '../../tensor'

/**
 * Чистая модель интерактивной формулы шага (D-64 п.8, план 4.1-04; план
 * 4.1-15 — мост нотации): формула шага → токены {kind:'sym'|'text'}. sym-
 * токены — интерактивные символы панели операции (hover/focus → NumberHint
 * tier-1 с числом записи шага, клик → openDrill расчёта числа); text —
 * операторы/скобки/пробелы и символы чужих операций (на add-шаге «W · x» —
 * прошлое вычисление, текст). Без React (fast-refresh-safe); числа
 * тултипов собирает buildHintData из ЗАПИСИ шага (AGENTS №5), refs резолвит
 * resolveRef (инвариант «drill-down = движок»). ASCII-словарь testid
 * (op-sym-<ascii>) переехал из удалённого FormulaStrip (план 4.1-02) и
 * расширен; потолок интерактивных символов — НА СТРОКУ формулы (план
 * 4.1-15: OperationPanel токенизирует каждую строку formulas независимо):
 * 8-й символ строки нового урока — ошибка модели (юнит-гейт падает).
 *
 * Мост нотации (план 4.1-15, блок 5.2): формулы пишутся цель-именованными
 * градиентами («∂z»/«∂ŷ»/«∂w1,1»-стиль) — registerNotationBridge
 * регистрирует их как статьи словаря, ссылающиеся на существующие базы
 * записи; changed-акцент читает ENGINE-базу статьи (маркеры записи не
 * менялись).
 *
 * Предикат changed — перенос из operationRows телом (тот же маркер записи),
 * строки параметров панели больше не существуют (plan 4.1-04 Task 2).
 */

// жёсткий потолок интерактивных символов на формулу
export const KEY_SYMBOL_CAP = 7

/** Интерактивный символ формулы: hover/клик → число записи шага. */
export interface FormulaSymToken {
  kind: 'sym'
  /** Глиф формулы («z», «W», «∂ŷ», «∂w1,1», «η») — как написано в строке. */
  sym: string
  /** Engine-символ записи, к которому резолвится глиф через словарь
   *  (мост нотации: «∂w1,1» → база «∂L/∂W»); предикат changed и ascii
   *  маркеров читают его, numbers — ref. */
  base: string
  /** ref числа записи шага: resolveRef/openDrill (tier-1 тултип, tier-2 drill). */
  ref: string
  /** Изменившееся на шаге (предикат changed-маркеров записи по ENGINE-базе). */
  changed: boolean
  /** ASCII-слаг testid op-sym-<ascii> (детерминированный symToAscii). */
  ascii: string
  /** Компонентов символа в записи (1 — скаляр). */
  total: number
  /** «+N»-сноска вектора в тултипе (note NumberHint; null — скаляр/пара sgd). */
  note: string | null
  /** Результат формулы (outputs.sym): hover — подстановка чисел + итог. */
  isResult: boolean
  /** Статья входа при раздельных input/result записях символа (ревью
   *  CodeRabbit PR #5): hover резолвит «до» (prefer 'input'), drill — так же.
   *  Отсутствует — обычный путь resolveRef (grads → outputs → inputs). */
  preferInput?: true
}

/** Неинтерактивный фрагмент формулы (операторы, скобки, пробелы, чужие символы). */
export interface FormulaTextToken {
  kind: 'text'
  text: string
}

export type FormulaToken = FormulaSymToken | FormulaTextToken

/** «∂L/∂W2» → «dW2»; мост нотации (план 4.1-15): новые цель-именованные
 *  глифы — ведущая «∂» → «d»: «∂z» → «dz», «∂ŷ» → «dyhat», «∂w1,1» →
 *  «dw1,1»-совместимый префикс; прежнее правило «∂L/∂» → «d» сохранено для
 *  совместимости записей/рефов (engine-маркеры changed не менялись). */
export function normalizeSym(sym: string): string {
  return sym.replace('∂L/∂', 'd').replace('∂', 'd').replace('ŷ', 'yhat')
}

function isChangedSym(step: StepRecord, sym: string): boolean {
  const n = normalizeSym(sym)
  return step.changed.some((c) => n === c || n.startsWith(c))
}

/** ASCII-слаг символа — детерминированный контракт testid op-sym-<ascii>
 *  (словарь FormulaStrip + расширение на градиенты/нумерованные слои).
 *  Правило моста нотации (план 4.1-15): градиентным глифам — префикс
 *  «∂L/∂W» → 'dL-dW' (легаси-рефы), цель-именованным «∂z» → 'dz',
 *  «∂ŷ» → 'dyhat', «∂w1,1» → 'dw11' (индекс без запятой), «∂b1» → 'db1';
 *  «ŷ» → 'yhat', «σ» → 'sigma', «η» → 'eta', латиница с цифрами — как есть
 *  («x1», «W3», «tanh2»). */
const ASCII_SPECIALS: Readonly<Record<string, string>> = {
  'ŷ': 'yhat',
  'σ': 'sigma',
  'η': 'eta',
}

export function symToAscii(sym: string): string {
  const grad = /^∂L\/∂(.+)$/.exec(sym)
  if (grad !== null) return `dL-d${symToAscii(grad[1]!)}`
  const target = /^∂(.+)$/.exec(sym)
  if (target !== null) return `d${symToAscii(target[1]!)}`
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
type DictEntry = { base: string; ref: string; total: number; note: string | null; isResult: boolean }

function entryOf(
  record: StepRecord,
  io: { sym: string; values: TensorValues },
  isResult: boolean,
): DictEntry | null {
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

/** Словарь символов записи: inputs syms + grads keys + outputs.sym + 'y'/'η'
 *  (границы графа — resolveRef достаёт y из живых тензоров прогона; η входит
 *  в запись sgd-шага). Символ несёт РАЗДЕЛЬНЫЕ input/result статьи: result —
 *  выход записи («после»), input — снапшот входа («до»; add: zPre −4 против
 *  zPost 1, sgd: W[0,0] 1 против пары «до → после»).
 *
 *  Выбор статьи — по ВХОЖДЕНИЮ символа в формулу (formulaTokens; ревью
 *  CodeRabbit PR #5: единая статья затирала input результатом — обе кнопки W
 *  в sgd показывали «после», RHS z на add показывал выход вместо входа).
 *  Формулы sgd пишут выходной слой без номера («W = W − η · ∂w1,1» у
 *  спирали, запись шага — W3[0,0]/∂L/∂W3[0,0]): нумерованный символ слоя,
 *  ОТСУТСТВУЮЩИЙ в формуле, получает алиас без номера — тот же слот
 *  (ref/total/note); longest-match всегда выбирает нумерованный символ,
 *  алиас работает только на «безымянных» глифах формулы. */
function dictionaryOf(
  record: StepRecord,
  formula: string,
): Map<string, { base: string; input: DictEntry | null; result: DictEntry | null }> {
  const dict = new Map<string, { base: string; input: DictEntry | null; result: DictEntry | null }>()
  const put = (entry: DictEntry | null): void => {
    if (entry === null) return
    const slot = dict.get(entry.base) ?? { base: entry.base, input: null, result: null }
    if (entry.isResult) slot.result = entry
    else slot.input ??= entry
    dict.set(entry.base, slot)
  }
  const asIo = (sym: string, values: TensorValues): { sym: string; values: TensorValues } => ({ sym, values })
  for (const input of record.inputs) put(entryOf(record, asIo(input.sym, input.values), false))
  if (record.grads !== null) {
    for (const [sym, values] of Object.entries(record.grads)) put(entryOf(record, asIo(sym, values), false))
  }
  put(entryOf(record, asIo(record.outputs.sym, record.outputs.values), true))
  for (const boundary of ['y', 'η']) {
    if (!dict.has(boundary)) {
      const entry: DictEntry = { base: boundary, ref: boundary, total: 1, note: null, isResult: false }
      dict.set(boundary, { base: boundary, input: entry, result: entry })
    }
  }
  const numbered = /^([^0-9]+)([0-9]+)$/
  for (const [base, slot] of [...dict]) {
    const m = numbered.exec(base)
    if (m !== null && !formula.includes(base)) {
      const alias = m[1]!
      if (!dict.has(alias)) dict.set(alias, slot)
    }
  }
  registerNotationBridge(record, dict)
  return dict
}

/**
 * Мост нотации (план 4.1-15, блок 5.2 re-ревью 2026-12-15): новые
 * цель-именованные глифы формул — статьи, ссылающиеся на СУЩЕСТВУЮЩИЕ базы
 * записи (тот же ref/total/note/isResult — второго источника чисел нет,
 * движковые ключи не меняются):
 *  — «∂z»/«∂ŷ»/«∂z3»/«∂W3»/«∂b1» — алиас «∂» + база без префикса «∂L/»;
 *  — «∂w1,1» — элементный глиф градиента весов (первый элемент w1,1 —
 *    таблица узлов), матчится ЦЕЛИКОМ (не разваливается на «∂w1» + «,1»);
 *  — «∂b1» для слоя с безымянным символом биаса «b» (линейные уроки) —
 *    элементный глиф «∂b<слой>» (record.layer — 1-based, sgd: слой 1).
 * Longest-match сортировка не меняется: алиасы длиннее своих баз там, где
 * формула пиш element-нотацию, и не конфликтуют с глифами записей.
 */
function registerNotationBridge(record: StepRecord, dict: Map<string, { base: string; input: DictEntry | null; result: DictEntry | null }>): void {
  const gradPrefix = /^∂L\/∂(.+)$/
  for (const [base, slot] of [...dict]) {
    const m = gradPrefix.exec(base)
    if (m === null) continue
    const rest = m[1]!
    const alias = `∂${rest}`
    if (!dict.has(alias)) dict.set(alias, slot)
    if (/^[Ww].*$/.test(rest) && !dict.has('∂w1,1')) dict.set('∂w1,1', slot)
    if (/^[Bb]$/.test(rest) && !dict.has('∂b1')) {
      const layer = record.layer > 0 ? record.layer : 1
      dict.set(`∂b${String(layer)}`, slot)
    }
  }
}

/**
 * Формула шага → токены (longest-match словаря записи: «∂L/∂ŷ» старше «ŷ»).
 * Больше KEY_SYMBOL_CAP интерактивных символов — ошибка: будущий урок с
 * 8+ символами формулы падает юнит-гейтом, а не молча рисует «стену цифр».
 */
export function formulaTokens(record: StepRecord, formula: string): FormulaToken[] {
  const dict = dictionaryOf(record, formula)
  const bases = [...dict.keys()].sort((a, b) => b.length - a.length)
  // позиция первого «=» статьи-результата: символ левее — результат («после»),
  // символы правее — снапшот входа («до»; правило строк подстановки, ревью
  // CodeRabbit PR #5). Нет «=» — всё RHS (input-first).
  const eqIdx = formula.indexOf('=')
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
      const slot = dict.get(base)
      const chosen = slot !== undefined ? ((i < eqIdx ? slot.result : slot.input) ?? slot.result ?? slot.input) : null
      const entry = chosen ?? undefined
      if (entry !== undefined) {
        if (text.length > 0) {
          tokens.push({ kind: 'text', text })
          text = ''
        }
        // preferInput — выбрана input-статья при живом result (RHS-вхождение
        // символа с «до/после»): ref неоднозначен для outputs-first resolveRef
        tokens.push({
          kind: 'sym',
          sym: base,
          base: entry.base,
          ref: entry.ref,
          // changed — по MATCHED-глифу (алиас «W» записи W3: маркер «W») или
          // по ENGINE-базе статьи (мост «∂w1,1» → база «∂L/∂W»: маркер «dW»)
          changed: isChangedSym(record, base) || isChangedSym(record, entry.base),
          ascii: symToAscii(base),
          total: entry.total,
          note: entry.note,
          isResult: entry.isResult,
          ...(slot !== undefined && slot.result !== null && slot.input !== null && !entry.isResult
            ? { preferInput: true as const }
            : {}),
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
