import { run } from '../../run/run'
import type { StepRecord } from '../../tensor'
import { Card, CardAction, CardHeader, CardTitle } from '../kit'
import { formulaTokens, type FormulaSymToken } from './formulaTokens'
import { substitutionLines } from './formulaSubstitution'
import { NarrativeLine } from '../typography/NarrativeLine'
import { NumberHint } from '../numbers/NumberHint'
import { buildHintData } from '../numbers/hint'
import { SubscriptText } from '../typography/SubscriptText'
import { useScenario } from '../scenario/ScenarioProvider'

/**
 * Панель операции (D-64 п.8; план 4.1-15 — блоки 5.1/5.2 re-ревью
 * 2026-12-15) — формулы шага ПОСТРОЧНО интерактивными символами: каждая
 * строка formulas — отдельный блок, каждый символ формулы — кнопка
 * (op-sym-<ascii>): hover/focus → NumberHint tier-1 с текущим числом записи
 * шага (buildHintData — числа только из записи, AGENTS №5), клик →
 * openDrill расчёта числа; hover/focus символа результата (outputs.sym) —
 * подстановка чисел + итог. Под каждой строкой формулы — ВСЕГДА видимая
 * строка подстановки («z = 1 · −4 = −4», substitution-line) из записи шага
 * (formulaSubstitution). Отдельные строки параметров больше не существуют
 * (модель operationRows удалена); акцент «изменившееся» (tertiary-тинт 10%,
 * .value-changed) перенесён на символы формулы (changed-маркеры записи —
 * предикат formulaTokens по ENGINE-базе). Потолок интерактивных символов
 * (≤7) — НА СТРОКУ (модель formulaTokens, юнит-гейты). БЕЗ новых CSS:
 * .num/.value-btn/.value-changed/.ui-text существующие; клавиатура —
 * нативные кнопки, Esc закрывает тултип/drill (глобальный хендлер).
 * До первого «Шага» — вводная панель предстоящей операции БЕЗ
 * интерактивности и подстановки (чисел записи ещё нет — tokenizer требует
 * запись); нарратив шага (Pitfall 12) живёт в шапке карточки. Спек
 * операций — из контекста таблиц урока (04-08): счётчик «шаг N/M» отвечает
 * текущему уроку прогона.
 */

const RESULT_ARIA = 'результат — подстановка и итог'

function FormulaSym({ token, record }: { token: FormulaSymToken; record: StepRecord }) {
  // input-статья (RHS «до») резолвится входом записи — иначе outputs-first
  // resolveRef показывает выход того же символа (ревью CodeRabbit PR #5)
  const hint = token.preferInput === true ? buildHintData(record, token.ref, 'input') : buildHintData(record, token.ref)
  // «+N»-сноска вектора — note тултипа (без нового CSS: .ui-text NumberHint)
  const hintData = hint !== null && token.note !== null ? { ...hint, note: token.note } : hint
  return (
    <NumberHint hint={hintData}>
      <button
        type="button"
        className={`value-btn ${token.changed ? 'value-changed' : ''}`}
        data-testid={`op-sym-${token.ascii}`}
        data-ref={token.ref}
        data-prefer={token.preferInput === true ? 'input' : undefined}
        aria-label={token.isResult ? RESULT_ARIA : undefined}
        onClick={() => {
          run.openDrill(token.ref, undefined, token.preferInput === true ? 'input' : undefined)
        }}
      >
        <SubscriptText text={token.sym} />
      </button>
    </NumberHint>
  )
}

/** Ключи токенов — из содержимого с счётчиком повторов (данные, не индекс:
 *  «∂z» дважды в формуле matvec-grad — две независимые кнопки). */
function keyedTokens(record: StepRecord, formula: string): { token: ReturnType<typeof formulaTokens>[number]; key: string }[] {
  const seen = new Map<string, number>()
  return formulaTokens(record, formula).map((token) => {
    const base = token.kind === 'sym' ? `sym:${token.ascii}` : `text:${token.text}`
    const n = seen.get(base) ?? 0
    seen.set(base, n + 1)
    return { token, key: `${base}-${String(n)}` }
  })
}

export function OperationPanel({ record }: { record: StepRecord | null }) {
  const { spec } = useScenario()
  // До первого шага: предстоящая операция — без чисел (они появятся после «Шага»)
  if (record === null) {
    const intro = spec.render.steps[0]!
    return (
      <Card data-testid="step-panel" className="h-full">
        <CardHeader>
          <span className="icon" aria-hidden="true">
            functions
          </span>
          <CardTitle>Панель операции</CardTitle>
          <CardAction className="ui-label">шаг 1/{String(spec.render.steps.length)}</CardAction>
        </CardHeader>
        <NarrativeLine text={intro.narrative} />
        {intro.formulas.map((line) => (
          <p key={line} data-testid="step-formula" className="num text-on-surface">
            <SubscriptText text={line} />
          </p>
        ))}
        <p className="ui-text text-on-surface-variant">Нажмите «Шаг»: движок исполнит первую операцию, и здесь появятся её числа.</p>
      </Card>
    )
  }
  // Построчные формулы шага (план 4.1-15, блок 5.2): каждая строка
  // токенизируется независимо (потолок ≤7 интерактивных символов — НА
  // СТРОКУ), под ней — строка подстановки (блок 5.1), если строится из
  // записи. Ховеры op-sym (FormulaSym/NumberHint) не тронуты.
  const lines = record.formulas ?? [record.formula]
  const substitutions = substitutionLines(record, lines)
  return (
    <Card data-testid="step-panel" className="h-full overflow-auto">
      <CardHeader>
        <span className="icon" aria-hidden="true">
          functions
        </span>
        <CardTitle>Панель операции</CardTitle>
        <CardAction className="ui-label">
          шаг {String(record.index + 1)}/{String(spec.render.steps.length)}
        </CardAction>
      </CardHeader>
      <NarrativeLine text={record.narrative.ru} />
      {lines.map((line, lineIndex) => (
        <div key={line} data-testid="step-formula-line">
          <p data-testid={lineIndex === 0 ? 'step-formula' : undefined} className="num text-on-surface">
            {keyedTokens(record, line).map(({ token, key }) =>
              token.kind === 'text' ? (
                <span className="num" key={key}>
                  {token.text}
                </span>
              ) : (
                <FormulaSym key={key} token={token} record={record} />
              ),
            )}
          </p>
          {substitutions[lineIndex] !== null && (
            substitutions[lineIndex]!.map((subLine) => (
              <p key={subLine} data-testid="substitution-line" className="num ui-text text-on-surface-variant">
                <SubscriptText text={subLine} />
              </p>
            ))
          )}
        </div>
      ))}
    </Card>
  )
}
