import { describe, expect, it } from 'vitest'
import { getRun, swapLesson } from '../../run/run'
import { buildStepRecord } from '../../run/stepRecords'
import { ETALON_LESSON1_SAMPLE_1 } from '../../run/etalon-constants'
import { LESSON1_SCENARIO, LESSON2_SCENARIO, SPIRAL_SCENARIO, type ScenarioModel } from '../../run/scenario'
import type { StepRecord } from '../../tensor'
import { buildHintData } from '../numbers/hint'
import { resolveRef } from '../numbers/resolve'
import { formulaTokens, KEY_SYMBOL_CAP, normalizeSym, symToAscii } from './formulaTokens'

/**
 * Юнит-гейты интерактивной формулы панели операции (D-64 п.8, план 4.1-04
 * Task 1; план 4.1-15 — мост нотации + построчные формулы): параметризация
 * тремя спеками библиотеки — на КАЖДУЮ операцию каждого урока (записи
 * сэмпла 1) и на КАЖДУЮ СТРОКУ каждого шага презентации (драйвер hop/
 * source-op, как в панели): (а) токены собираются без исключений; (б)
 * каждый sym-ref резолвится в записи шага; (в) число sym-токенов ≤
 * KEY_SYMBOL_CAP НА СТРОКУ (анти-«стена цифр» — гейт будущих уроков: 8-й
 * символ строки падает); (г) changed-токены = changed-маркерам записи
 * (предикат по ENGINE-базе статьи — мост нотации не вводит второй
 * источник); (д) ascii-слаги разных символов строки уникальны (контракт
 * testid op-sym-<ascii>).
 *
 * Прогон — через фасад run (синглтон): записи снимаются курсором прогона,
 * числа — эталон-константы сэмпла 1 (NFR-02, межраннеровый мостик).
 */

/** Записи сэмпла 1 урока — по одной на walked-опу (7/7/21; скрытая loss-опа
 *  исполняется движком и тоже даёт запись — токенизатор обязан её держать). */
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

/** Запись-источник каждого шага презентации + его строки формул (механика
 *  advance: op-шаг — последняя опа, hop — последняя исполненная до него). */
function stepLineRecords(spec: ScenarioModel): { id: string; record: StepRecord; formulas: readonly string[] }[] {
  const records = sampleRecords(spec)
  const out: { id: string; record: StepRecord; formulas: readonly string[] }[] = []
  let prevLast = -1
  for (const step of spec.render.steps) {
    const sourceOp = step.ops.length > 0 ? step.ops[step.ops.length - 1]! : prevLast
    if (step.ops.length > 0) prevLast = step.ops[step.ops.length - 1]!
    expect(sourceOp, `${spec.id}/${step.id}: запись-источник существует`).toBeGreaterThanOrEqual(0)
    out.push({ id: step.id, record: records[sourceOp]!, formulas: step.formulas })
  }
  return out
}

/** sym-токены строки (обёртка над formulaTokens — компактность гейтов). */
function collectSyms(record: StepRecord, formula: string): { sym: string; base: string; ref: string; changed: boolean; ascii: string }[] {
  return formulaTokens(record, formula)
    .filter((t) => t.kind === 'sym')
    .map((t) => ({ sym: t.sym, base: t.base, ref: t.ref, changed: t.changed, ascii: t.ascii }))
}

const SPECS: readonly ScenarioModel[] = [LESSON1_SCENARIO, LESSON2_SCENARIO, SPIRAL_SCENARIO]

/** Предикат changed маркера записи (тот же фаззи, что isChangedSym). */
function hitsMarker(record: StepRecord, n: string): boolean {
  return record.changed.some((c) => n === c || n.startsWith(c))
}

/** (г) changed-акценты строки(строк) = маркерам записи: каждый changed-токен
 *  бьёт маркер (по глифу или ENGINE-базе — мост нотации), каждый маркер
 *  покрыт хотя бы одним токеном (у двухформульных шагов маркеры ∂w1,1/∂x
 *  разнесены по строкам). */
function expectChangedMatches(record: StepRecord, changedSyms: { sym: string; base: string }[], ctx: string): void {
  for (const t of changedSyms) {
    const hit = hitsMarker(record, normalizeSym(t.sym)) || hitsMarker(record, normalizeSym(t.base))
    expect(hit, `${ctx}: changed-токен «${t.sym}» соответствует маркерам записи`).toBe(true)
  }
  for (const c of record.changed) {
    const covered = changedSyms.some(
      (t) => normalizeSym(t.sym) === c || normalizeSym(t.base) === c || normalizeSym(t.sym).startsWith(c) || normalizeSym(t.base).startsWith(c),
    )
    expect(covered, `${ctx}: маркер «${c}» покрыт changed-токеном`).toBe(true)
  }
}

