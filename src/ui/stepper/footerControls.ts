import type { RunScreen } from '../../run/types'

/**
 * Чистая модель футер-контролов прогона (4.1-05 Task 1, D-64 п.7): состав,
 * порядок, варианты и disabled-правила кнопок футера — данные, рендер
 * (FooterControls.tsx) и клики — e2e (план 05 Task 4). Первичная CTA
 * walkthrough — «Шаг» (primary, Kbd-чип Space на кнопке); на экране эпохи
 * primary-слот занимает «Следующая эпоха» (testid btn-epoch-next сохранён,
 * клик = следующая эпоха), «Шаг» скрыт — заливка primary на экране
 * единственная (kit Button default).
 *
 * RED-заглушка Task 1 (tracer, tdd): контракт объявлен юнит-гейтами
 * footerControls.test.ts — реализация следует отдельным feat-коммитом
 * того же задания (прецедент formulaTokens, план 4.1-04).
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

export function footerControls(_scene: FooterScene): FooterControlSpec[] {
  return []
}
