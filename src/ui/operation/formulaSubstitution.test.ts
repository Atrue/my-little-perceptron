import { describe, expect, it } from 'vitest'
import type { StepRecord } from '../../tensor'
import { getRun, swapLesson } from '../../run/run'
import { buildStepRecord } from '../../run/stepRecords'
import { ETALON_LESSON1_SAMPLE_1 } from '../../run/etalon-constants'
import { LESSON1_SCENARIO, LESSON2_SCENARIO, SPIRAL_SCENARIO, type ScenarioModel } from '../../run/scenario'
import { formatKey } from '../../format'
import { substitutionLine, substitutionLines } from './formulaSubstitution'

/**
 * Юнит-гейты строки подстановки панели (re-ревью 2026-12-15, блок 5.1, план
 * 4.1-15): расшифровка «z = 1 · −4 = −4» — ВСЕГДА видимая строка под
 * формулой. Числа — ТОЛЬКО из записи шага: ожидания тестов собираются из
 * ЭТАЛОН-КОНСТАНТ сэмпла 1 и констант спека (датасет/стартовые веса/lr) —
 * не из литералов теста (NFR-02, единый источник чисел). Гейты: шаг 1
 * (матвек — пример владельца), пара «до → после» sgd, hop-подстановка
 * (запись опы-источника), нерезолвable → null (строка не рендерится),
 * векторные символы остаются глифами (число первого компонента — неверная
 * математика строки), построчность веера.
 */

/** Записи шагов ПРЕЗЕНТАЦИИ сэмпла 1 — настоящий путь advance() (панель). */
function presentationRecords(spec: ScenarioModel): NonNullable<ReturnType<typeof getRun>['currentRecord']>[] {
  swapLesson(spec.id)
  const r = getRun()
  const out: NonNullable<ReturnType<typeof getRun>['currentRecord']>[] = []
  for (let i = 0; i < spec.render.steps.length; i++) {
    r.advance()
    expect(r.currentRecord, `${spec.id}: запись шага ${String(i + 1)}`).not.toBeNull()
    out.push(r.currentRecord!)
  }
  return out
}

