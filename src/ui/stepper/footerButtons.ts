import type { RunScreen } from '../../run/types'

/**
 * Чистая модель футер-контролов прогона (4.1-05 Task 1, D-64 п.7; единая
 * композиция и kbd-карта — 4.1-09, замечания UAT 2026-12-03 №5/№6/№9):
 * состав, порядок, варианты, kbd и действия кнопок футера — данные, рендер
 * (FooterControls.tsx) и клики — e2e. Имя файла — предмет (кнопки футера),
 * не ствол компонента: FooterControls.tsx рядом — коллизия кейса на
 * кейс-инсензитивной ФС (TS1261).
 *
 * ЕДИНАЯ композиция ОБОИХ сцен (№9): [Сброс R][Следующий пример N][Следующая
 * эпоха E][лекция L][Шаг Space] — сцены различаются только действиями, не
 * составом. «Шаг» присутствует ВСЕГДА и единственный primary (kit default)
 * на всех экранах: на экране эпохи его advance — мост к startNextEpoch
 * (клик = следующая эпоха; №9 «никогда не пропадает — она запускает
 * следующую эпоху»). «Следующая эпоха» всегда quiet (№9: не меняет цвет);
 * на экране эпохи её advance — прежняя семантика кнопки, в walkthrough —
 * тихий прыжок nextEpochStart. «Следующий пример» никогда не disabled:
 * на границах (последний сэмпл / экран эпохи) nextSampleStart продолжает
 * прогон — первый пример эпохи N+1 (границы 4.1-09 Task 1). «Сброс» quiet.
 *
 * Kbd-карта полная (№6, подпись клавиши — второй строкой под названием в
 * рендере): Space/N/E/R на кнопках, L — у lecture-toggle (уходит в
 * aria-метку рендера). Тихие прыжки — план 01: пакетная механика
 * execOp(false), история лосса непрерывна.
 */

/** Действие кнопки — метод фасада прогона (план 01: тихие прыжки). */
export type FooterAction = 'reset' | 'nextSampleStart' | 'nextEpochStart' | 'advance'

/** Сцена прогона, от которой зависит состав/состояние контролов. */
export interface FooterScene {
  screen: RunScreen
  /** 0-based индекс текущего сэмпла. */
  sampleIndex: number
  /** Сэмплов в эпохе (спек урока). */
  sampleCount: number
}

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
  /** Kbd-чип второй строкой под лейблом (подсказки клавиш — НА кнопках). */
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
export function footerButtons(scene: FooterScene): FooterControlSpec[] {
  const epochEnd = scene.screen === 'epoch-end'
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
      action: epochEnd ? 'advance' : 'nextEpochStart',
      kbd: 'E',
    },
    LECTURE,
    { kind: 'button', testid: 'btn-next', label: 'Шаг', variant: 'default', disabled: false, action: 'advance', kbd: 'Space' },
  ]
}
