import { run } from '../../run/run'
import type { Drill } from '../../run/types'
import type { StepRecord } from '../../tensor'
import { exactRepr, formatKey } from '../../format'
import { Button, Card, CardHeader, CardTitle, Kbd } from '../kit'
import { flattenTensorValues, resolveRef, type ResolvedNumber } from './resolve'
import { SubscriptText } from '../typography/SubscriptText'
import { useScenario } from '../scenario/ScenarioProvider'

/**
 * NumberDrilldown (Interaction Contract): открывается в слоте панели
 * операции (замещает содержимое) по клику на число в OperationPanel или
 * узел/ребро диаграммы. Состав: exact-repr + отформатированное значение +
 * формула + provenance; на backward-опах — раскрытие цепного правила на 1
 * уровень. resolveRef (переиспользуется tier-1 тултипами NumberHint, R5)
 * работает над ТЕКУЩЕЙ записью прогона + живыми глобальными тензорами
 * (веса модели, вход/метка активного сэмпла) — только lookup, без
 * вычислений. Граница графа (∂L/∂x) — терминальная панель, не пустой
 * экран. Закрытие: backlink «← к шагу», Esc, автосброс при смене операции.
 * Символы первого слоя — из контекста таблиц урока (04-08): терминальная
 * панель и кросс-ссылки называют веса и биасы текущего урока.
 */

const GLOSSARY = '∂L/∂W — градиент L по W (в CS231n: dL/dW)'

function DrillHeading({ sym, value }: { sym: string; value: number }) {
  return (
    <h2 data-testid="drill-heading" className="num text-on-surface">
      <SubscriptText text={sym} /> = {formatKey(value)}
    </h2>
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
      <div data-testid="drill-exact" className="exact-row num">
        <span className="ui-label text-on-surface-variant">точное значение</span>
        <span className="exact-value">{exactRepr(resolved.value)}</span>
      </div>
    </div>
  )
}

export function NumberDrilldown({ record, drill }: { record: StepRecord; drill: Drill }) {
  const resolved = resolveRef(record, drill.ref)
  const terminal = resolved !== null && resolved.sym === '∂L/∂x'
  const isBackward = record.phase === 'backward'

  return (
    <Card
      data-testid="drill-panel"
      className="h-full overflow-auto"
    >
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

      {resolved === null ? (
        <p className="ui-text text-on-surface-variant">Число не найдено в текущей операции прогона.</p>
      ) : terminal ? (
        <TerminalPanel resolved={resolved} />
      ) : (
        <>
          <DrillHeading sym={resolved.sym} value={resolved.value} />

          <div data-testid="drill-exact" className="exact-row num">
            <span className="ui-label text-on-surface-variant">точное значение</span>
            <span className="exact-value">{exactRepr(resolved.value)}</span>
          </div>

          <div className="flex flex-col gap-1">
            <span className="ui-label text-on-surface-variant">формула</span>
            <p data-testid="drill-formula" className="num text-on-surface">
              <SubscriptText text={record.formula} />
            </p>
          </div>

          <p data-testid="drill-provenance" className="ui-text text-on-surface">
            источник: {resolved.provenance}
          </p>

          {isBackward && (
            <div data-testid="drill-chain" className="flex flex-col gap-1">
              <span className="ui-label text-on-surface-variant">цепное правило: уровень выше</span>
              {record.inputs.map((input) => (
                <p key={input.sym} className="num text-on-surface-variant">
                  <SubscriptText text={input.sym} /> = {flattenTensorValues(input.values).map(formatKey).join(', ')}
                </p>
              ))}
            </div>
          )}

          {resolved.sym.includes('∂') && (
            <p className="ui-text text-on-surface-variant">
              <SubscriptText text={GLOSSARY} />
            </p>
          )}
        </>
      )}
    </Card>
  )
}
