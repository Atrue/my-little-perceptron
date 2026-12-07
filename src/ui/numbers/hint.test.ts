import { describe, expect, it } from 'vitest'
import { MINUS } from '../../format'
import { ETALON_LESSON1_SAMPLE_1 } from '../../run/etalon-constants'
import { getRun, swapLesson } from '../../run/run'
import { buildStepRecord } from '../../run/stepRecords'
import { LESSON1_SCENARIO, LESSON2_SCENARIO, SPIRAL_SCENARIO, type ScenarioModel } from '../../run/scenario'
import type { StepRecord } from '../../tensor'
import { buildHintData } from './hint'
import { flattenTensorValues } from './resolve'

/**
 * Тултипы tier 1 — формула подстановки ВЫХОДА операции (WINDOWS #6, 04-08).
 * До плана раскрытие выхода не знало kinds identity / mse / mse-grad /
 * identity-grad / add-grad / matvec-grad: на линейных уроках (identity + MSE,
 * D-51) выход оставался без формулы. С плана 4.1-11 (UAT 2026-12-03 №8)
 * backward-опа слоя расщеплена: add-grad — лист-раскрытие от восходящего
 * градиента (∂L/∂b = ∂L/∂z), matvec-grad — прежнее раскрытие matvec-grad-w.
 * Числа формул — снапшоты записи шага, сами раскрытия — экспандеры src/tensor
 * (инвариант «drill-down = движок» — expanders.test.ts).
 *
 * Прогон гоняется через фасад run (синглтон): тултип читает символы слоёв и
 * живые тензоры именно текущего прогона. Числа формул — в формате экспандера
 * (4 значащие цифры без хвостовых нулей, display-минус): ожидаемые строки
 * записаны литерально для целых чисел сэмпла 1 и привязаны к числам записи
 * явными ассертами выше.
 */

/** Записи сэмпла 1 урока — по одной на walked-опу (7 у линейных уроков;
 *  21 у спирали; каждая walked-опа — один клик «Шаг», план 4.1-10). */
function sampleRecords(spec: ScenarioModel): StepRecord[] {
  swapLesson(spec.id)
  const out: StepRecord[] = []
  const cursor = getRun().activeCursor
  while (!cursor.done) {
    const op = cursor.opIndex
    cursor.advance()
    out.push(buildStepRecord(cursor, op, spec))
  }
  return out
}

/** Число выхода записи шага: первый элемент; sgd — «после» (пара «до → после»). */
function resultOf(record: StepRecord): number {
  const flat = flattenTensorValues(record.outputs.values)
  return record.op === 'sgd' ? flat.at(-1)! : flat[0]!
}

/** Тултип первого числа выхода операции (ref — как в панели операции). */
function outputFormula(record: StepRecord): string | null {
  return buildHintData(record, `${record.outputs.sym}[0]`)?.formula ?? null
}

/** Результат формулы — число после последнего «= » (display-минус → ASCII). */
function formulaResult(formula: string): number {
  return Number(formula.slice(formula.lastIndexOf('= ') + 2).replaceAll(MINUS, '-'))
}

