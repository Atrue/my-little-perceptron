/**
 * Чистая модель футер-контролов прогона (4.1-05 Task 1, D-64 п.7; единая
 * композиция и kbd-карта — 4.1-09, замечания UAT 2026-12-03 №5/№6/№9):
 * состав, порядок, варианты, kbd и действия кнопок футера — данные, рендер
 * (FooterControls.tsx) и клики — e2e. Имя файла — предмет (кнопки футера),
 * не ствол компонента: FooterControls.tsx рядом — коллизия кейса на
 * кейс-инсензитивной ФС (TS1261).
 *
 * ЕДИНАЯ композиция (№9): [Сброс R][Следующий пример N][Следующая эпоха E]
 * [лекция L][Шаг Space]. «Шаг» присутствует ВСЕГДА и единственный primary
 * (kit default): на границе эпохи его advance — бесшовный старт следующей
 * (экрана эпохи нет, ревью владельца 2026-12-15). «Следующая эпоха» всегда
 * quiet (№9: не меняет цвет) — тихий прыжок nextEpochStart. «Следующий
 * пример» никогда не disabled: на границах nextSampleStart продолжает
 * прогон — первый пример эпохи N+1. «Сброс» quiet.
 *
 * Kbd-карта полная (№6, подпись клавиши — чипом ВНУТРИ кнопки СПРАВА от
 * текста, ревью 2026-12-18/D-67 план 4.1-21 — суперседит «под кнопкой»
 * плана 16): Space/N/E/R на кнопках, L — у lecture-toggle (уходит в
 * aria-метку рендера). Тихие прыжки — план 01: пакетная механика
 * execOp(false), история лосса непрерывна.
 */

/** Действие кнопки — метод фасада прогона (план 01: тихие прыжки). */
export type FooterAction = 'reset' | 'nextSampleStart' | 'nextEpochStart' | 'advance'

/** Кнопка футера (testid — контракт e2e; variant — kit Button). */
export interface FooterButtonSpec {
  kind: 'button'
  testid: 'btn-reset' | 'btn-sample-next' | 'btn-epoch-next' | 'btn-next'
  /** RU-лейбл (Copywriting Contract UI-SPEC). */
  label: string
  variant: 'quiet' | 'default'
  disabled: boolean
  /** Метод фасада run, вызываемый кликом. */
  action: FooterAction
  /** Kbd-чип внутри кнопки справа от лейбла (D-67, план 4.1-21). */
  kbd?: string
}

/** Иконка-переключатель лекционного режима (aria-pressed несёт рендер). */
export interface FooterLectureSpec {
  kind: 'lecture'
  testid: 'toggle-lecture'
  ariaLabel: string
  /** Клавиша переключения (№6) — подпись в aria-метке рендера. */
  kbd?: string
  /** Material Symbol глиф (UI-SPEC: co_present | wb_incandescent). */
  icon: string
}

export type FooterControlSpec = FooterButtonSpec | FooterLectureSpec

/** Глиф лекции: co_present («лекция у доски») — читается однозначно. */
const LECTURE: FooterLectureSpec = {
  kind: 'lecture',
  testid: 'toggle-lecture',
  ariaLabel: 'Лекционный режим',
  kbd: 'L',
  icon: 'co_present',
}

/**
 * Состав футера по сцене прогона — единственный источник порядка/вариантов/
 * действий: композиция обеих сцен одинаковая (№9), экран эпохи отличается
 * только действиями «Шага»/«Следующей эпохи» (advance — мост к следующей
 * эпохе) — состав, варианты и disabled не меняются.
 */
export function footerButtons(): FooterControlSpec[] {
  return [
    { kind: 'button', testid: 'btn-reset', label: 'Сброс', variant: 'quiet', disabled: false, action: 'reset', kbd: 'R' },
    {
      kind: 'button',
      testid: 'btn-sample-next',
      label: 'Следующий пример',
      variant: 'quiet',
      disabled: false,
      action: 'nextSampleStart',
      kbd: 'N',
    },
    {
      kind: 'button',
      testid: 'btn-epoch-next',
      label: 'Следующая эпоха',
      variant: 'quiet',
      disabled: false,
      action: 'nextEpochStart',
      kbd: 'E',
    },
    LECTURE,
    { kind: 'button', testid: 'btn-next', label: 'Шаг', variant: 'default', disabled: false, action: 'advance', kbd: 'Space' },
  ]
}
