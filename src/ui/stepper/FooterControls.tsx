import { useEffect } from 'react'
import { run } from '../../run/run'
import { useRunSlice } from '../../run/useRunSlice'
import { Button, Kbd } from '../kit'
import { footerButtons, type FooterAction } from './footerButtons'

/**
 * Футер-контролы прогона (4.1-05, D-64 п.7 — переезд из шапки StepControls):
 * справа [Сброс][Следующий пример][Следующая эпоха][иконка лекции][Шаг +
 * Kbd Space]; состав/варианты/disabled — чистая модель footerButtons().
 * «Следующая эпоха» — тихий прыжок nextEpochStart (план 01: остаток эпохи
 * исполняется пакетно, история лосса непрерывна); на экране эпохи —
 * primary-слот, клик = следующая эпоха (testid btn-epoch-next сохранён);
 * fast-forward «Запустить эпоху» уходит из UI (runEpoch остаётся в движке
 * и тестах). «Шаг» — primary, никогда не disabled (forward-only).
 * Клавиатура: →/Space/PgDn — шаг (с экрана эпохи — следующая эпоха),
 * Esc — закрыть drill; фокус внутри открытого меню уроков/tablist — виджет
 * приоритетнее шага (guard, UI-SPEC 04-04). Space на сфокусированной кнопке
 * обрабатывает нативный click — глобальный хендлер не дублирует.
 * Подсказки клавиш — НА кнопках (Kbd-чипы); hotkeys-строка футера удалена.
 *
 * Компонент читает только useRunSlice/фасад run — контекст урока
 * (useScenario) не нужен: футер живёт ВНЕ keyed-поддерева урока (сибил
 * ScenarioProvider) и не перемонтируется при смене урока.
 */
export function FooterControls() {
  const screen = useRunSlice((r) => r.screen)
  const sampleIndex = useRunSlice((r) => r.sampleIndex)
  const sampleCount = useRunSlice((r) => r.sampleCount)
  const mode = useRunSlice((r) => r.mode)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      // Клавиатурный приоритет виджетов (UI-SPEC, 04-04): фокус внутри
      // открытого меню уроков (radix-портал [role=menu]) или tablist —
      // стрелки/Enter/Space/Esc управляют виджетом, глобальный шаг не
      // срабатывает (T-04-12: «прыжки» прогона во время навигации).
      // Меню закрыто (портал размонтирован) — селектор не матчится, вне
      // виджетов поведение как сегодня.
      if (
        event.target instanceof Element &&
        event.target.closest('[role="menu"], [role="tablist"]') !== null
      ) {
        return
      }
      // Space на сфокусированной кнопке обрабатывает нативный click — не дублируем
      if (event.key === ' ' && event.target instanceof HTMLElement && event.target.tagName === 'BUTTON') return
      switch (event.key) {
        case 'ArrowRight':
        case 'PageDown':
        case ' ':
          event.preventDefault()
          run.advance()
          break
        case 'Escape':
          run.closeDrill()
          break
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const ACTIONS: Record<FooterAction, () => void> = {
    reset: () => run.reset(),
    nextSampleStart: () => run.nextSampleStart(),
    nextEpochStart: () => run.nextEpochStart(),
    advance: () => run.advance(),
  }

  return (
    <div className="ml-auto flex items-center gap-2" role="group" aria-label="Управление прогоном">
      {footerButtons({ screen, sampleIndex, sampleCount }).map((spec) =>
        spec.kind === 'button' ? (
          <Button
            key={spec.testid}
            type="button"
            variant={spec.variant}
            data-testid={spec.testid}
            className="ui-label whitespace-nowrap"
            disabled={spec.disabled}
            onClick={ACTIONS[spec.action]}
          >
            {spec.label}
            {spec.kbd !== undefined && <Kbd>{spec.kbd}</Kbd>}
          </Button>
        ) : (
          <Button
            key={spec.testid}
            type="button"
            variant="toggle"
            size="icon-sm"
            data-testid={spec.testid}
            className="ui-label"
            aria-pressed={mode === 'lecture'}
            aria-label={spec.ariaLabel}
            onClick={() => run.toggleMode()}
          >
            <span className="icon" aria-hidden="true">
              {spec.icon}
            </span>
          </Button>
        ),
      )}
    </div>
  )
}