describe('тултип выхода операции — формула подстановки (WINDOWS #6)', () => {
  it('урок 1: все 7 шагов дают формулу, которая приводит к числу выхода записи', () => {
    const records = sampleRecords(LESSON1_SCENARIO)
    expect(records.map((r) => r.op)).toEqual(ETALON_LESSON1_SAMPLE_1.map((s) => s.op))
    for (const [i, record] of records.entries()) {
      const formula = outputFormula(record)
      const step = `шаг ${String(i + 1)} (${record.op})`
      expect(formula, `${step}: тултип выхода несёт формулу`).toEqual(expect.any(String))
      // числа сэмпла 1 урока 1 короткие (целые и 0.84) — формат экспандера без потерь
      expect(formulaResult(formula!), `${step}: формула приводит к числу выхода`).toBe(resultOf(record))
    }
  })

  it('урок 1, сэмпл 1: формулы подстановка чисел эталона NFR-02 (backward-опы — add-grad и matvec-grad)', () => {
    const records = sampleRecords(LESSON1_SCENARIO)
    expect(records).toHaveLength(7)
    // привязка литералов ниже к эталон-константам сэмпла 1 (x = −4 → y = 2)
    const out = (op: number): number => (ETALON_LESSON1_SAMPLE_1[op]!.outputs as number[])[0]!
    const dW = (ETALON_LESSON1_SAMPLE_1[5]!.outputs as number[][])[0]![0]!
    expect([out(1), LESSON1_SCENARIO.samples[0]!.y, out(2), out(3), LESSON1_SCENARIO.samples[0]!.x[0], dW]).toEqual([
      1, 2, 1, -2, -4, 8,
    ])
    // порядок в массиве — шаги 3–7 сэмпла: mse, mse-grad, add-grad, matvec-grad, sgd
    expect([
      outputFormula(records[2]!),
      outputFormula(records[3]!),
      outputFormula(records[4]!),
      outputFormula(records[5]!),
    ]).toEqual([
      '(ŷ[0] − y[0])·(ŷ[0] − y[0]) = (1 − 2)·(1 − 2) = 1',
      '2·(ŷ[0] − y[0]) = 2·(1 − 2) = −2',
      '∂L/∂b[0] = ∂L/∂z[0] = −2',
      '∂L/∂z[0]·x[0] = −2·−4 = 8',
    ])
  })

  it('урок 2: matvec-grad — плоский индекс выхода выбирает столбец входа (x[0], x[1])', () => {
    const records = sampleRecords(LESSON2_SCENARIO)
    const record = records[5]!
    expect(record.op).toBe('matvec-grad')
    // входы записи: восходящий градиент ∂L/∂z, затем вход слоя x (2 входа)
    const dz = flattenTensorValues(record.inputs[0]!.values)
    const x = flattenTensorValues(record.inputs[1]!.values)
    const dW = flattenTensorValues(record.outputs.values)
    // первый сэмпл урока 2: (−1, −1) → ∂L/∂z = 16, ∂L/∂W = (−16, −16)
    expect([dz, x, dW]).toEqual([[16], [-1, -1], [-16, -16]])
    const formulas = [0, 1].map((i) => buildHintData(record, `${record.outputs.sym}[${String(i)}]`)?.formula ?? null)
    expect(formulas).toEqual(['∂L/∂z[0]·x[0] = 16·−1 = −16', '∂L/∂z[0]·x[1] = 16·−1 = −16'])
  })

  it('уроки 1 и 2 (без активации + MSE): каждая операция даёт формулу подстановки', () => {
    for (const spec of [LESSON1_SCENARIO, LESSON2_SCENARIO]) {
      const records = sampleRecords(spec)
      expect(records.length).toBe(7)
      for (const [i, record] of records.entries()) {
        expect(outputFormula(record), `${spec.id}, шаг ${String(i + 1)} (${record.op})`).toEqual(expect.any(String))
      }
    }
  })

  it('спираль: формулы прежних кейсов на месте; градиенты активаций — известный пробел вне плана 04-08', () => {
    const records = sampleRecords(SPIRAL_SCENARIO)
    const gaps: string[] = []
    for (const [i, record] of records.entries()) {
      const step = `${String(i + 1)} (${record.op})`
      const formula = outputFormula(record)
      if (record.op === 'sigmoid-grad' || record.op === 'tanh-grad') {
        // в записи activate-grad нет снапшота выхода активации — формула не
        // собирается (так было и до плана); deferred-items.md фазы 04, №9
        if (formula === null) gaps.push(step)
      } else {
        expect(formula, `lesson-3-spiral, шаг ${step}`).toEqual(expect.any(String))
      }
    }
    expect(gaps).toEqual(['12 (sigmoid-grad)', '15 (tanh-grad)', '18 (tanh-grad)'])
  })

  it('числа-не-выходы (входы, ряды градиентов) формула не приписывается; ∂L/∂b — выход add-grad (формула есть)', () => {
    const records = sampleRecords(LESSON1_SCENARIO)
    // вход x на шаге matvec: значение есть, формулы нет
    const input = buildHintData(records[0]!, 'x[0]')
    expect(input?.value).toBe(-4)
    expect(input?.formula).toBeNull()
    // ∂L/∂b — ВЫХОД add-grad записи (UAT 2026-12-03 №8): формула-лист появилась
    const biasOut = buildHintData(records[4]!, '∂L/∂b[0]')
    expect(biasOut?.value).toBe(-2)
    expect(biasOut?.formula, 'выход add-grad — формула называет восходящий градиент').toBe('∂L/∂b[0] = ∂L/∂z[0] = −2')
    // восходящий градиент ∂L/∂z — вход add-grad записи, не выход: формулы нет
    const dzIn = buildHintData(records[4]!, '∂L/∂z[0]')
    expect(dzIn?.value).toBe(-2)
    expect(dzIn?.formula).toBeNull()
  })
})
