import { run } from '../../run/run'
import { useRunSlice } from '../../run/useRunSlice'
import type { ScenarioModel } from '../../run/scenario'
import type { Drill } from '../../run/types'
import type { StepRecord } from '../../tensor'
import { exactRepr, formatKey } from '../../format'
import { Button, Card, CardHeader, CardTitle, Kbd } from '../kit'
import { flattenTensorValues, resolveRef, type ResolvedNumber } from './resolve'
import { substitutionLines } from '../operation/formulaSubstitution'
import { SubscriptText } from '../typography/SubscriptText'
import { useScenario } from '../scenario/ScenarioProvider'

/**
 * NumberDrilldown (Interaction Contract; план 4.1-20 — ревью владельца
 * 2026-12-18 блок 2.2 + дополнение 5.1 + ответы владельца п.3): drill =
 * СОБСТВЕННЫЙ шаг элемента ЦЕЛИКОМ (числа + формула + подстановка + цепное
 * правило), и кликабельно ВСЁ — ВСЕГДА. Режимы по владельцу клика
 * (Drill.source — drillTargetOf графа):
 *  — ИСПОЛНЕН (sampleStepRecords[step] заполнен; source не задан — панельные
 *    символы, запись текущего шага): полный разбор от ЗАМОРОЖЕННОЙ записи —
 *    исторические числа (resolveRef), формула, строка подстановки
 *    (formulaSubstitution — дополнение 5.1), цепное правило backward-записей;
 *  — НЕ ИСПОЛНЕН: полный разбор из СПЕКА со значением «н/д» — формулы шага
 *    построчно, структура подстановки с «н/д» вместо операндов (рендер из
 *    meta шага БЕЗ обращения к движку/записи — числа не вычисляются,
 *    AGENTS №5); цепного правила нет (записи нет). Вместо ошибки «Число не
 *    найдено в текущей операции прогона» — ветки НЕТ: клик всегда даёт
 *    валидную цель (ответ владельца 3, суперседит 🚩3 планов 19/20);
 *  — КОНСТАНТА (x/y): значение активного сэмпла (всегда известно), без
 *    формулы/подстановки;
 *  — ПАРАМЕТР (W/b): значение ЖИВОГО движка (старт до update, обновлённое
 *    после — параметр персистентен, инвариант «drill-down = движок»;
 *    planner-решение 4.1-20 — расширения записи sgd нет, NFR-02 путь
 *    заморожен), формула update-шага, подстановка от замороженной записи
 *    update после его исполнения (структура с «н/д» — до).
 * Строка «точное значение» в основной ветке УДАЛЕНА (ответ владельца 3:
 * значение уже в заголовке); TerminalPanel (∂L/∂x) сохраняет свою — там это
 * единственный показ значения. Закрытие: backlink «← к шагу», Esc,
 * автосброс при смене шага. resolveRef (R5) — только lookup, без вычислений.
 */

const GLOSSARY = '∂L/∂W — градиент L по W (в CS231n: dL/dW)'

function DrillHeading({ sym, value }: { sym: string; value: number | null }) {
  return (
    <h2 data-testid="drill-heading" className="num text-on-surface">
      <SubscriptText text={sym} /> = {value === null ? 'н/д' : formatKey(value)}
    </h2>
  )
}

function DrillHeader() {
  return (
    <CardHeader>
      <span className="icon" aria-hidden="true">edit_note</span>
      <CardTitle>Разбор числа</CardTitle>
      <Button
        type="button"
        variant="quiet"
        data-testid="drill-back"
        className="ui-label ml-auto text-on-surface-variant"
        onClick={() => run.closeDrill()}
      >
        ← к шагу
        {/* подсказка клавиши — НА кнопке (4.1-05 п.7): Esc закрывает drill
            (глобальный хендлер футера); hotkeys-строка статус-бара удалена */}
        <Kbd>Esc</Kbd>
      </Button>
    </CardHeader>
  )
}

/** Терминальная панель границы графа (∂L/∂x) — Copywriting Contract. */
function TerminalPanel({ resolved }: { resolved: ResolvedNumber }) {
  const { spec } = useScenario()
  const first = spec.render.layerSymbols[0]!
  const terminalBody = `Градиент дальше не распространяется: x — старт цепного правила. Смотри ∂L/∂${first.w} и ∂L/∂${first.b}.`
  return (
    <div data-testid="drill-terminal" className="terminal-panel">
      <p className="num text-on-surface">
        <SubscriptText text="∂L/∂x" />: входные данные
      </p>
      <p className="ui-text text-on-surface">
        <SubscriptText text={terminalBody} />
      </p>
      <div className="flex flex-wrap items-baseline gap-x-4">
        <button type="button" className="value-btn num text-on-surface" onClick={() => run.openDrill(`∂L/∂${first.w}[0]`)}>
          <SubscriptText text={`∂L/∂${first.w}`} />
        </button>
        <button type="button" className="value-btn num text-on-surface" onClick={() => run.openDrill(`∂L/∂${first.b}[0]`)}>
          <SubscriptText text={`∂L/∂${first.b}`} />
        </button>
      </div>
      {/* единственный показ значения в терминальной ветке: DrillHeading тут
          нет (дискреция плана 4.1-20 — exact-row TerminalPanel сохранён) */}
      <div data-testid="drill-exact" className="exact-row num">
        <span className="ui-label text-on-surface-variant">точное значение</span>
        <span className="exact-value">{exactRepr(resolved.value)}</span>
      </div>
    </div>
  )
}

