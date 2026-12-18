import { useLocation } from 'wouter'
import { swapLesson } from '../../run/run'
import { useRunSlice } from '../../run/useRunSlice'
import { LESSON_CATALOG, netShapeOf } from '../../run/scenario'
import { toPath } from '../../run/url'
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '../kit'

/**
 * Переключатель уроков (D-57): компактное kit-меню в шапке сразу справа от
 * h1 (gap 4). Пункты — LESSON_CATALOG реестра: имя урока (Body 16/400) +
 * моно-мета формы сети («1-1-1»/«2-2-1»/«2-3-3-1», JBM 12); max-width 320 +
 * truncate (UI-SPEC long-text). Маркер ТОЛЬКО текущего урока — мятная
 * точка-лидер + aria-checked (radio-семантика radix, стили — index.css);
 * галочек «завершён», подсветок «рекомендуемый» и disabled-пунктов нет —
 * все уроки доступны с первого визита (D-58), подтверждения смены нет
 * (семантика = reload, D-59).
 *
 * Выбор пункта — единый кодовый путь URL → swapLesson: navigate(toPath(slug))
 * из wouter (wouter сам делает pushState и синхронизирует внутреннее
 * состояние роутера; прямой history.pushState в UI не используется) +
 * run.swapLesson(slug) — экран мгновенно перерисовывается в состояние нового
 * прогона (шаг 0, вводная панель, «н/д»), без экрана-перехода и анимации.
 * Popstate (назад/вперёд браузером) приходит тем же путём через
 * useLocation-подписку App (URL — источник истины, D-55).
 *
 * Меню живёт в шапке — ВНЕ поддерева урока с ключом провайдера (04-08):
 * при смене урока шапка не перемонтируется, поэтому фокус после выбора
 * пункта возвращается на тот же триггер (клавиатурная доступность). Текущий
 * урок меню читает из прогона, а не из реестра.
 */
export function LessonMenu() {
  const [, navigate] = useLocation()
  const currentId = useRunSlice((r) => r.scenario.id)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="quiet"
          data-testid="lesson-menu-trigger"
          aria-label="Выбор урока"
        >
          <span className="icon" aria-hidden="true">
            unfold_more
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent aria-label="Уроки" align="start" className="max-w-[320px] shadow-panel">
        <DropdownMenuRadioGroup value={currentId}>
          {LESSON_CATALOG.map((spec) => (
            <DropdownMenuRadioItem
              key={spec.id}
              value={spec.id}
              className="lesson-menu-item"
              onSelect={() => {
                swapLesson(spec.id)
                navigate(toPath(spec.id))
              }}
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="lesson-menu-name">{spec.title}</span>
                <span className="lesson-menu-meta">{spec.shapeLabel ?? netShapeOf(spec)}</span>
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
