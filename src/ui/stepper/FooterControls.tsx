import { useEffect } from 'react'
import { run } from '../../run/run'
import { useRunSlice } from '../../run/useRunSlice'
import { Button, Kbd } from '../kit'
import { footerButtons, type FooterAction } from './footerButtons'

/**
 * Футер-контролы прогона (4.1-05, D-64 п.7; 4.1-09 — замечания UAT
 * 2026-12-03 №5/№6/№9; ревью владельца 2026-12-18 — блок 6.3, вердикт:
 * «так тоже плохо, давай тогда внутрь кнопки, но справа от текста (как в
 * кнопку к шагу)»): справа ряд [Сброс+R][Следующий пример+N][Следующая
 * эпоха+E][лекция L][Шаг+Space]; состав/варианты/kbd/действия — чистая
 * модель footerButtons(). КОМПОЗИЦИЯ 6.3 (финальная): символ клавиши —
 * Kbd-чип ВНУТРИ кнопки, СПРАВА от лейбла — узловой состав кнопки
 * «← к шагу Esc» (NumberDrilldown.tsx: текст-узел, затем kbd-узел; зазор/
 * выравнивание — kit-паттерн кнопки gap-1/items-center, спец-CSS не
 * требуется). Суперсессионная цепочка позиции чипа: «внутри слева»
 * (4.1-05/09) → «под кнопкой» (план 4.1-16) → ВНУТРИ СПРАВА (ревью
 * 2026-12-18). Контролы — единый ряд одной высоты кнопок (kit min-h-10 и
 * у кнопок, и у лекции — глиф по центру общей высоты), группа несёт
 * отступ от границы футера (высота футера — xl:h-[48px] на App-футере:
 * высота кнопки 40px + паддинги, ответ владельца п.5 2026-12-18).
 * «Следующая эпоха» и
 * «Следующий пример» — тихие прыжки (план 01); на границах прогона
 * продолжают его (границы Task 1 плана 4.1-09); «Шаг» присутствует всегда —
 * на границе эпохи его advance мостит к startNextEpoch (№9).
 * Фазный бейдж — PhaseBadge ниже: рендерится App'ом ПЕРВЫМ элементом
 * футера, в левом краю (вторая перевозка: шапка → рядом с «Шагом» 4.1-09 →
 * левый край; re-ревью 2026-12-15 — блок 6.3); словари
 * PHASE_LABEL/PHASE_COLOR_VAR живут здесь, testid phase-badge сохранён;
 * срез фазы — примитив-строка (R4), футер вне keyed-поддерева (useScenario
 * не нужен).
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

/** Метки фаз бейджа (№5 — перенос из шапки App.tsx; «loss» недостижима —
 *  ревью 2026-12-15: лосс исполняется молча в клике «∂»). */
const PHASE_LABEL: Record<string, string> = {
  forward: 'forward',
  backward: 'backward',
  update: 'update',
}

const PHASE_COLOR_VAR: Record<string, string> = {
  forward: '--color-phase-fwd',
  backward: '--color-phase-bwd',
  update: '--color-phase-upd',
}

/**
 * Фазный бейдж (блок 6.3, вторая перевозка; ИСТОРИЯ ВЫСОТЫ — цикл 4):
 * ЛЕВЫЙ край футера, САМЫЙ ПЕРВЫЙ элемент — до индикатора позиции
 * «Эпоха N · пример K · шаг M» (App рендерит его первым узлом <footer>).
 * До 4.1 — компактная пилюля естественной высоты (.phase-badge: padding
 * 2px 8px, контентная ~18px) в шапке; 4.1-16 при перевозке в футер дал
 * h-10 (40px, высота ряда кнопок — «текст центрирован на кнопочный
 * ряд»); цикл 4 (ревью владельца 2026-12-18, блок 3 приёмки цикла
 * 19–23: «слишком большой по высоте, оставить в том же виде, что был до
 * фазы 4.1») — h-10 снят, компактная высота возвращена; позиция (левый
 * край, первый элемент — утверждена в 6.3 re-ревью 2026-12-15) и футер
 * 48px (4.1-21) — без изменений. self-center — точечная поправка
 * выравнивания компактной пилюли: футер-строка items-start (ряд кнопок
 * высотой кнопки), без неё пилюля жмётся к верхнему краю; центр по
 * вертикали ряда, высоту футера и кнопки правка не трогает (rect-пин —
 * e2e тест 41, план 4.1-25). Testid phase-badge и словари PHASE_*
 * сохранены (переехали из App.tsx в 4.1-09 и живут здесь).
 */
export function PhaseBadge() {
  // фаза бейджа (№5): фаза шага презентации — примитив-строка (R4); «loss»
  // недостижима (ревью 2026-12-15 — лосс молча в клике «∂»)
  const phase = useRunSlice((r) => r.currentRecord?.phase ?? r.scenario.render.steps[0]?.phase ?? 'forward')
  return (
    <span
      data-testid="phase-badge"
      className="phase-badge ui-label self-center"
      style={{
        background: `color-mix(in srgb, var(${PHASE_COLOR_VAR[phase]}) 14%, var(--color-surface-container-low))`,
      }}
    >
      <span className="phase-dot" style={{ background: `var(${PHASE_COLOR_VAR[phase]})` }} />
      {PHASE_LABEL[phase]}
    </span>
  )
}

export function FooterControls() {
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
    <div className="ml-auto flex items-start gap-3" role="group" aria-label="Управление прогоном">
      {footerButtons().map((spec) =>
        spec.kind === 'button' ? (
          // Кнопка с чипом ВНУТРИ (6.3, ревью владельца 2026-12-18): лейбл →
          // Kbd справа — тот же узловой состав, что у «← к шагу Esc»;
          // зазор/выравнивание — kit-паттерн кнопки (gap-1 items-center);
          // kit size default min-h-10 — общая высота ряда с лекцией
          <Button
            key={spec.testid}
            type="button"
            variant={spec.variant}
            data-testid={spec.testid}
            className="ui-label whitespace-nowrap"
            disabled={spec.disabled}
            onClick={ACTIONS[spec.action]}
          >
            <span className="leading-[1.2]">{spec.label}</span>
            {spec.kbd !== undefined && <Kbd>{spec.kbd}</Kbd>}
          </Button>
        ) : (
          // Лекция (6.3) — та же высота, что кнопки контролов (kit icon-sm
          // и default несут min-h-10); глиф по центру общей высоты; клавиша
          // остаётся в aria-метке (видимого чипа под лекцией нет)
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
