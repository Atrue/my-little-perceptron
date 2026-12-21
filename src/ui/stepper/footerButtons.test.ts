import { describe, expect, it } from 'vitest'
import { footerButtons, type FooterControlSpec } from './footerButtons'

/**
 * Гейты контракта футер-контролов (4.1-09, замечания UAT 2026-12-03 №5/№6/№9;
 * D-64 п.7; ревью 2026-12-15 — сцена убрана: состав статичен, экрана эпохи
 * нет): состав, порядок, варианты, kbd-карта и действия кнопок — чистая
 * модель; рендер (FooterControls.tsx), клавиатурный хендлер и клики — e2e.
 * ЕДИНАЯ композиция — «Шаг» никогда не пропадает (№9; на границе эпохи он
 * бесшовно стартует следующую), «Следующий пример» никогда не disabled
 * (границы прогона ведут себя как «продолжить»), «Следующая эпоха» всегда
 * quiet (№9: не меняет цвет). «Шаг» — единственный primary (kit default).
 * У каждой кнопки — привязанная клавиша (№6): Space/N/E/R на кнопках,
 * L — у lecture-toggle (в aria-метке рендера). Kbd-чипы рендерятся ВНУТРИ
 * кнопок СПРАВА от текста (блок 6.3 ревью 2026-12-18/D-67, план 4.1-21 —
 * суперседит «колонкой ПОД ними»); сами kbd-поля
 * остаются данными ЭТОЙ модели — контрактом рендера.
 */

const testidsOf = (specs: FooterControlSpec[]): string[] => specs.map((s) => s.testid)

const buttonsOf = (specs: FooterControlSpec[]) =>
  specs.filter((s): s is Extract<FooterControlSpec, { kind: 'button' }> => s.kind === 'button')

describe('footerButtons — контракт кнопок футера (UAT 2026-12-03 №5/№6/№9; ревью 2026-12-15)', () => {
  it('(а) единая композиция: [Сброс][Следующий пример][Следующая эпоха][лекция][Шаг] — «Шаг» никогда не пропадает (№9)', () => {
    expect(testidsOf(footerButtons())).toEqual([
      'btn-reset',
      'btn-sample-next',
      'btn-epoch-next',
      'toggle-lecture',
      'btn-next',
    ])
  })

  it('(б) kbd-карта полная (№6): Space у «Шага», N у «Следующего примера», E у «Следующей эпохи», R у «Сброса», L у лекции', () => {
    const buttons = buttonsOf(footerButtons())
    const kbdByTestid = Object.fromEntries(buttons.map((b) => [b.testid, b.kbd]))
    expect(kbdByTestid).toEqual({
      'btn-reset': 'R',
      'btn-sample-next': 'N',
      'btn-epoch-next': 'E',
      'btn-next': 'Space',
    })
    const lecture = footerButtons().find((s) => s.kind === 'lecture')
    expect(lecture, 'lecture-toggle несёт kbd L (подпись в aria-метке рендера)').toMatchObject({
      testid: 'toggle-lecture',
      ariaLabel: 'Лекционный режим',
      kbd: 'L',
    })
  })

  it('(в) варианты: «Шаг» default — единственный primary; «Следующая эпоха» quiet (№9: не меняет цвет); «Сброс» quiet', () => {
    const buttons = buttonsOf(footerButtons())
    const variantByTestid = Object.fromEntries(buttons.map((b) => [b.testid, b.variant]))
    expect(variantByTestid).toEqual({
      'btn-reset': 'quiet',
      'btn-sample-next': 'quiet',
      'btn-epoch-next': 'quiet',
      'btn-next': 'default',
    })
  })

  it('(г) «Следующий пример» disabled=false (№9): границы прогона — тихий прыжок «продолжить»', () => {
    const sampleNext = buttonsOf(footerButtons()).find((b) => b.testid === 'btn-sample-next')
    expect(sampleNext?.disabled, 'прыжок живёт на границах').toBe(false)
  })

  it('(д) RU-лейблы Copywriting Contract неизменны', () => {
    const buttons = buttonsOf(footerButtons())
    expect(buttons.map((b) => b.label)).toEqual(['Сброс', 'Следующий пример', 'Следующая эпоха', 'Шаг'])
  })

  it('(е) действия: границы бесшовны (ревью 2026-12-15) — «Следующая эпоха» всегда nextEpochStart, «Шаг» — advance, «Следующий пример» — nextSampleStart', () => {
    const actions = buttonsOf(footerButtons()).map((b) => [b.testid, b.action] as const)
    expect(actions).toEqual([
      ['btn-reset', 'reset'],
      ['btn-sample-next', 'nextSampleStart'],
      ['btn-epoch-next', 'nextEpochStart'],
      ['btn-next', 'advance'],
    ])
  })

  it('(ж) kbd-поля — контракт рендера (6.3 re-ревью 2026-12-15): непустая подпись у каждой кнопки — чип выводится СНАРУЖИ, колонкой ПОД кнопкой', () => {
    for (const button of buttonsOf(footerButtons())) {
      expect(button.kbd?.length ?? 0, `${button.testid} — kbd-поле непустое (рендер вывесит чип под кнопкой)`).toBeGreaterThan(0)
    }
  })
})
