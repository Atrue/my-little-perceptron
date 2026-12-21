import { describe, expect, it } from 'vitest'
import { getRun, swapLesson } from '../../run/run'
import { LESSON1_SCENARIO, SPIRAL_SCENARIO } from '../../run/scenario'
import { ETALON_LESSON1_SAMPLE_1 } from '../../run/etalon-constants'
import { resolveRef } from './resolve'
import { drillTargetOf } from './drillOwnership'
import { substitutionLines } from '../operation/formulaSubstitution'
import { formatKey } from '../../format'
import type { StepRecord } from '../../tensor'

/**
 * Юнит-матрица drill-ownership урока 1 (план 4.1-20, ревью владельца
 * 2026-12-18 блок 2.2 + дополнение 5.1 + ответы владельца п.3): для
 * k = 0…9 (0 — начальный экран ДО первого клика) и КАЖДОГО кликабельного
 * элемента графа (x[0], W[0], op:matvec, b[0], op:add, ŷ, y, op:mse-grad):
 *  (0) КЛИКАБЕЛЬНО ВСЁ — ВСЕГДА: drill-цель валидна на любом k (ответ
 *      владельца 3 — некликабельность до первого шага была багом);
 *  (а) собственный шаг НЕ исполнен (шаг ≥ k): «н/д»-режим — слот записи
 *      пуст (значения НЕТ — не строка ошибки), формулы собственного шага
 *      доступны из спека всегда;
 *  (б) исполнен (шаг < k): замороженная запись собственного шага — формула
 *      шага + число из ETALON_LESSON1_SAMPLE_1: «·» → −4 «z = W · x» (с
 *      k = 1); «+» → 1 «ŷ = z + b» (с k = 2); ŷ → 1 (с k = 3, resultSym);
 *      «∂» → −2 (с k = 4);
 *  параметр (W/b): формула update-шага ВСЕГДА, значение — живой движок
 *  (стартовые константы до update; sgd «после» из эталона / живой bias —
 *  с k = 9); x/y — константы сэмпла, всегда с числом (данные спека).
 * Числа — только из эталона/данных спека/живого движка (NFR-02, magic-
 * литералов нет). Прогон — через фасад run (swapLesson → advance), как в
 * formulaTokens.test. На границе сэмпла (k = 9) слоты чисты («н/д» для
 * шагов нового сэмпла), панель остаётся на sgd — подстановка параметра
 * «до → после» живёт от замороженной записи update.
 */

const L1 = LESSON1_SCENARIO
const STEPS = L1.render.steps.length
const ETA = ETALON_LESSON1_SAMPLE_1

/** 8 кликабельных элементов графа урока 1 (ids спека — план 4.1-20). */
const ELEMENTS = ['x[0]', 'W[0]', 'op:matvec', 'b[0]', 'op:add', 'ŷ', 'y', 'op:mse-grad'] as const

const ETALON_SLOT_BY_OP: Readonly<Record<string, number>> = Object.fromEntries(ETA.map((e, i) => [e.op, i]))

const UPDATE_STEP = L1.render.steps.findIndex((s) => s.phase === 'update')

const START_W = (L1.startWeights.w1 as number[][])[0]![0]!
const START_B = (L1.startWeights.b1 as number[])[0]!

/** Lookup-запись без чисел: resolveRef заведомо мимо локальных статей —
 *  падает в живые глобальные тензоры прогона (тот же приём, что
 *  LIVE_LOOKUP_RECORD NumberDrilldown). */
const LIVE: StepRecord = {
  index: 0,
  op: 'live',
  layer: 0,
  phase: 'forward',
  formula: '',
  narrative: { ru: '' },
  inputs: [],
  outputs: { sym: '', shape: [0], values: [] },
  grads: null,
  changed: [],
}

const flat = (values: number[] | number[][]): number[] =>
  Array.isArray(values[0]) ? (values as number[][]).flat() : (values as number[])

/** Ключевое число эталон-опы (тот же предикат, что firstOpValue: sgd — «после»). */
const etalonKey = (i: number): number => {
  const f = flat(ETA[i]!.outputs)
  return ETA[i]!.op === 'sgd' ? f[f.length - 1]! : f[0]!
}

const roleOf = (nodeId: string): string => L1.render.nodes.find((n) => n.id === nodeId)!.role
const drillRefOf = (nodeId: string): string => L1.render.nodes.find((n) => n.id === nodeId)!.click!.drill

