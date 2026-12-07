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
 * Task 1): параметризация тремя спеками библиотеки — на КАЖДУЮ операцию
 * каждого урока (записи сэмпла 1): (а) токены собираются без исключений;
 * (б) каждый sym-ref резолвится в записи шага; (в) число sym-токенов ≤
 * KEY_SYMBOL_CAP (анти-«стена цифр» — гейт будущих уроков: 8-й символ
 * формулы падает); (г) changed-токены = changed-маркерам записи (тот же
 * предикат, что был в operationRows); (д) ascii-слаги разных символов
 * формулы уникальны (контракт testid op-sym-<ascii>).
 *
 * Прогон — через фасад run (синглтон): записи снимаются курсором прогона,
 * числа — эталон-константы сэмпла 1 (NFR-02, межраннеровый мостик).
 */

/** Записи сэмпла 1 урока — по одной на walked-опу (6/6/18; скрытая loss-опа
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

const SPECS: readonly ScenarioModel[] = [LESSON1_SCENARIO, LESSON2_SCENARIO, SPIRAL_SCENARIO]

describe('formulaTokens — интерактивные символы формулы шага (D-64 п.8)', () => {
  it('гейты (а)–(д) на каждую операцию каждого урока (записи сэмпла 1)', () => {
    for (const spec of SPECS) {
      const records = sampleRecords(spec)
      expect(records, `${spec.id}: по записи на каждую walked-опу`).toHaveLength(spec.ops.length)
      for (const [i, record] of records.entries()) {
        const step = `${spec.id}, шаг ${String(i + 1)} (${record.op})`
        // (а) токены собираются без исключений
        const tokens = formulaTokens(record, record.formula)
        expect(tokens.length, `${step}: (а) формула разобрана на токены`).toBeGreaterThan(0)
        const syms = tokens.filter((t) => t.kind === 'sym')
        // (б) каждый sym-ref резолвится в записи
        for (const t of syms) {
          expect(resolveRef(record, t.ref), `${step}: (б) ref «${t.ref}» резолвится`).not.toBeNull()
        }
        // (в) потолок интерактивных символов
        expect(syms.length, `${step}: (в) ≤ ${String(KEY_SYMBOL_CAP)} символов`).toBeLessThanOrEqual(KEY_SYMBOL_CAP)
        // (г) changed-токены = changed-маркерам записи
        const changedTokens = [...new Set(syms.filter((t) => t.changed).map((t) => normalizeSym(t.sym)))].sort()
        expect(changedTokens, `${step}: (г) changed = маркерам записи`).toEqual([...record.changed].sort())
        // (д) ascii-слаги разных символов формулы уникальны
        const distinctSyms = [...new Set(syms.map((t) => t.sym))]
        const distinctAscii = new Set(distinctSyms.map((sym) => symToAscii(sym)))
        expect(distinctAscii.size, `${step}: (д) ascii-слаги уникальны`).toBe(distinctSyms.length)
        // testid-слаг каждого sym-токена непустой и ASCII-safe
        for (const t of syms) {
          expect(t.ascii, `${step}: слаг «${t.sym}» — ASCII`).toMatch(/^[A-Za-z0-9-]+$/)
        }
      }
    }
  })

  it('symToAscii — детерминированные ASCII-слаги (словарь умершего FormulaStrip + расширение)', () => {
    expect(symToAscii('∂L/∂W')).toBe('dL-dW')
    expect(symToAscii('∂L/∂ŷ')).toBe('dL-dyhat')
    expect(symToAscii('∂L/∂z')).toBe('dL-dz')
    expect(symToAscii('∂L/∂x')).toBe('dL-dx')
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
    expect(tokens.map((t) => (t.kind === 'sym' ? t.sym : t.text))).toEqual(['z', ' = ', 'W', '·', 'x'])
    const syms = tokens.filter((t) => t.kind === 'sym')
    expect(syms.map((t) => [t.sym, t.ref, t.changed, t.isResult])).toEqual([
      ['z', 'z', true, true],
      ['W', 'W', false, false],
      ['x', 'x', false, false],
    ])
    // результат формулы: hover несёт подстановку чисел записи
    // («z = W·x» → значение z + формула экспандера «W[0,0]·x[0] = …»)
    const z = syms[0]!
    expect(buildHintData(record, z.ref)?.formula ?? null).toBe('W[0,0]·x[0] = 1·−4 = −4')
    expect(buildHintData(record, z.ref)?.value).toBe((ETALON_LESSON1_SAMPLE_1[0]!.outputs as number[])[0]!)
  })

  it('add урока 1: символы чужой операции (W·x) — текст, операнды шага (z, b) — интерактивны', () => {
    const records = sampleRecords(LESSON1_SCENARIO)
    const record = records[1]!
    expect(record.op).toBe('add')
    const tokens = formulaTokens(record, record.formula)
    expect(tokens.map((t) => (t.kind === 'sym' ? t.sym : t.text))).toEqual(['z', ' = W·x + ', 'b'])
    const syms = tokens.filter((t) => t.kind === 'sym')
    expect(syms.map((t) => [t.sym, t.changed, t.isResult])).toEqual([
      ['z', true, true],
      ['b', false, false],
    ])
  })

  it('mse-grad урока 1: longest-match «∂L/∂ŷ» старше «ŷ»; градиентный результат', () => {
    const records = sampleRecords(LESSON1_SCENARIO)
    const record = records[3]!
    expect(record.op).toBe('mse-grad')
    const tokens = formulaTokens(record, record.formula)
    expect(tokens.map((t) => (t.kind === 'sym' ? t.sym : t.text))).toEqual(['∂L/∂ŷ', ' = 2(', 'ŷ', ' − ', 'y', ')'])
    const syms = tokens.filter((t) => t.kind === 'sym')
    expect(syms.map((t) => [t.sym, t.ref])).toEqual([
      ['∂L/∂ŷ', '∂L/∂ŷ'],
      ['ŷ', 'ŷ'],
      ['y', 'y'],
    ])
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

  it('sgd спирали: безымянные глифы формулы («W», «∂L/∂W») — алиасы символа записи W3', () => {
    const records = sampleRecords(SPIRAL_SCENARIO)
    const record = records[20]!
    expect(record.op).toBe('sgd')
    const tokens = formulaTokens(record, record.formula)
    expect(tokens.map((t) => (t.kind === 'sym' ? t.sym : t.text))).toEqual([
      'W', ' = ', 'W', ' − ', 'η', '·', '∂L/∂W',
    ])
    const syms = tokens.filter((t) => t.kind === 'sym')
    const bySym = new Map(syms.map((t) => [t.sym, t]))
    expect(bySym.get('W')).toMatchObject({ ref: 'W3[0,0][1]', changed: true, isResult: true })
    expect(bySym.get('∂L/∂W')).toMatchObject({ ref: '∂L/∂W3[0,0][0]', changed: false })
    // refs алиасов резолвятся в запись (гейт (б) на алиасной статье)
    expect(resolveRef(record, bySym.get('W')!.ref)).not.toBeNull()
    expect(resolveRef(record, bySym.get('∂L/∂W')!.ref)).not.toBeNull()
  })

  it('sgd урока 1: символ W — пара «до → после», ref результата несёт значение ПОСЛЕ (число шага ленты)', () => {
    const records = sampleRecords(LESSON1_SCENARIO)
    const record = records[6]!
    expect(record.op).toBe('sgd')
    const syms = formulaTokens(record, record.formula).filter((t) => t.kind === 'sym')
    const w = syms.find((t) => t.sym === 'W')
    expect(w).toMatchObject({ ref: 'W[0,0][1]', changed: true, isResult: true, note: null })
    // «изменившееся»-акцент: changed-маркер записи sgd — ровно W (η/∂L/∂W без акцента)
    expect(syms.filter((t) => t.changed).map((t) => t.sym)).toEqual(['W', 'W'])
    // число результата = значение после update — пин эталона (пара 1 → 0.84)
    expect(resolveRef(record, w!.ref)?.value).toBe((ETALON_LESSON1_SAMPLE_1[6]!.outputs as number[])[1]!)
  })

  it('потолок KEY_SYMBOL_CAP: 8-й интерактивный символ формулы — ошибка (гейт будущих уроков)', () => {
    expect(KEY_SYMBOL_CAP).toBe(7)
    const records = sampleRecords(LESSON1_SCENARIO)
    // add: словарь {z, b, y, η} — 4 символа; дубль каждого до восьми
    const record = records[1]!
    expect(() => formulaTokens(record, 'z + b + y + η + z + b + y + η')).toThrow()
    expect(() => formulaTokens(record, 'z + b + y + η')).not.toThrow()
  })
})