describe('formulaTokens — интерактивные символы формулы шага (D-64 п.8; мост нотации 4.1-15)', () => {
  it('гейты (а)–(д) на каждую операцию каждого урока (записи сэмпла 1)', () => {
    for (const spec of SPECS) {
      const records = sampleRecords(spec)
      expect(records, `${spec.id}: по записи на каждую walked-опу`).toHaveLength(spec.ops.length)
      for (const [i, record] of records.entries()) {
        const step = `${spec.id}, шаг ${String(i + 1)} (${record.op})`
        const lines = spec.ops[i]!.formulas ?? [record.formula]
        const changedSyms: { sym: string; base: string }[] = []
        const distinctAscii = new Set<string>()
        const distinctSyms = new Set<string>()
        for (const line of lines) {
          // (а) токены собираются без исключений
          const tokens = formulaTokens(record, line)
          expect(tokens.length, `${step}: (а) формула разобрана на токены`).toBeGreaterThan(0)
          const syms = tokens.filter((t) => t.kind === 'sym')
          // (б) каждый sym-ref резолвится в записи
          for (const t of syms) {
            expect(resolveRef(record, t.ref), `${step}: (б) ref «${t.ref}» резолвится`).not.toBeNull()
          }
          // (в) потолок интерактивных символов НА СТРОКУ
          expect(syms.length, `${step}: (в) ≤ ${String(KEY_SYMBOL_CAP)} символов на строку`).toBeLessThanOrEqual(KEY_SYMBOL_CAP)
          changedSyms.push(...syms.filter((t) => t.changed).map((t) => ({ sym: t.sym, base: t.base })))
          // (д) ascii-слаги разных символов формулы уникальны
          for (const s of syms.map((t) => t.sym)) {
            distinctSyms.add(s)
            distinctAscii.add(symToAscii(s))
          }
          // testid-слаг каждого sym-токена непустой и ASCII-safe
          for (const t of syms) {
            expect(t.ascii, `${step}: слаг «${t.sym}» — ASCII`).toMatch(/^[A-Za-z0-9-]+$/)
          }
        }
        // (г) changed-акценты строк = маркерам записи (маркеры двухформульных
        // операций разнесены по строкам: ∂w1,1 — строка 1, ∂x — строка 2)
        expectChangedMatches(record, changedSyms, `${step}, строки [${lines.join(' | ')}]`)
        expect(distinctAscii.size, `${step}: (д) ascii-слаги уникальны`).toBe(distinctSyms.size)
      }
    }
  })

  it('гейты (а)–(д) на каждую СТРОКУ каждого шага презентации (мост нотации: новые глифы резолвятся в запись)', () => {
    for (const spec of SPECS) {
      for (const { id, record, formulas } of stepLineRecords(spec)) {
        expect(formulas.length, `${spec.id}/${id}: строки формул ≥ 1`).toBeGreaterThanOrEqual(1)
        const changedSyms: { sym: string; base: string }[] = []
        for (const line of formulas) {
          const step = `${spec.id}/${id}, строка «${line}» (${record.op})`
          const syms = collectSyms(record, line)
          for (const t of syms) {
            expect(t.sym.includes('∂L/'), `${step}: глиф «${t.sym}» без старого префикса-цели`).toBe(false)
            expect(resolveRef(record, t.ref), `${step}: (б) ref «${t.ref}» глифа «${t.sym}» резолвится`).not.toBeNull()
          }
          changedSyms.push(...syms.filter((t) => t.changed).map((t) => ({ sym: t.sym, base: t.base })))
          expect(syms.length, `${step}: (в) ≤ ${String(KEY_SYMBOL_CAP)} символов на строку`).toBeLessThanOrEqual(KEY_SYMBOL_CAP)
          const distinctSyms = [...new Set(syms.map((t) => t.sym))]
          const distinctAscii = new Set(distinctSyms.map((sym) => symToAscii(sym)))
          expect(distinctAscii.size, `${step}: (д) ascii-слаги уникальны`).toBe(distinctSyms.length)
        }
        // (г) changed-акценты строк шага В СУММЕ = маркерам записи (у
        // двухформульных шагов маркеры разнесены по строкам: ∂w1,1 — строка 1, ∂x — строка 2)
        expectChangedMatches(record, changedSyms, `${spec.id}/${id}, строки [${formulas.join(' | ')}]`)
      }
    }
  })

  it('normalizeSym — мост нотации: ведущая «∂» → «d» (цель-именованные глифы), legacy «∂L/∂» сохранён', () => {
    expect(normalizeSym('∂z')).toBe('dz')
    expect(normalizeSym('∂ŷ')).toBe('dyhat')
    expect(normalizeSym('∂w1,1')).toBe('dw1,1')
    expect(normalizeSym('∂b1')).toBe('db1')
    expect(normalizeSym('∂W3')).toBe('dW3')
    expect(normalizeSym('∂L/∂W')).toBe('dW')
    expect(normalizeSym('∂L/∂ŷ')).toBe('dyhat')
    expect(normalizeSym('W')).toBe('W')
    expect(normalizeSym('x')).toBe('x')
  })

  it('symToAscii — детерминированные ASCII-слаги (легаси + мост нотации 4.1-15)', () => {
    expect(symToAscii('∂L/∂W')).toBe('dL-dW')
    expect(symToAscii('∂L/∂ŷ')).toBe('dL-dyhat')
    expect(symToAscii('∂L/∂z')).toBe('dL-dz')
    expect(symToAscii('∂L/∂x')).toBe('dL-dx')
    expect(symToAscii('∂z')).toBe('dz')
    expect(symToAscii('∂ŷ')).toBe('dyhat')
    expect(symToAscii('∂w1,1')).toBe('dw11')
    expect(symToAscii('∂b1')).toBe('db1')
    expect(symToAscii('∂z3')).toBe('dz3')
    expect(symToAscii('∂W3')).toBe('dW3')
    expect(symToAscii('∂x')).toBe('dx')
    expect(symToAscii('ŷ')).toBe('yhat')
    expect(symToAscii('σ')).toBe('sigma')
    expect(symToAscii('η')).toBe('eta')
    expect(symToAscii('x')).toBe('x')
    expect(symToAscii('x1')).toBe('x1')
    expect(symToAscii('W')).toBe('W')
    expect(symToAscii('W1')).toBe('W1')
    expect(symToAscii('W3')).toBe('W3')
    expect(symToAscii('b1')).toBe('b1')
    expect(symToAscii('b3')).toBe('b3')
    expect(symToAscii('tanh1')).toBe('tanh1')
    expect(symToAscii('tanh2')).toBe('tanh2')
    expect(symToAscii('y')).toBe('y')
    expect(symToAscii('L')).toBe('L')
  })

  it('matvec урока 1: longest-match, ref-правила (скаляр/тензор), changed, результат', () => {
    const records = sampleRecords(LESSON1_SCENARIO)
    const record = records[0]!
    expect(record.op).toBe('matvec')
    const tokens = formulaTokens(record, record.formula)
    expect(tokens.map((t) => (t.kind === 'sym' ? t.sym : t.text))).toEqual(['z', ' = ', 'W', ' · ', 'x'])
    const syms = tokens.filter((t) => t.kind === 'sym')
    expect(syms.map((t) => [t.sym, t.ref, t.changed, t.isResult])).toEqual([
      ['z', 'z', true, true],
      ['W', 'W', false, false],
      ['x', 'x', false, false],
    ])
    // результат формулы: hover несёт подстановку чисел записи
    // («z = W · x» → значение z + формула экспандера «W[0,0]·x[0] = …»)
    const z = syms[0]!
    expect(buildHintData(record, z.ref)?.formula ?? null).toBe('W[0,0]·x[0] = 1·−4 = −4')
    expect(buildHintData(record, z.ref)?.value).toBe((ETALON_LESSON1_SAMPLE_1[0]!.outputs as number[])[0]!)
  })

  it('add урока 1: символы чужой операции (W · x) — текст, операнды шага (z, b) — интерактивны', () => {
    const records = sampleRecords(LESSON1_SCENARIO)
    const record = records[1]!
    expect(record.op).toBe('add')
    const tokens = formulaTokens(record, record.formula)
    expect(tokens.map((t) => (t.kind === 'sym' ? t.sym : t.text))).toEqual(['z', ' = W · x + ', 'b'])
    const syms = tokens.filter((t) => t.kind === 'sym')
    expect(syms.map((t) => [t.sym, t.changed, t.isResult])).toEqual([
      ['z', true, true],
      ['b', false, false],
    ])
  })

  it('mse-grad урока 1: мост нотации «∂ŷ» резолвится в базу записи; градиентный результат', () => {
    const records = sampleRecords(LESSON1_SCENARIO)
    const record = records[3]!
    expect(record.op).toBe('mse-grad')
    const tokens = formulaTokens(record, record.formula)
    expect(tokens.map((t) => (t.kind === 'sym' ? t.sym : t.text))).toEqual(['∂ŷ', ' = 2 · (', 'ŷ', ' − ', 'y', ')'])
    const syms = tokens.filter((t) => t.kind === 'sym')
    expect(syms.map((t) => [t.sym, t.base, t.ref, t.changed, t.isResult])).toEqual([
      ['∂ŷ', '∂L/∂ŷ', '∂L/∂ŷ', true, true],
      ['ŷ', 'ŷ', 'ŷ', false, false],
      ['y', 'y', 'y', false, false],
    ])
  })

  it('веер урока 1 (matvec-grad): элементный глиф «∂w1,1» матчится целиком в базу «∂L/∂W»; обе строки резолвятся', () => {
    const records = sampleRecords(LESSON1_SCENARIO)
    const record = records[5]!
    expect(record.op).toBe('matvec-grad')
    const line1 = formulaTokens(record, '∂w1,1 = x · ∂z')
    expect(line1.map((t) => (t.kind === 'sym' ? t.sym : t.text))).toEqual(['∂w1,1', ' = ', 'x', ' · ', '∂z'])
    const syms1 = line1.filter((t) => t.kind === 'sym')
    expect(syms1.map((t) => [t.sym, t.base, t.ref, t.changed])).toEqual([
      ['∂w1,1', '∂L/∂W', '∂L/∂W', true],
      ['x', 'x', 'x', false],
      ['∂z', '∂L/∂z', '∂L/∂z', false],
    ])
    const line2 = formulaTokens(record, '∂x = W · ∂z')
    const syms2 = line2.filter((t) => t.kind === 'sym')
    expect(syms2.map((t) => [t.sym, t.base, t.changed])).toEqual([
      ['∂x', '∂L/∂x', true],
      ['∂z', '∂L/∂z', false],
    ])
    expect(line2.filter((t) => t.kind === 'text').map((t) => t.text)).toEqual([' = W · '])
  })

  it('векторные символы — одна кнопка, число первого компонента + «+N»-сноска (п.8)', () => {
    const records = sampleRecords(SPIRAL_SCENARIO)
    const record = records[0]!
    expect(record.op).toBe('matvec')
    const syms = formulaTokens(record, record.formula).filter((t) => t.kind === 'sym')
    const bySym = new Map(syms.map((t) => [t.sym, t]))
    // x, W1 и результат z1 — тензоры: ref первого компонента + сноска остальных.
    // Результат-вектор показывает первый компонент — итог подстановки в формуле hint
    expect(bySym.get('x')).toMatchObject({ ref: 'x[0]', total: 2, note: '+1' })
    expect(bySym.get('W1')).toMatchObject({ ref: 'W1[0]', total: 6, note: '+5' })
    expect(bySym.get('z1')).toMatchObject({ ref: 'z1[0]', total: 3, note: '+2', isResult: true })
    // скалярные символы — без сноски (урок 2: x — вектор, z — скаляр выхода)
    const l2 = sampleRecords(LESSON2_SCENARIO)
    const bySym2 = new Map(
      formulaTokens(l2[0]!, l2[0]!.formula)
        .filter((t) => t.kind === 'sym')
        .map((t) => [t.sym, t]),
    )
    expect(bySym2.get('W')).toMatchObject({ ref: 'W[0]', total: 2, note: '+1' })
    expect(bySym2.get('z')).toMatchObject({ ref: 'z', total: 1, note: null, isResult: true })
  })

  it('sgd спирали: безымянные глифы («W») и элементный «∂w1,1» — алиасы символа записи W3', () => {
    const records = sampleRecords(SPIRAL_SCENARIO)
    const record = records[20]!
    expect(record.op).toBe('sgd')
    const tokens = formulaTokens(record, record.formula)
    expect(tokens.map((t) => (t.kind === 'sym' ? t.sym : t.text))).toEqual([
      'W', ' = ', 'W', ' − ', 'η', ' · ', '∂w1,1',
    ])
    const syms = tokens.filter((t) => t.kind === 'sym')
    // выбор статьи по вхождению (ревью CodeRabbit PR #5): LHS W — результат
    // («после»), RHS W — снапшот входа («до» = 1), η/∂w1,1 — входы
    const [wLhs, wRhs] = syms.filter((t) => t.sym === 'W')
    expect(wLhs).toMatchObject({ ref: 'W3[0,0][1]', changed: true, isResult: true })
    expect(wRhs).toMatchObject({ ref: 'W3[0,0][0]', changed: true, isResult: false })
    expect(syms.find((t) => t.sym === '∂w1,1')).toMatchObject({ base: '∂L/∂W3', ref: '∂L/∂W3[0,0][0]', changed: false })
    // refs обеих статей резолвятся в запись (гейт (б) на алиасных статьях)
    expect(resolveRef(record, wLhs!.ref)).not.toBeNull()
    expect(resolveRef(record, wRhs!.ref)).not.toBeNull()
  })

  it('sgd урока 1: символ W — пара «до → после» по вхождению: LHS «после» (число ленты), RHS «до» (ревью CodeRabbit PR #5)', () => {
    const records = sampleRecords(LESSON1_SCENARIO)
    const record = records[6]!
    expect(record.op).toBe('sgd')
    const syms = formulaTokens(record, record.formula).filter((t) => t.kind === 'sym')
    const [wLhs, wRhs] = syms.filter((t) => t.sym === 'W')
    expect(wLhs).toMatchObject({ ref: 'W[0,0][1]', changed: true, isResult: true, note: null })
    expect(wRhs).toMatchObject({ ref: 'W[0,0][0]', changed: true, isResult: false })
    // «изменившееся»-акцент: changed-маркер записи sgd — ровно W (η/∂w1,1 без акцента)
    expect(syms.filter((t) => t.changed).map((t) => t.sym)).toEqual(['W', 'W'])
    // LHS = значение после update — пин эталона (пара 1 → 0.84);
    // RHS = снапшот входа «до» = 1 (строке подстановки больше не противоречит)
    expect(resolveRef(record, wLhs!.ref)?.value).toBe((ETALON_LESSON1_SAMPLE_1[6]!.outputs as number[])[1]!)
    expect(resolveRef(record, wRhs!.ref)?.value).toBe((ETALON_LESSON1_SAMPLE_1[6]!.outputs as number[])[0]!)
  })

  it('add урока 1 (презентационная запись s2): RHS z — снапшот входа −4, не выход 1; LHS ŷ без статьи — текст (ревью CodeRabbit PR #5)', () => {
    swapLesson(LESSON1_SCENARIO.id)
    const run = getRun()
    run.advance()
    run.advance()
    const record = run.currentRecord!
    expect(record.formula, 's2 — презентационная формула шага').toBe('ŷ = z + b')
    const syms = formulaTokens(record, record.formula).filter((t) => t.kind === 'sym')
    // outputs.sym записи — 'z' (resultSym применён на hop-копии s3): слот z
    // несёт input −4 и result 1; RHS выбирает input
    const z = syms.find((t) => t.sym === 'z')!
    expect(z.isResult, 'RHS z — не результат').toBe(false)
    expect(z.preferInput, 'RHS z — input-статья (prefer для resolveRef)').toBe(true)
    expect(resolveRef(record, z.ref, 'input')?.value, 'RHS z = входу zPre (−4), не zPost').toBe(
      LESSON1_SCENARIO.samples[0]!.x[0]!,
    )
    // строка подстановки: RHS = −4, итог = 1 — кнопка и строка согласованы
    expect(syms.find((t) => t.sym === 'b')?.ref).toBe('b')
  })

  it('потолок KEY_SYMBOL_CAP: 8-й интерактивный символ строки — ошибка (гейт будущих уроков)', () => {
    expect(KEY_SYMBOL_CAP).toBe(7)
    const records = sampleRecords(LESSON1_SCENARIO)
    // add: словарь {z, b, y, η} — 4 символа; дубль каждого до восьми
    const record = records[1]!
    expect(() => formulaTokens(record, 'z + b + y + η + z + b + y + η')).toThrow()
    expect(() => formulaTokens(record, 'z + b + y + η')).not.toThrow()
  })
})
