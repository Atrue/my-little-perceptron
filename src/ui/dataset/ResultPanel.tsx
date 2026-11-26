import { useRunSlice } from '../../run/useRunSlice'
import { isCorrect } from '../../run/verdict'
import { formatKey } from '../../format'
import { Card, CardAction, CardHeader, CardTitle } from '../kit'
import { SubscriptText } from '../typography/SubscriptText'
import { datasetColumns } from './datasetColumns'
import { useScenario } from '../scenario/ScenarioProvider'

/**
 * «Результат — текущий пример» (01.2-05, пункты 3/8 UAT): фокус-карточка
 * правой колонки — что ПРОИСХОДИТ с текущим примером (обзор «на чём учится
 * сеть» живёт отдельно — ExamplesPanel в полосе истории). Все входы текущего
 * примера (подписи — колонки датасета спека: один вход — `x`, два — `x₁`, `x₂`),
 * метка y, выход ŷ и лосс L — те же live-срезы, что питали прежний блок
 * результата (sampleOpValues), тренд L ↓/↑ против предыдущей лосс-точки и
 * вердикт per-loss (тот же предикат isCorrect, что у таблицы «Примеров» и
 * сводки эпохи — вердикты на экране согласованы). Из статус-бара переехала
 * метрика LR (η из сценария); сессионный лосс-дубль удалён (01.2-07) —
 * лосс-показатель карточки один: L.
 * До вычисления — «н/д» (Empty, DESIGN.md §6); лекционный режим масштабирует
 * через --num-size. Данные — только опубликованные срезы прогона, новых
 * вычислений нет.
 */
export function ResultPanel() {
  const sampleIndex = useRunSlice((r) => r.sampleIndex)
  const values = useRunSlice((r) => r.sampleOpValues)
  const lossPoints = useRunSlice((r) => r.epochLossPoints)

  // спек урока прогона — из контекста таблиц (смена урока = новый спек)
  const { spec } = useScenario()
  // ŷ — последняя forward-опа (add у линейных уроков: выход z и есть прогноз —
  // identity-шага в walk больше нет, D-64 п.4; sigmoid у спирали), L — лосс-опа:
  // индексы выводятся из фаз спека (форма walk зависит от активаций)
  let yhatOp = 0
  let lossOp = 0
  for (const [i, meta] of spec.ops.entries()) {
    if (meta.phase === 'forward') yhatOp = i
    if (meta.phase === 'loss') lossOp = i
  }
  const columns = datasetColumns(spec)

  const sample = spec.samples[sampleIndex]!
  const yhat = values[yhatOp]
  const loss = values[lossOp]
  const decided = yhat !== undefined && loss !== undefined
  const correct = decided ? isCorrect(spec.loss.kind, yhat, sample.y) : null
  const prev = lossPoints.length >= 2 ? lossPoints[lossPoints.length - 2]! : null
  const trendDown = decided && prev !== null && loss < prev

  const verdictClass = correct === null ? 'text-on-surface-variant' : correct ? 'text-primary' : 'text-error'
  const verdictText = correct === null ? 'ŷ и L появятся по ходу прохода' : correct ? '✓ Верно' : 'Не сошлось'

  return (
    <Card aria-label="Результат — текущий пример" data-testid="result-zone" className="shrink-0">
      <CardHeader>
        <span className="icon" aria-hidden="true">
          check_circle
        </span>
        <CardTitle>Результат</CardTitle>
        <CardAction className="ui-label">текущий пример</CardAction>
      </CardHeader>
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
        {columns.inputs.map((label, i) => (
          <div key={label} className="flex min-w-0 flex-col gap-1">
            <span className="ui-label text-on-surface-variant">вход</span>
            <span className="result-value text-on-surface">
              <SubscriptText text={label} /> = {sample.x[i]}
            </span>
          </div>
        ))}
        <div className="flex min-w-0 flex-col gap-1">
          <span className="ui-label text-on-surface-variant">метка</span>
          <span className="result-value text-on-surface">{columns.target} = {sample.y}</span>
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <span className="ui-label text-on-surface-variant">выход</span>
          <span className="result-value text-on-surface">ŷ = {decided ? formatKey(yhat) : 'н/д'}</span>
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <span className="ui-label text-on-surface-variant">лосс</span>
          <span className="result-value text-on-surface">
            L = {decided ? formatKey(loss) : 'н/д'}
            {decided && prev !== null ? <span className="result-trend">{trendDown ? '↓' : '↑'}</span> : null}
          </span>
        </div>
      </div>
      <p data-testid="result-verdict" className={`ui-label min-h-[1lh] ${verdictClass}`}>
        {verdictText}
      </p>
      {/* моно-метрика из статус-бара (пункт 8 UAT): LR = η сценария.
          Дубля лосса больше нет (01.2-07, пункт 9 цикла 2): единственный
          лосс-показатель карточки — L текущего примера выше. */}
      <div className="num flex flex-wrap items-baseline gap-x-6 gap-y-1 text-sm">
        <span>
          LR <span className="text-on-surface-variant">{formatKey(spec.lr)}</span>
        </span>
      </div>
    </Card>
  )
}