/** Построчные формулы + строки подстановки (исполненный режим — числа из
 *  записи; «н/д»-режим — структура с «н/д» вместо операндов). Строка
 *  подстановки — список: скаляр — одна, вектор — по компоненте (ревью
 *  CodeRabbit PR #5). */
function FormulaWithSubstitution({
  lines,
  subs,
}: {
  lines: readonly string[]
  subs: readonly (readonly string[] | null)[]
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="ui-label text-on-surface-variant">формула</span>
      {lines.map((line, i) => (
        <div key={`${line}-${String(i)}`}>
          <p data-testid={i === 0 ? 'drill-formula' : undefined} className="num text-on-surface">
            <SubscriptText text={line} />
          </p>
          {subs[i] !== null &&
            subs[i]!.map((subLine, k) => (
              <p
                key={subLine}
                data-testid={i === 0 && k === 0 ? 'drill-substitution' : undefined}
                className="num ui-text text-on-surface-variant"
              >
                <SubscriptText text={subLine} />
              </p>
            ))}
        </div>
      ))}
    </div>
  )
}

/** Lookup-запись без чисел: resolveRef заведомо мимо локальных статей —
 *  падает в fallback ЖИВЫХ глобальных тензоров прогона (x/y/W/b) — значение
 *  константы сэмпла / живого параметра. Второго источника чисел нет. */
const LIVE_LOOKUP_RECORD: StepRecord = {
  index: 0,
  op: 'live',
  layer: 0,
  phase: 'forward',
  formula: '',
  narrative: { ru: '' },
  inputs: [],
  outputs: { sym: '', shape: [0], values: [] },
  grads: null,
  changed: [],
}

/** Символ ref без компонентного индекса («W[0]» → «W»). */
function refSym(ref: string): string {
  const m = /^(.+)\[\d+\]$/.exec(ref)
  return m ? m[1]! : ref
}

/** Update-шаг цепочки (цель параметров — drillTargetOf). */
function updateStepOf(spec: ScenarioModel): number | null {
  const idx = spec.render.steps.findIndex((s) => s.phase === 'update')
  return idx < 0 ? null : idx
}

/** Параметр-реф (W/b слоёв спека): значение — живой движок, формула —
 *  update-шага. Компонентно-индексированные рефы записей sgd («W[0,0]»,
 *  панельные символы update-шага) — НЕ параметр-рефы: их источник — запись
 *  текущего шага (как прежде). */
function paramStepOfRef(spec: ScenarioModel, ref: string): number | null {
  const sym = refSym(ref)
  if (!spec.render.layerSymbols.some((l) => l.w === sym || l.b === sym)) return null
  return updateStepOf(spec)
}

/** Функции формул — не операнды: в структуре «н/д» остаются текстом. */
const ND_FUNCTIONS = ['tanh', 'ln', 'σ']

/** Chunk-операнд формулы: ∂ + буква (ŷ/η/латиница) + индекс («∂w1,1», «a2»). */
const ND_SYM_CHUNK = /^∂?[A-Za-zŷη][A-Za-z0-9,]*/

/**
 * Структура подстановки «н/д»-режима (план 4.1-20, форма — дискреция плана,
 * приёмка владельца 🚩): формула шага с «н/д» вместо операндов-символов,
 * итог «н/д». Литералы/скобки/операторы/функции — как написано. Рендер из
 * meta шага БЕЗ движка/записи — числа не вычисляются (AGENTS №5).
 * null — в формуле нет «=» (строка не строится, как в formulaSubstitution).
 */
function ndSubs(formula: string): readonly string[] | null {
  const line = ndSubstitutionLine(formula)
  return line === null ? null : [line]
}

function ndSubstitutionLine(formula: string): string | null {
  const eq = formula.indexOf('=')
  if (eq <= 0) return null
  const lhs = formula.slice(0, eq).trim()
  const rhs = formula.slice(eq + 1)
  let body = ''
  let i = 0
  while (i < rhs.length) {
    const fn = ND_FUNCTIONS.find((f) => rhs.startsWith(f, i))
    if (fn !== undefined) {
      body += fn
      i += fn.length
      continue
    }
    const m = ND_SYM_CHUNK.exec(rhs.slice(i))
    if (m !== null) {
      body += 'н/д'
      i += m[0].length
      continue
    }
    body += rhs.charAt(i)
    i += 1
  }
  return `${lhs} = ${body.trim()} = н/д`
}