describe('Drill-ownership: матрица урока 1 — 9 шагов × 8 элементов + стартовый k = 0 (план 4.1-20)', () => {
  it('каждый k ∈ 0…9: цель валидна всегда; не исполнено → формулы спека + «н/д» (слот пуст); исполнено → формула + эталон-число', () => {
    swapLesson(L1.id)
    const run = getRun()
    for (let k = 0; k <= STEPS; k++) {
      for (const nodeId of ELEMENTS) {
        const ctx = `k=${String(k)} ${nodeId}`
        const target = drillTargetOf(L1, nodeId)
        // (0) кликабельно всё — всегда (включая стартовый экран k = 0)
        expect(target, `${ctx}: drill-цель валидна`).not.toBeNull()
        const role = roleOf(nodeId)
        if (role === 'const') {
          // x/y — константы АКТИВНОГО сэмпла: число всегда (данные спека;
          // с k = 9 граница сэмпла пройдена — активен следующий сэмпл)
          const sample = L1.samples[run.sampleIndex]!
          const expected = nodeId === 'x[0]' ? sample.x[0]! : sample.y
          expect(resolveRef(LIVE, drillRefOf(nodeId))?.value, `${ctx}: константа активного сэмпла всегда с числом`).toBe(expected)
          continue
        }
        expect(target!.kind, `${ctx}: цель — собственный шаг`).toBe('step')
        const s = target!.kind === 'step' ? target!.step : -1
        const own = L1.render.steps[s]!
        if (role === 'param') {
          // ПАРАМЕТР: формула update-шага всегда; значение — живой движок
          expect(s, `${ctx}: цель параметра — update-шаг`).toBe(UPDATE_STEP)
          expect(own.formula, `${ctx}: формула update-шага`).toBe('W = W − η · ∂w1,1')
          const live = resolveRef(LIVE, drillRefOf(nodeId))?.value
          if (k <= UPDATE_STEP) {
            const expected = nodeId === 'W[0]' ? START_W : START_B
            expect(live, `${ctx}: до update — стартовая константа (живой движок)`).toBe(expected)
          } else if (nodeId === 'W[0]') {
            expect(live, `${ctx}: после update — sgd «после» из эталона`).toBe(etalonKey(ETA.length - 1))
          } else {
            const db = (ETA[ETALON_SLOT_BY_OP['add-grad']!]!.outputs as number[])[0]!
            expect(live, `${ctx}: после update — живой bias (старт − η·∂b, оба из спека/эталона)`).toBe(START_B - L1.lr * db)
          }
          continue
        }
        const rec = run.sampleStepRecords[s] ?? null
        if (s < k && rec !== null) {
          // (б) ИСПОЛНЕН: замороженная запись собственного шага
          expect(rec.formula, `${ctx}: формула — собственному шагу`).toBe(own.formula)
          const etaIdx = ETALON_SLOT_BY_OP[rec.op]!
          expect(etaIdx, `${ctx}: запись — опа walkthrough`).toBeGreaterThanOrEqual(0)
          expect(resolveRef(rec, drillRefOf(nodeId))?.value, `${ctx}: число = эталону`).toBe(etalonKey(etaIdx))
        } else {
          // (а) НЕ ИСПОЛНЕН: «н/д»-режим — слота нет (значения нет, не строка
          // ошибки); формулы собственного шага — из спека
          expect(rec, `${ctx}: слот не исполнен → «н/д»`).toBeNull()
          expect(own.formulas.length, `${ctx}: формулы собственного шага из спека`).toBeGreaterThan(0)
          expect(resolveRef(LIVE, drillRefOf(nodeId)), `${ctx}: числа нет — «н/д» (не ошибка)`).toBeNull()
        }
      }
      if (k < STEPS) run.advance()
    }
  })

  it('примеры плана: «·» → −4 «z = W · x» с k = 1; «+» → 1 «ŷ = z + b» с k = 2; ŷ → 1 с k = 3 (resultSym); «∂» → −2 с k = 4', () => {
    swapLesson(L1.id)
    const run = getRun()
    const expectExecuted = (slot: number, ref: string, formula: string, etaIdx: number): void => {
      const rec = run.sampleStepRecords[slot]!
      expect(rec.formula).toBe(formula)
      expect(resolveRef(rec, ref)?.value).toBe(etalonKey(etaIdx))
    }
    run.advance()
    expectExecuted(0, 'z', 'z = W · x', ETALON_SLOT_BY_OP['matvec']!) // «·» → −4
    run.advance()
    expectExecuted(1, 'z', 'ŷ = z + b', ETALON_SLOT_BY_OP['add']!) // «+» → 1 (zPost)
    run.advance()
    expectExecuted(2, 'ŷ', 'ŷ = z + b', ETALON_SLOT_BY_OP['add']!) // ŷ → 1 (resultSym)
    run.advance()
    expectExecuted(3, '∂L/∂ŷ', '∂ŷ = 2 · (ŷ − y)', ETALON_SLOT_BY_OP['mse-grad']!) // «∂» → −2
  })

  it('resultSym: drill ŷ резолвится в собственном шаге s3 — override outputs.sym копии записи (числа эталона не тронуты)', () => {
    swapLesson(L1.id)
    const run = getRun()
    for (let i = 0; i < 3; i++) run.advance()
    const rec = run.sampleStepRecords[2]!
    expect(rec.op, 'запись-источник — add').toBe('add')
    expect(rec.outputs.sym, 'resultSym переименовал sym результата').toBe('ŷ')
    expect(resolveRef(rec, 'ŷ')?.value, 'ŷ = эталон add').toBe(etalonKey(ETALON_SLOT_BY_OP['add']!))
  })

  it('станции-сиблинги спирали (lit при anchor [0]) — собственный шаг, не null: клик op:tanh1[1] до первого шага открывает tanh-формулу (ревью CodeRabbit PR #5)', () => {
    // спираль: группы несут anchor [0] + lit [1]/[2] — lookup только по
    // anchor возвращал null, клик сиблинга оставался на текущей записи
    const S = SPIRAL_SCENARIO
    for (const nodeId of ['op:tanh1[1]', 'op:tanh1[2]', 'op:matvec2[1]', 'op:add2[2]']) {
      const target = drillTargetOf(S, nodeId)
      expect(target, `${nodeId}: цель валидна (не null)`).not.toBeNull()
      expect(target!.kind, `${nodeId}: цель — шаг`).toBe('step')
      const step = target!.kind === 'step' ? target!.step : -1
      const own = S.render.steps[step]!
      expect(
        own.anchor === nodeId || own.lit.includes(nodeId),
        `${nodeId}: шаг-владелец содержит станцию`,
      ).toBe(true)
      expect(own.ops.length, `${nodeId}: шаг с исполненными опами`).toBeGreaterThan(0)
    }
    // точные владельцы: tanh1-сиблинги → s4 (tanh-шаг, НЕ matvec-формула),
    // matvec2[1] → s6, add2[2] → s7 (индексы SPIRAL_STEP_TABLE)
    expect(drillTargetOf(S, 'op:tanh1[1]')).toEqual({ kind: 'step', step: 3 })
    expect(drillTargetOf(S, 'op:tanh1[2]')).toEqual({ kind: 'step', step: 3 })
    expect(drillTargetOf(S, 'op:matvec2[1]')).toEqual({ kind: 'step', step: 5 })
    expect(drillTargetOf(S, 'op:add2[2]')).toEqual({ kind: 'step', step: 6 })
    expect(S.render.steps[3]!.formula, 's4 — tanh-шаг').toBe('a1 = tanh(z1)')
  })

  it('параметр после update: подстановка «до → после» от замороженной записи update (до границы сэмпла — слот, на границе — запись sgd панели)', () => {    swapLesson(L1.id)
    const run = getRun()
    for (let i = 0; i < STEPS; i++) run.advance()
    expect(run.sampleStepRecords[UPDATE_STEP] ?? null, 'граница сэмпла: слоты чисты').toBeNull()
    expect(run.currentRecord?.op, 'панель остаётся на update').toBe('sgd')
    const sgdBefore = flat(ETA[ETA.length - 1]!.outputs)[0]!
    const sgdAfter = flat(ETA[ETA.length - 1]!.outputs).at(-1)!
    const dW = (ETA[ETALON_SLOT_BY_OP['matvec-grad']!]!.outputs as number[][])[0]![0]!
    const expected = `W = ${formatKey(sgdBefore)} − ${formatKey(L1.lr)} · ${formatKey(dW)} = ${formatKey(sgdAfter)}`
    expect(substitutionLines(run.currentRecord!, L1.render.steps[UPDATE_STEP]!.formulas)[0]?.[0], 'пара «до → после» — из эталона').toBe(
      expected,
    )
  })
})
