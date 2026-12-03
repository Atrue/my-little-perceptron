import { describe, expect, it } from 'vitest'
import { LESSON1_SCENARIO, LESSON2_SCENARIO, SPIRAL_SCENARIO } from '../../run/scenario'
import { datasetColumns } from './datasetColumns'

/**
 * Колонки датасета адаптивны из спека (UI-SPEC фазы 4, режим «Таблица»):
 * L1 — `x | y | ŷ | ✓`, L2 — `x₁ | x₂ | z | ŷ | ✓` (переменная плоскости),
 * L3 — `x₁ | x₂ | y | ŷ | ✓`. Подписи входов и цели таблицы «Примеров» и
 * scatter-осей (scatterAxesLabel) — из одного источника.
 */
describe('datasetColumns: колонки датасета — переменные урока (адаптивно из спека)', () => {
  it('урок 1 (1 вход): вход x без индекса, цель y', () => {
    expect(datasetColumns(LESSON1_SCENARIO)).toEqual({ inputs: ['x'], target: 'y' })
  })

  it('урок 2 (2 входа): x1, x2; цель — переменная плоскости z (datasetMeta.target)', () => {
    expect(datasetColumns(LESSON2_SCENARIO)).toEqual({ inputs: ['x1', 'x2'], target: 'z' })
  })

  it('урок 3 (2 входа): x1, x2; цель y (метки классов)', () => {
    expect(datasetColumns(SPIRAL_SCENARIO)).toEqual({ inputs: ['x1', 'x2'], target: 'y' })
  })

  it('цель без datasetMeta.target — по умолчанию y; входы — по размерности x сэмпла', () => {
    // мета без цели (UAT 2026-12-03 №4: поле note удалено из контракта,
    // datasetMeta сужен до target) — интент «цель по умолчанию y» сохранён
    const noMeta: Parameters<typeof datasetColumns>[0] = { ...LESSON1_SCENARIO, datasetMeta: {} }
    expect(datasetColumns(noMeta).target).toBe('y')
    const wide: Parameters<typeof datasetColumns>[0] = {
      ...LESSON2_SCENARIO,
      samples: [{ x: [1, 2, 3], y: 0 }],
      net: [{ inputs: 3, units: 1, activation: 'identity' }],
    }
    expect(datasetColumns(wide).inputs).toEqual(['x1', 'x2', 'x3'])
  })
})