/** Записи walked-оп сэмпла 1 (скрытая loss-опа — bce — тоже даёт запись). */
function walkedRecords(spec: ScenarioModel): StepRecord[] {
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

const sample = LESSON1_SCENARIO.samples[0]!
// константы спека/эталона (не литералы теста): датасет, стартовые веса, lr
const X = sample.x[0]!
const Y = sample.y
const W = (LESSON1_SCENARIO.startWeights.w1 as number[][])[0]![0]!
const B = (LESSON1_SCENARIO.startWeights.b1 as number[])[0]!
const LR = LESSON1_SCENARIO.lr
const etalon = ETALON_LESSON1_SAMPLE_1

describe('formulaSubstitution — строка подстановки из записи шага (план 4.1-15, блок 5.1)', () => {
  it('шаг 1 урока 1 (matvec): «z = 1 · −4 = −4» — пример владельца из эталон-констант', () => {
    const records = presentationRecords(LESSON1_SCENARIO)
    const record = records[0]!
    expect(record.op).toBe('matvec')
    const z = (etalon[0]!.outputs as number[])[0]!
    expect(substitutionLines(record, record.formulas ?? [record.formula])).toEqual([
      [`z = ${formatKey(W)} · ${formatKey(X)} = ${formatKey(z)}`],
    ])
    expect(substitutionLine(record, 'z = W · x')).toBe(`z = ${formatKey(W)} · ${formatKey(X)} = ${formatKey(z)}`)
  })

  it('add/mse/mse-grad/add-grad урока 1: операнды и итог — числа записи (эталон-константы)', () => {
    const records = presentationRecords(LESSON1_SCENARIO)
    const z1 = (etalon[0]!.outputs as number[])[0]!
    const z2 = (etalon[1]!.outputs as number[])[0]!
    const L = (etalon[2]!.outputs as number[])[0]!
    const dyhat = (etalon[3]!.outputs as number[])[0]!
    expect(substitutionLine(records[1]!, 'ŷ = z + b')).toBe(`ŷ = ${formatKey(z1)} + ${formatKey(B)} = ${formatKey(z2)}`)
    expect(substitutionLine(records[2]!, 'ŷ = z + b')).toBe(`ŷ = ${formatKey(z1)} + ${formatKey(B)} = ${formatKey(z2)}`)
    expect(substitutionLine(records[3]!, '∂ŷ = 2 · (ŷ − y)')).toBe(`∂ŷ = 2 · (${formatKey(z2)} − ${formatKey(Y)}) = ${formatKey(dyhat)}`)
    // восходящий ∂z достаётся биасу без изменений (∂b = ∂z = −2 — эталон add-grad)
    const db = (etalon[4]!.outputs as number[])[0]!
    expect(substitutionLine(records[5]!, '∂b1 = ∂z')).toBe(`∂b1 = ${formatKey(db)} = ${formatKey(db)}`)
    // mse — скрытая loss-опа (запись walked-опы, презентационного шага нет):
    // «L = (1.000 − 2.000)^2 = 1.000» — степень остаётся в расшифровке
    const mse = walkedRecords(LESSON1_SCENARIO)[2]!
    expect(mse.op).toBe('mse')
    expect(substitutionLine(mse, mse.formula)).toBe(`L = (${formatKey(z2)} − ${formatKey(Y)})^2 = ${formatKey(L)}`)
  })
  it('hop-шаг (s5, приход ∂ŷ): подстановка из записи опы-источника — числа mse-grad', () => {
    const records = presentationRecords(LESSON1_SCENARIO)
    const record = records[4]!
    expect(record.op, 'hop s5 — источник mse-grad').toBe('mse-grad')
    const z2 = (etalon[1]!.outputs as number[])[0]!
    const dyhat = (etalon[3]!.outputs as number[])[0]!
    expect(substitutionLines(record, record.formulas ?? [record.formula])).toEqual([
      [`∂ŷ = 2 · (${formatKey(z2)} − ${formatKey(Y)}) = ${formatKey(dyhat)}`],
    ])
  })

  it('веер урока 1: построчно — обе строки с подстановкой, числа эталона (∂w1,1 = 8, ∂x = −2)', () => {
    const records = presentationRecords(LESSON1_SCENARIO)
    const record = records[6]!
    expect(record.op).toBe('matvec-grad')
    expect(record.formulas).toEqual(['∂w1,1 = x · ∂z', '∂x = W · ∂z'])
    const dz = (etalon[4]!.outputs as number[])[0]!
    const dW = (etalon[5]!.grads!['∂L/∂W'] as number[][])[0]![0]!
    const dx = (etalon[5]!.grads!['∂L/∂x'] as number[])[0]!
    expect(substitutionLines(record, record.formulas!)).toEqual([
      [`∂w1,1 = ${formatKey(X)} · ${formatKey(dz)} = ${formatKey(dW)}`],
      [`∂x = W · ${formatKey(dz)} = ${formatKey(dx)}`],
    ])  })

  it('sgd урока 1: пара «до → после» — итог несёт значение ПОСЛЕ (число ленты)', () => {
    const records = presentationRecords(LESSON1_SCENARIO)
    const record = records[8]!
    expect(record.op).toBe('sgd')
    const before = (etalon[6]!.outputs as number[])[0]!
    const after = (etalon[6]!.outputs as number[])[1]!
    const dW = (etalon[5]!.grads!['∂L/∂W'] as number[][])[0]![0]!
    expect(substitutionLine(record, 'W = W − η · ∂w1,1')).toBe(
      `W = ${formatKey(before)} − ${formatKey(LR)} · ${formatKey(dW)} = ${formatKey(after)}`,
    )
  })

  it('нерезолвable скаляр → null (строка не рендерится, не падает); без «=» → null', () => {
    const records = presentationRecords(LESSON1_SCENARIO)
    // граница «y» входит в словарь любой записи, но в записи matvec числа y
    // нет — скаляр не резолвится локально, строка не строится
    expect(substitutionLine(records[0]!, '∂ŷ = 2 · (ŷ − y)')).toBeNull()
    // нет «=» — не равенство с LHS, строки подстановки нет
    expect(substitutionLine(records[0]!, 'z')).toBeNull()
  })

  it('векторный результат спирали — построчные строки компонент (решение владельца 2026-12-21, ревью CodeRabbit PR #5); скаляры — числом; матрица — без итога', () => {
    const records = presentationRecords(SPIRAL_SCENARIO)
    const matvec = records[0]!
    // z1 — вектор 3: по строке на компоненту, термы строки матвека числами
    // (строка матрицы × x), итог — компонента записи
    const lines = substitutionLines(matvec, matvec.formulas ?? [matvec.formula])[0]!
    expect(lines).toHaveLength(3)
    const w1 = SPIRAL_SCENARIO.startWeights.w1 as number[][]
    const x0 = SPIRAL_SCENARIO.samples[0]!.x
    const z1 = walkedRecords(SPIRAL_SCENARIO)[0]!.outputs.values as number[]
    expect(lines[0]).toBe(
      `z1,1 = ${formatKey(w1[0]![0]!)} · ${formatKey(x0[0]!)} + ${formatKey(w1[0]![1]!)} · ${formatKey(x0[1]!)} = ${formatKey(z1[0]!)}`,
    )
    expect(lines[1]).toContain(`z1,2 = ${formatKey(w1[1]![0]!)} · `)
    expect(lines[2]).toContain(`z1,3 = ${formatKey(w1[2]![0]!)} · `)
    expect(lines.every((l) => l.endsWith(`= ${formatKey(z1[lines.indexOf(l)]!)}`)), 'итог — компонента записи').toBe(true)
    const sigmoid = records[17]!
    // sigmoid-grad (s18 цепочки 33 — план 4.1-24): ∂z3 — скаляр — одна строка
    const sLines = substitutionLines(sigmoid, sigmoid.formulas ?? [sigmoid.formula])[0]!
    expect(sLines).toHaveLength(1)
    expect(sLines[0]).toContain('ŷ(1 − ŷ) · ')
    // BCE (скрытая loss-опа — записи walked-опы, презентационного шага нет):
    // оба операнда скалярны и в записи — полная подстановка
    const bce = walkedRecords(SPIRAL_SCENARIO)[9]!
    expect(bce.op).toBe('bce')
    const bceLine = substitutionLine(bce, bce.formula)
    expect(bceLine).toMatch(/^L = −\[[\d.]+ · ln [\d.]+ \+ \(1 − [\d.]+\) · ln\(1 − [\d.]+\)\] = /)
  })

  it('матричный результат (∂W спирали) — строка БЕЗ скалярного итога (ревью CodeRabbit PR #5: хвост «первый компонент» — неверная математика)', () => {
    const records = presentationRecords(SPIRAL_SCENARIO)
    // s27 — приход L2 (источник — matvec-grad L2, формула ∂W2[j,i]…)
    const gradW2 = records.find((r) => r.op === 'matvec-grad' && r.layer === 2)!
    const lines = substitutionLines(gradW2, gradW2.formulas ?? [gradW2.formula])
    expect(lines[0]).not.toBeNull()
    expect(lines[0]!.join('\n'), 'нет скалярного хвоста после последнего «=»').not.toMatch(/= [-−\d.]+$/)
    expect(lines[0]![0]).toContain('∂W2[j,i]')
    // вторая строка пары «∂a1 = W2ᵀ · ∂z2» — векторный результат: скелет
    // глифами с селектором компоненты НА ПРОИЗВЕДЕНИИ ((W2ᵀ · ∂z2)[1] —
    // скаляр слева = компонента векторного произведения справа; голый скелет
    // давал «скаляр = вектор», ревью PR #5, третий заход), итог — компонента
    // записи
    expect(lines[1]).not.toBeNull()
    const dA1 = gradW2.grads!['∂L/∂a1'] as number[]
    expect(lines[1]).toHaveLength(3)
    expect(lines[1]![0]).toBe(`∂a1,1 = (W2ᵀ · ∂z2)[1] = ${formatKey(dA1[0]!)}`)
    expect(lines[1]![2]).toBe(`∂a1,3 = (W2ᵀ · ∂z2)[3] = ${formatKey(dA1[2]!)}`)
  })

  it('урок 2: каждая строка каждого шага строится или честно null (драйвер трёх уроков); числа резолвятся', () => {
    for (const spec of [LESSON1_SCENARIO, LESSON2_SCENARIO, SPIRAL_SCENARIO] as const) {
      const records = presentationRecords(spec)
      for (const [i, record] of records.entries()) {
        const lines = record.formulas ?? [record.formula]
        for (const lineGroup of substitutionLines(record, lines)) {
          if (lineGroup === null) continue
          for (const line of lineGroup) {
            expect(line.startsWith(' '), `${spec.id} шаг ${String(i + 1)}: строка «${line}» без мусора`).toBe(false)
            expect(line.includes('='), `${spec.id} шаг ${String(i + 1)}: строка — равенство`).toBe(true)
          }
        }
      }
    }
  })
})