export function NumberDrilldown({ record, drill }: { record: StepRecord | null; drill: Drill }) {
  const { spec } = useScenario()
  const stepRecords = useRunSlice((r) => r.sampleStepRecords)

  // ПАРАМЕТР (W/b): значение живого движка (LIVE_LOOKUP_RECORD → fallback
  // resolveRef на глобальные тензоры), формула update-шага всегда;
  // подстановка — от замороженной записи update после его исполнения.
  const paramStep = paramStepOfRef(spec, drill.ref)
  if (paramStep !== null) {
    const updateMeta = spec.render.steps[paramStep]!
    // подстановка — от ЗАМОРОЖЕННОЙ записи update: слот сэмпла; на границе
    // сэмпла (слоты чисты, панель остаётся на update — ревью 2026-12-15) —
    // предъявленная запись sgd
    const updateRecord = stepRecords[paramStep] ?? (record?.op === 'sgd' ? record : null)
    const resolved = resolveRef(LIVE_LOOKUP_RECORD, drill.ref)
    const subs =
      updateRecord !== null
        ? substitutionLines(updateRecord, updateMeta.formulas)
        : updateMeta.formulas.map((line) => ndSubs(line))
    return (
      <Card data-testid="drill-panel" className="h-full overflow-auto">
        <DrillHeader />
        <DrillHeading sym={resolved?.sym ?? refSym(drill.ref)} value={resolved?.value ?? null} />
        <FormulaWithSubstitution lines={updateMeta.formulas} subs={subs} />
        {resolved !== null && (
          <p data-testid="drill-provenance" className="ui-text text-on-surface">
            источник: {resolved.provenance}
          </p>
        )}
      </Card>
    )
  }

  // КОНСТАНТА (x/y): значение активного сэмпла всегда известно — без
  // формулы/подстановки (ответ владельца: y = 2 — константа, не формула шага).
  if (drill.source?.kind === 'constant') {
    const resolved = resolveRef(LIVE_LOOKUP_RECORD, drill.ref)
    return (
      <Card data-testid="drill-panel" className="h-full overflow-auto">
        <DrillHeader />
        {resolved !== null && <DrillHeading sym={resolved.sym} value={resolved.value} />}
        {resolved !== null && (
          <p data-testid="drill-provenance" className="ui-text text-on-surface">
            источник: {resolved.provenance}
          </p>
        )}
      </Card>
    )
  }

  // ИСПОЛНЕН: замороженная запись собственного шага (source) или запись
  // текущего шага (панельные символы — source не задан, как прежде).
  // prefer 'input' (input-статья формулы): ref — вход записи («до»).
  const stepRecord = drill.source?.kind === 'step' ? (stepRecords[drill.source.step] ?? null) : record
  if (stepRecord !== null) {
    const resolved = resolveRef(stepRecord, drill.ref, drill.prefer)
    const preferInput = drill.prefer === 'input'
    const terminal = resolved !== null && resolved.sym === '∂L/∂x'
    const isBackward = stepRecord.phase === 'backward'
    const lines = stepRecord.formulas ?? [stepRecord.formula]
    const subs = substitutionLines(stepRecord, lines)
    return (
      <Card data-testid="drill-panel" className="h-full overflow-auto">
        <DrillHeader />
        {terminal && resolved !== null ? (
          <TerminalPanel resolved={resolved} />
        ) : (
          <>
            <DrillHeading sym={resolved?.sym ?? refSym(drill.ref)} value={resolved?.value ?? null} />
            {preferInput && (
              <p className="ui-text text-on-surface-variant">снапшот входа — «до» операции (рендер по вхождению)</p>
            )}
            <FormulaWithSubstitution lines={lines} subs={subs} />
            {resolved !== null && (
              <p data-testid="drill-provenance" className="ui-text text-on-surface">
                источник: {resolved.provenance}
              </p>
            )}
            {isBackward && (
              <div data-testid="drill-chain" className="flex flex-col gap-1">
                <span className="ui-label text-on-surface-variant">цепное правило: уровень выше</span>
                {stepRecord.inputs.map((input) => (
                  <p key={input.sym} className="num text-on-surface-variant">
                    <SubscriptText text={input.sym} /> = {flattenTensorValues(input.values).map(formatKey).join(', ')}
                  </p>
                ))}
              </div>
            )}
            {refSym(drill.ref).includes('∂') && (
              <p className="ui-text text-on-surface-variant">
                <SubscriptText text={GLOSSARY} />
              </p>
            )}
          </>
        )}
      </Card>
    )
  }

  // НЕ ИСПОЛНЕН (слот пуст — включая начальный экран до первого шага):
  // полный разбор из спека со значением «н/д»; ветки ошибки НЕТ.
  const ndStep = drill.source?.kind === 'step' ? drill.source.step : 0
  const stepMeta = spec.render.steps[ndStep] ?? spec.render.steps[0]!
  const subs = stepMeta.formulas.map((line) => ndSubs(line))
  return (
    <Card data-testid="drill-panel" className="h-full overflow-auto">
      <DrillHeader />
      <DrillHeading sym={refSym(drill.ref)} value={null} />
      <FormulaWithSubstitution lines={stepMeta.formulas} subs={subs} />
      {refSym(drill.ref).includes('∂') && (
        <p className="ui-text text-on-surface-variant">
          <SubscriptText text={GLOSSARY} />
        </p>
      )}
    </Card>
  )
}
