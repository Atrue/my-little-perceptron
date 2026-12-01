import { describe, expect, it } from 'vitest'
import { footerControls, type FooterControlSpec } from './footerControls'

/**
 * Гейты контракта футер-контролов (4.1-05 Task 1, D-64 п.7): состав, порядок,
 * варианты, disabled-правила и действия кнопок — чистая модель; рендер
 * (FooterControls.tsx), клавиатурный хендлер и клики — e2e (план 05 Task 4).
 * Первичная CTA walkthrough — «Шаг» (primary, Kbd-чип Space); на экране эпохи
 * primary-слот занимает «Следующая эпоха» (btn-epoch-next — семантика
 * сохранена), «Шаг» скрыт: заливка primary на экране единственная (kit
 * Button default).
 */

const WALKTHROUGH_MID = { screen: 'walkthrough' as const, sampleIndex: 0, sampleCount: 10 }
const WALKTHROUGH_LAST = { screen: 'walkthrough' as const, sampleIndex: 9, sampleCount: 10 }
const EPOCH_END = { screen: 'epoch-end' as const, sampleIndex: 9, sampleCount: 10 }

const testidsOf = (specs: FooterControlSpec[]): string[] => specs.map((s) => s.testid)

const buttonsOf = (specs: FooterControlSpec[]) =>
  specs.filter((s): s is Extract<FooterControlSpec, { kind: 'button' }> => s.kind === 'button')

describe('footerControls — контракт кнопок футера (D-64 п.7)', () => {
  it('(а) walkthrough: порядок [Сброс][Следующий пример][Следующая эпоха][лекция][Шаг]; варианты quiet×3 + primary', () => {
    const specs = footerControls(WALKTHROUGH_MID)
    expect(testidsOf(specs)).toEqual(['btn-reset', 'btn-sample-next', 'btn-epoch-next', 'toggle-lecture', 'btn-next'])
    const buttons = buttonsOf(specs)
    expect(buttons.map((b) => b.variant)).toEqual(['quiet', 'quiet', 'quiet', 'default'])
    expect(buttons.every((b) => !b.disabled), 'в середине walkthrough нет disabled').toBe(true)
  })

  it('(б) RU-лейблы Copywriting Contract; у «Шага» Kbd-чип Space; лекция — icon-toggle с aria', () => {
    const specs = footerControls(WALKTHROUGH_MID)
    const buttons = buttonsOf(specs)
    expect(buttons.map((b) => b.label)).toEqual(['Сброс', 'Следующий пример', 'Следующая эпоха', 'Шаг'])
    const step = buttons.find((b) => b.testid === 'btn-next')
    expect(step?.kbd, 'подсказка клавиши — НА кнопке «Шаг»').toBe('Space')
    const lecture = specs.find((s) => s.kind === 'lecture')
    expect(lecture, 'лекция — иконка-переключатель c aria-label').toMatchObject({
      testid: 'toggle-lecture',
      ariaLabel: 'Лекционный режим',
    })
  })

  it('(в) walkthrough на последнем сэмпле: «Следующий пример» disabled — прыгать некуда', () => {
    const sampleNext = buttonsOf(footerControls(WALKTHROUGH_LAST)).find((b) => b.testid === 'btn-sample-next')
    expect(sampleNext?.disabled, 'последний сэмпл эпохи — тихого прыжка нет').toBe(true)
  })

  it('(г) экран эпохи: primary-слот — «Следующая эпоха» (btn-epoch-next), «Шаг» скрыт, «Следующий пример» disabled', () => {
    const specs = footerControls(EPOCH_END)
    expect(testidsOf(specs), '«Шаг» на экране эпохи не рендерится — заливка primary единственная').not.toContain('btn-next')
    const epochNext = buttonsOf(specs).find((b) => b.testid === 'btn-epoch-next')
    expect(epochNext?.variant, 'btn-epoch-next — primary-слот экрана эпохи').toBe('default')
    expect(epochNext?.action, 'клик = следующая эпоха (advance на экране эпохи — мост к startNextEpoch)').toBe('advance')
    const sampleNext = buttonsOf(specs).find((b) => b.testid === 'btn-sample-next')
    expect(sampleNext?.disabled, 'на экране эпохи прыжок по сэмплам недоступен').toBe(true)
  })

  it('(д) действия кнопок — методы фасада прогона (тихие прыжки плана 01)', () => {
    const actions = buttonsOf(footerControls(WALKTHROUGH_MID)).map((b) => [b.testid, b.action] as const)
    expect(actions).toEqual([
      ['btn-reset', 'reset'],
      ['btn-sample-next', 'nextSampleStart'],
      ['btn-epoch-next', 'nextEpochStart'],
      ['btn-next', 'advance'],
    ])
  })
})
