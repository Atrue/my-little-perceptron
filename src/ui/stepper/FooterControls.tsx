import { Fragment, useEffect } from 'react'
import { run } from '../../run/run'
import { useRunSlice } from '../../run/useRunSlice'
import type { Phase } from '../../tensor'
import { Button, Kbd } from '../kit'
import { footerButtons, type FooterAction } from './footerButtons'

/**
 * Футер-контролы прогона (4.1-05, D-64 п.7; 4.1-09 — замечания UAT
 * 2026-12-03 №5/№6/№9): справа [Сброс R][Следующий пример N][Следующая
 * эпоха E][иконка лекции L][фазный бейдж][Шаг + Kbd Space]; состав/варианты/
 * kbd/действия — чистая модель footerButtons(). Кнопка — ДВУХСТРОЧНАЯ
 * композиция (№6): лейбл сверху, Kbd-чип подписи клавиши — второй строкой
 * под названием (kit Button + внутренний flex-col, py-1 — высота контрола
 * укладывается в футер 48px, габарит закреплён e2e). «Следующая эпоха» и
 * «Следующий пример» — тихие прыжки (план 01); на границах прогона
 * продолжают его (границы Task 1 плана 4.1-09); «Шаг» присутствует всегда —
 * на экране эпохи его advance мостит к startNextEpoch (№9). Фазный бейдж
 * перенесён из шапки в футер рядом с «Шагом» (№5): словари
 * PHASE_LABEL/PHASE_COLOR_VAR переехали из App.tsx телом, testid
 * phase-badge сохранён; срез фазы — примитив-строка (R4), футер вне
 * keyed-поддерева (useScenario не нужен).
 * Клавиатура: →/Space/PgDn — шаг (с экрана эпохи — следующая эпоха),
 * Esc — закрыть drill; клавиши контролов (№6): N — следующий пример,
 * E — следующая эпоха, R — сброс, L — лекционный режим (те же методы
 * фасада, что клики). N/E/R/L и стрелки не срабатывают при зажатых
 * ctrl/meta/alt (T-4.1-03: Cmd/Ctrl+R/L браузера не перехватываются);
 * фокус внутри открытого меню уроков/tablist — виджет приоритетнее (guard,
 * UI-SPEC 04-04). Space на сфокусированной кнопке обрабатывает нативный
 * click — глобальный хендлер не дублирует.
 *
 * Компонент читает только useRunSlice/фасад run — контекст урока
 * (useScenario) не нужен: футер живёт ВНЕ keyed-поддерева урока (сибил
 * ScenarioProvider) и не перемонтируется при смене урока.
 */

/** Метки фаз бейджа (№5 — перенос из шапки App.tsx). */
const PHASE_LABEL: Record<Phase, string> = {
  forward: 'forward',
  loss: 'loss',
  backward: 'backward',
  update: 'update',
}

/** Фазные цветовые токены бейджа (№5 — перенос из шапки App.tsx). */
const PHASE_COLOR_VAR: Record<Phase, string> = {
  forward: '--color-phase-fwd',
  loss: '--color-phase-loss',
  backward: '--color-phase-bwd',
  update: '--color-phase-upd',
}

export function FooterControls() {
  const screen = useRunSlice((r) => r.screen)
  const sampleIndex = useRunSlice((r) => r.sampleIndex)
  const sampleCount = useRunSlice((r) => r.sampleCount)
  const mode = useRunSlice((r) => r.mode)
  // фаза бейджа (№5): та же форма среза, что питала шапку — примитив-строка (R4)
  const phase = useRunSlice((r) => r.currentRecord?.phase ?? r.scenario.ops[0]?.phase ?? 'forward')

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
      // Браузерные шорткаты не перехватываем (T-4.1-03): Cmd/Ctrl/Alt-комбо
      // (Cmd+R, Cmd+L, Ctrl+N…) — не клавиши прогона.
      if (event.ctrlKey || event.metaKey || event.altKey) return
      // Space на сфокусированной кнопке обрабатывает нативный click — не дублируем
      if (event.key === ' ' && event.target instanceof HTMLElement && event.target.tagName === 'BUTTON') return
      switch (event.key) {
        case 'ArrowRight':
        case 'PageDown':
        case ' ':
          event.preventDefault()
          run.advance()
          return
        case 'Escape':
          run.closeDrill()
          return
      }
      // Клавиши контролов футера (№6): латинские мнемоники, не пересекаются
      // с →/Space/PgDn/Esc; тот же метод фасада, что клик (одна карта действий).
      switch (event.key.toLowerCase()) {
        case 'n':
          run.nextSampleStart()
          break
        case 'e':
          run.nextEpochStart()
          break
        case 'r':
          run.reset()
          break
        case 'l':
          run.toggleMode()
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
          <Fragment key={spec.testid}>
            {/* Фазный бейдж (№5) — ПЕРЕД «Шагом»; сцены различаются только
                фазой текущей записи, поддерево футера не ключуется */}
            {spec.testid === 'btn-next' && (
              <span
                data-testid="phase-badge"
                className="phase-badge ui-label"
                style={{
                  background: `color-mix(in srgb, var(${PHASE_COLOR_VAR[phase]}) 14%, var(--color-surface-container-low))`,
                }}
              >
                <span className="phase-dot" style={{ background: `var(${PHASE_COLOR_VAR[phase]})` }} />
                {PHASE_LABEL[phase]}
              </span>
            )}
            <Button
              type="button"
              variant={spec.variant}
              data-testid={spec.testid}
              /* Двухстрочная композиция (№6): лейбл + Kbd столбцом; py-1 —
                 высота контрола в футере 48px (габарит — e2e-41) */
              className="ui-label flex-col gap-0.5 whitespace-nowrap py-1"
              disabled={spec.disabled}
              onClick={ACTIONS[spec.action]}
            >
              <span className="leading-[1.2]">{spec.label}</span>
              {spec.kbd !== undefined && <Kbd>{spec.kbd}</Kbd>}
            </Button>
          </Fragment>
        ) : (
          <Button
            key={spec.testid}
            type="button"
            variant="toggle"
            size="icon-sm"
            data-testid={spec.testid}
            className="ui-label"
            aria-pressed={mode === 'lecture'}
            aria-label={spec.kbd === undefined ? spec.ariaLabel : `${spec.ariaLabel} (${spec.kbd})`}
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
