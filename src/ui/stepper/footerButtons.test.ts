import { describe, expect, it } from 'vitest'
import { footerButtons, type FooterControlSpec } from './footerButtons'

/**
 * Гейты контракта футер-контролов (4.1-09, замечания UAT 2026-12-03 №5/№6/№9;
 * D-64 п.7): состав, порядок, варианты, kbd-карта и действия кнопок — чистая
 * модель; рендер (FooterControls.tsx), клавиатурный хендлер и клики — e2e.
 * ЕДИНАЯ композиция обеих сцен — «Шаг» никогда не пропадает (№9: на экране
 * эпохи он запускает следующую эпоху через advance-мост), «Следующий пример»
 * никогда не disabled (границы прогона ведут себя как «продолжить»), «Следующая
 * эпоха» всегда quiet (№9: не меняет цвет). «Шаг» — единственный primary
 * (kit default) на всех экранах. У каждой кнопки — привязанная клавиша (№6):
 * Space/N/E/R на кнопках, L — у lecture-toggle (в aria-метке рендера).
 */

const WALKTHROUGH_MID = { screen: 'walkthrough' as const, sampleIndex: 0, sampleCount: 10 }
const WALKTHROUGH_LAST = { screen: 'walkthrough' as const, sampleIndex: 9, sampleCount: 10 }
const EPOCH_END = { screen: 'epoch-end' as const, sampleIndex: 9, sampleCount: 10 }

const SCENES = [WALKTHROUGH_MID, WALKTHROUGH_LAST, EPOCH_END] as const

const testidsOf = (specs: FooterControlSpec[]): string[] => specs.map((s) => s.testid)

const buttonsOf = (specs: FooterControlSpec[]) =>
  specs.filter((s): s is Extract<FooterControlSpec, { kind: 'button' }> => s.kind === 'button')

describe('footerButtons — контракт кнопок футера (UAT 2026-12-03 №5/№6/№9)', () => {
  it('(а) единая композиция ОБОИХ сцен: [Сброс][Следующий пример][Следующая эпоха][лекция][Шаг] — «Шаг» никогда не пропадает (№9)', () => {
    for (const scene of SCENES) {
      expect(testidsOf(footerButtons(scene)), `сцена ${scene.screen}`).toEqual([
        'btn-reset',
        'btn-sample-next',
        'btn-epoch-next',
        'toggle-lecture',
        'btn-next',
      ])
    }
  })

  it('(б) kbd-карта полная (№6): Space у «Шага», N у «Следующего примера», E у «Следующей эпохи», R у «Сброса», L у лекции', () => {
    for (const scene of SCENES) {
      const buttons = buttonsOf(footerButtons(scene))
      const kbdByTestid = Object.fromEntries(buttons.map((b) => [b.testid, b.kbd]))
      expect(kbdByTestid, `сцена ${scene.screen}`).toEqual({
        'btn-reset': 'R',
        'btn-sample-next': 'N',
        'btn-epoch-next': 'E',
        'btn-next': 'Space',
      })
      const lecture = footerButtons(scene).find((s) => s.kind === 'lecture')
      expect(lecture, 'lecture-toggle несёт kbd L (подпись в aria-метке рендера)').toMatchObject({
        testid: 'toggle-lecture',
        ariaLabel: 'Лекционный режим',
        kbd: 'L',
      })
    }
  })

  it('(в) варианты на обеих сценах: «Шаг» default — единственный primary; «Следующая эпоха» quiet (№9: не меняет цвет); «Сброс» quiet', () => {
    for (const scene of SCENES) {
      const buttons = buttonsOf(footerButtons(scene))
      const variantByTestid = Object.fromEntries(buttons.map((b) => [b.testid, b.variant]))
      expect(variantByTestid, `сцена ${scene.screen}`).toEqual({
        'btn-reset': 'quiet',
        'btn-sample-next': 'quiet',
        'btn-epoch-next': 'quiet',
        'btn-next': 'default',
      })
    }
  })

  it('(г) «Следующий пример» disabled=false на всех сценах (№9): последний сэмпл и экран эпохи — тихий прыжок к эпохе N+1', () => {
    for (const scene of SCENES) {
      const sampleNext = buttonsOf(footerButtons(scene)).find((b) => b.testid === 'btn-sample-next')
      expect(sampleNext?.disabled, `сцена ${scene.screen}: прыжок живёт на границах`).toBe(false)
    }
  })

  it('(д) RU-лейблы Copywriting Contract неизменны', () => {
    const buttons = buttonsOf(footerButtons(WALKTHROUGH_MID))
    expect(buttons.map((b) => b.label)).toEqual(['Сброс', 'Следующий пример', 'Следующая эпоха', 'Шаг'])
  })

  it('(е) действия: на экране эпохи «Шаг» и «Следующая эпоха» — advance (мост к startNextEpoch), «Следующий пример» — nextSampleStart; в walkthrough «Следующая эпоха» — nextEpochStart', () => {
    const epochActions = buttonsOf(footerButtons(EPOCH_END)).map((b) => [b.testid, b.action] as const)
    expect(epochActions).toEqual([
      ['btn-reset', 'reset'],
      ['btn-sample-next', 'nextSampleStart'],
      ['btn-epoch-next', 'advance'],
      ['btn-next', 'advance'],
    ])
    const walkActions = buttonsOf(footerButtons(WALKTHROUGH_MID)).map((b) => [b.testid, b.action] as const)
    expect(walkActions).toEqual([
      ['btn-reset', 'reset'],
      ['btn-sample-next', 'nextSampleStart'],
      ['btn-epoch-next', 'nextEpochStart'],
      ['btn-next', 'advance'],
    ])
  })
})
