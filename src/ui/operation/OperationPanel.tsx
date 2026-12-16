import { run } from '../../run/run'
import type { StepRecord } from '../../tensor'
import { Card, CardAction, CardHeader, CardTitle } from '../kit'
import { formulaTokens, type FormulaSymToken } from './formulaTokens'
import { NarrativeLine } from '../typography/NarrativeLine'
import { NumberHint } from '../numbers/NumberHint'
import { buildHintData } from '../numbers/hint'
import { SubscriptText } from '../typography/SubscriptText'
import { useScenario } from '../scenario/ScenarioProvider'

/**
 * Панель операции (D-64 п.8) — формула шага ИНТЕРАКТИВНЫМИ СИМВОЛАМИ:
 * каждый символ формулы — кнопка (op-sym-<ascii>): hover/focus → NumberHint
 * tier-1 с текущим числом записи шага (buildHintData — числа только из
 * записи, AGENTS №5), клик → openDrill расчёта числа; hover/focus символа
 * результата (outputs.sym) — подстановка чисел + итог. Отдельные строки
 * параметров больше не существуют (модель operationRows удалена); акцент
 * «изменившееся» (tertiary-тинт 10%, .value-changed) перенесён на символы
 * формулы (changed-маркеры записи — предикат formulaTokens). Потолок
 * интерактивных символов (≤7) — модель formulaTokens (юнит-гейты). БЕЗ
 * новых CSS: .num/.value-btn/.value-changed существующие; клавиатура —
 * нативные кнопки, Esc закрывает тултип/drill (глобальный хендлер).
 * До первого «Шага» — вводная панель предстоящей операции БЕЗ
 * интерактивности (чисел записи ещё нет — tokenizer требует запись);
 * нарратив шага (Pitfall 12) живёт в шапке карточки. Спек операций — из
 * контекста таблиц урока (04-08): счётчик «шаг N/M» отвечает текущему
 * уроку прогона (N = walked-индекс + 1 — скрытая loss-опа не
 * предъявляется, A4; M = user-facing шагов спека).
 */

const RESULT_ARIA = 'результат — подстановка и итог'

function FormulaSym({ token, record }: { token: FormulaSymToken; record: StepRecord }) {
  const hint = buildHintData(record, token.ref)
  // «+N»-сноска вектора — note тултипа (без нового CSS: .ui-text NumberHint)
  const hintData = hint !== null && token.note !== null ? { ...hint, note: token.note } : hint
  return (
    <NumberHint hint={hintData}>
      <button
        type="button"
        className={`value-btn ${token.changed ? 'value-changed' : ''}`}
        data-testid={`op-sym-${token.ascii}`}
        data-ref={token.ref}
        aria-label={token.isResult ? RESULT_ARIA : undefined}
        onClick={() => {
          run.openDrill(token.ref)
        }}
      >
        <SubscriptText text={token.sym} />
      </button>
    </NumberHint>
  )
}

/** Ключи токенов — из содержимого с счётчиком повторов (данные, не индекс:
 *  «∂L/∂z» дважды в формуле matvec-grad — две независимые кнопки). */
function keyedTokens(record: StepRecord): { token: ReturnType<typeof formulaTokens>[number]; key: string }[] {
  const seen = new Map<string, number>()
  return formulaTokens(record, record.formula).map((token) => {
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
    const intro = spec.ops[0]!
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
        <p data-testid="step-formula" className="num text-on-surface">
          <SubscriptText text={intro.formula} />
        </p>
        <p className="ui-text text-on-surface-variant">Нажмите «Шаг»: движок исполнит первую операцию, и здесь появятся её числа.</p>
      </Card>
    )
  }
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
      <p data-testid="step-formula" className="num text-on-surface">
        {keyedTokens(record).map(({ token, key }) =>
          token.kind === 'text' ? (
            <span className="num" key={key}>
              {token.text}
            </span>
          ) : (
            <FormulaSym key={key} token={token} record={record} />
          ),
        )}
      </p>
    </Card>
  )
}
