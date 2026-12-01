import type { RunScreen } from '../../run/types'

/**
 * Чистая модель футер-контролов прогона (4.1-05 Task 1, D-64 п.7): состав,
 * порядок, варианты и disabled-правила кнопок футера — данные, рендер
 * (FooterControls.tsx) и клики — e2e (план 05 Task 4). Имя файла — предмет
 * (кнопки футера), не ствол компонента: FooterControls.tsx рядом —
 * коллизия кейса на кейс-инсензитивной ФС (TS1261).
 * Первичная CTA walkthrough — «Шаг» (primary, Kbd-чип Space на кнопке, никогда не disabled —
 * forward-only); на экране эпохи primary-слот занимает «Следующая эпоха»
 * (testid btn-epoch-next сохранён, клик = следующая эпоха — advance на экране
 * эпохи мостит к startNextEpoch), «Шаг» скрыт — заливка primary на экране
 * единственная (kit Button default). «Следующий пример»/«Следующая эпоха» —
 * тихие прыжки плана 01 (nextSampleStart/nextEpochStart: пакетная механика
 * execOp(false) — история лосса непрерывна).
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
  /** Kbd-чип внутри кнопки после лейбла (подсказки клавиш — НА кнопках). */
  kbd?: string
}

/** Иконка-переключатель лекционного режима (aria-pressed несёт рендер). */
export interface FooterLectureSpec {
  kind: 'lecture'
  testid: 'toggle-lecture'
  ariaLabel: string
  /** Material Symbol глиф (UI-SPEC: co_present | wb_incandescent). */
  icon: string
}

export type FooterControlSpec = FooterButtonSpec | FooterLectureSpec

/** Глиф лекции: co_present («лекция у доски») — читается однозначно. */
const LECTURE: FooterLectureSpec = {
  kind: 'lecture',
  testid: 'toggle-lecture',
  ariaLabel: 'Лекционный режим',
  icon: 'co_present',
}

/**
 * Состав футера по сцене прогона — единственный источник порядка/вариантов:
 * walkthrough [Сброс][Следующий пример][Следующая эпоха][лекция][Шаг];
 * экран эпохи — без «Шага», «Следующая эпоха» в primary-варианте.
 */
export function footerButtons(scene: FooterScene): FooterControlSpec[] {
  if (scene.screen === 'epoch-end') {
    return [
      { kind: 'button', testid: 'btn-reset', label: 'Сброс', variant: 'quiet', disabled: false, action: 'reset' },
      {
        kind: 'button',
        testid: 'btn-sample-next',
        label: 'Следующий пример',
        variant: 'quiet',
        disabled: true,
        action: 'nextSampleStart',
      },
      {
        kind: 'button',
        testid: 'btn-epoch-next',
        label: 'Следующая эпоха',
        variant: 'default',
        disabled: false,
        action: 'advance',
      },
      LECTURE,
    ]
  }
  const lastSample = scene.sampleIndex + 1 >= scene.sampleCount
  return [
    { kind: 'button', testid: 'btn-reset', label: 'Сброс', variant: 'quiet', disabled: false, action: 'reset' },
    {
      kind: 'button',
      testid: 'btn-sample-next',
      label: 'Следующий пример',
      variant: 'quiet',
      disabled: lastSample,
      action: 'nextSampleStart',
    },
    {
      kind: 'button',
      testid: 'btn-epoch-next',
      label: 'Следующая эпоха',
      variant: 'quiet',
      disabled: false,
      action: 'nextEpochStart',
    },
    LECTURE,
    { kind: 'button', testid: 'btn-next', label: 'Шаг', variant: 'default', disabled: false, action: 'advance', kbd: 'Space' },
  ]
}
