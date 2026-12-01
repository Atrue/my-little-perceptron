import { useRunSlice } from '../../run/useRunSlice'
import { formatKey } from '../../format'
import { Card, CardAction, CardHeader, CardTitle } from '../kit'
import { SubscriptText } from '../typography/SubscriptText'

/**
 * Экран завершения эпохи (R3): замещает содержимое слота панели (как
 * NumberDrilldown) после последней операции эпохи — в пошаговом режиме и
 * после fast-forward. L до/после по лосс-точкам эпохи, точность на наборе
 * эпохи (доля верно классифицированных сэмплов порогом 0.5), числа через
 * formatKey — NaN/пустых состояний нет (DOCS-01 edge). Продолжение —
 * primary-кнопка «Следующая эпоха» в контролах (btn-epoch-next): эпохи
 * следуют бесконечно, терминального состояния нет.
 */
export function EpochSummary() {
  const summaries = useRunSlice((r) => r.completedEpochs)
  const sampleCount = useRunSlice((r) => r.scenario.samples.length)
  // экран открывается только с завершённой эпохой — сводка всегда есть
  const summary = summaries.length > 0 ? summaries[summaries.length - 1] : null
  if (summary === null) return null

  return (
    <Card data-testid="epoch-summary" className="h-full overflow-auto">
      <CardHeader>
        <span className="icon" aria-hidden="true">
          flag
        </span>
        <CardTitle data-testid="epoch-title">Эпоха {summary.epoch} завершена</CardTitle>
        <CardAction className="ui-label">Точность {formatKey(summary.accuracy)}</CardAction>
      </CardHeader>
      <div className="flex flex-col gap-2">
        <p data-testid="epoch-loss-before" className="num text-on-surface">
          <SubscriptText text="L в начале эпохи" /> = {formatKey(summary.lossBefore)}
        </p>
        <p data-testid="epoch-loss-after" className="num text-on-surface">
          <SubscriptText text="L в конце эпохи" /> = {formatKey(summary.lossAfter)}
        </p>
      </div>
      <p data-testid="epoch-accuracy" className="num text-on-surface">
        {summary.correct} из {sampleCount} верно (порог 0.5)
      </p>
      <p className="ui-text text-on-surface-variant">
        «Следующая эпоха» продолжает обучение: эпохи не кончаются. Числа этой эпохи идентичны пошаговому проходу и тихим
        прыжкам «Следующая эпоха»/«Следующий пример».
      </p>
    </Card>
  )
}
