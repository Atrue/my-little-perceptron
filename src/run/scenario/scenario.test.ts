import { describe, expect, it } from 'vitest'
import { buildModel, SampleCursor, type StepRecord } from '../../tensor'
import { nodeGrad } from '../../ui/graph/graphHint'
import { resolveRef } from '../../ui/numbers/resolve'
import { getRun, swapLesson } from '../run'
import { buildStepRecord } from '../stepRecords'
import { ETALON_LESSON1_SAMPLE_1 } from '../etalon-constants'
import { LESSON1_SCENARIO, LESSON2_SCENARIO, SPIRAL_SCENARIO, spiralSamples } from './index'
import type { RenderNode, ScenarioModel, ScenarioRender } from './types'

/**
 * Гейты спеков трёх уроков библиотеки (DOCS-03; план 04-06, D-54 — носители
 * neuron/xor удалены): состав, правило первого шага на ЖИВОМ движке ДО съёма
 * эталон-констант (съём — процесс 02-09; смена весов после фиксации =
 * пересъём), учебные моменты, сходимость, детерминизм. Пороги — из данных
 * спеков и эмпирики ресёрча; ослабление — только через разбор и запись в
 * SUMMARY, не молча.
 */

describe('LESSON1_SCENARIO: состав (D-51/D-53, константы план-ревью 2026-11-20)', () => {
  it('id lesson-1-line; 1 вход → 1 нейрон identity; MSE; lr = 0.02; веса w1=[[1]], b1=[5]', () => {
    expect(LESSON1_SCENARIO.id).toBe('lesson-1-line')
    expect(LESSON1_SCENARIO.net).toEqual([{ inputs: 1, units: 1, activation: 'identity' }])
    expect(LESSON1_SCENARIO.loss).toEqual({ kind: 'mse' })
    expect(LESSON1_SCENARIO.lr).toBe(0.02)
    expect(LESSON1_SCENARIO.startWeights).toEqual({ w1: [[1]], b1: [5] })
  })

  it('датасет: 10 примеров x ∈ {−4…5} → y = 2x+10 без шума; первый [−4] → 2 (эталонный сэмпл)', () => {
    expect(LESSON1_SCENARIO.samples).toHaveLength(10)
    expect(LESSON1_SCENARIO.samples[0]).toEqual({ x: [-4], y: 2 })
    for (const s of LESSON1_SCENARIO.samples) {
      expect(s.y, `y(${s.x[0]}) = 2x+10`).toBe(2 * s.x[0]! + 10)
    }
  })

  it('7 операций walkthrough: matvec/add/mse/mse-grad/add-grad/matvec-grad/sgd — identity/identity-grad удалены из walk (D-64 п.4), backward-опа слоя расщеплена (UAT 2026-12-03 №8); формулы/нарративы RU непустые', () => {
    expect(LESSON1_SCENARIO.ops).toHaveLength(7)
    expect(LESSON1_SCENARIO.ops.map((o) => o.op)).toEqual([
      'matvec',
      'add',
      'mse',
      'mse-grad',
      'add-grad',
      'matvec-grad',
      'sgd',
    ])
    for (const o of LESSON1_SCENARIO.ops) {
      expect(o.formula.trim().length, `формула ${o.op}`).toBeGreaterThan(0)
      expect(o.narrative.trim().length, `нарратив ${o.op}`).toBeGreaterThan(0)
    }
  })

  it('лосс-шаг — полноценный шаг ленты (UAT 2026-12-03 №7, план 4.1-10): флага скрытия нет ни у одной опы', () => {
    expect(LESSON1_SCENARIO.ops[2]!.op, '3-я опа — mse (лосс-шаг «до L»)').toBe('mse')
    for (const o of LESSON1_SCENARIO.ops) {
      expect('hidden' in o, `${o.op}: поля скрытия нет — механизм удалён (план 4.1-10)`).toBe(false)
    }
  })
})

describe('LESSON1_SCENARIO: форма walk и правило первого шага (D-64 п.4 — identity вне маршрута; эмпирика ДО съёма эталон-констант, 02-09)', () => {
  /** Курсор сэмпла 1 урока 1 на свежей модели, исполнено ops операций. */
  function lesson1Cursor(ops: number): { model: ReturnType<typeof buildModel>; cursor: SampleCursor } {
    const fresh = buildModel(LESSON1_SCENARIO)
    const sample = LESSON1_SCENARIO.samples[0]!
    const cursor = new SampleCursor(fresh, sample.x, sample.y, LESSON1_SCENARIO.lr)
    for (let k = 0; k < ops; k++) cursor.advance()
    return { model: fresh, cursor }
  }

  it('walk = 7 оп (matvec, add, loss, loss-grad, add-grad, matvec-grad, sgd); activate/activate-grad для identity-слоя не эмитятся', () => {
    const { cursor } = lesson1Cursor(0)
    expect(cursor.walk).toHaveLength(7)
    expect(cursor.walk.map((w) => w.kind)).toEqual([
      'matvec',
      'add',
      'loss',
      'loss-grad',
      'add-grad',
      'matvec-grad',
      'sgd',
    ])
    for (const w of cursor.walk) {
      expect(w.kind === 'activate' || w.kind === 'activate-grad', `${w.kind} — не activate-шаг у identity-урока`).toBe(false)
    }
  })

  it('первый шаг читаемый: z = −4; после add ŷ = 1 (h — alias zPost, шага активации нет); L = 1 на скрытой 3-й опе — числа те же', () => {
    const { cursor } = lesson1Cursor(1)
    expect(cursor.tensors.zPre[0]!.data[0]!, 'z = W·x = 1·(−4)').toBe(-4)
    const step2 = lesson1Cursor(2)
    expect(step2.cursor.tensors.h[0], 'h[0] доступен сразу после add — alias zPost (identity-шага нет)').not.toBeNull()
    expect(step2.cursor.tensors.h[0]!.data[0]!, 'ŷ = z = 1').toBe(1)
    expect(step2.cursor.tensors.h[0], 'alias: h[0] и zPost[0] — один тензор (без тензор-узла identity)').toBe(step2.cursor.tensors.zPost[0])
    const step3 = lesson1Cursor(3)
    expect(step3.cursor.tensors.L, 'L исполнен на скрытой 3-й опе — loss остаётся в движке (D-64 п.5)').not.toBeNull()
    expect(step3.cursor.tensors.L!.data[0]!, 'L = (1 − 2)²').toBe(1)
  })

  it('градиенты первого шага: ∂L/∂ŷ = −2 после скрытой mse-опы (4-й клик), ∂L/∂W = +8, ∂L/∂b = −2 (знаки разнообразны)', () => {
    const { cursor } = lesson1Cursor(4)
    expect(cursor.tensors.h[0]!.grad, '∂L/∂ŷ посчитан на 4-м клике (mse-grad — 4-я опа walk)').not.toBeNull()
    expect(cursor.tensors.h[0]!.grad![0]!, '∂L/∂ŷ = 2(ŷ−y)').toBe(-2)
    const done = lesson1Cursor(7)
    expect(done.model.weights[0]!.grad, '∂L/∂W посчитан (matvec-grad — 6-я опа walk)').not.toBeNull()
    expect(done.model.weights[0]!.grad![0]!, '∂L/∂W = ∂L/∂z · x = −2·(−4)').toBe(8)
    expect(done.model.biases[0]!.grad![0]!, '∂L/∂b = ∂L/∂z').toBe(-2)
  })

  it('сходимость: средний MSE эпохи 8 ниже эпохи 1 (данные эмперики: < 0.01 к 11-й)', () => {
    const lesson1Model = buildModel(LESSON1_SCENARIO)
    const epochLoss = (): number[] => {
      const losses: number[] = []
      for (const s of LESSON1_SCENARIO.samples) {
        const c = new SampleCursor(lesson1Model, s.x, s.y, LESSON1_SCENARIO.lr)
        while (!c.done) c.advance()
        losses.push(c.tensors.L!.data[0]!)
      }
      return losses
    }
    const avg = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length
    const first = epochLoss()
    for (let e = 2; e <= 8; e++) {
      const losses = epochLoss()
      if (e === 8) {
        expect(avg(losses), 'MSE 8-й эпохи ниже 1-й').toBeLessThan(avg(first))
      }
    }
  })
})

describe('LESSON2_SCENARIO: состав (D-51/D-53, константы апрува 04-01 Task 1)', () => {
  it('id lesson-2-plane; 2 входа → 1 нейрон identity; MSE; lr = 0.03; веса w1=[[2,1]], b1=[0]', () => {
    expect(LESSON2_SCENARIO.id).toBe('lesson-2-plane')
    expect(LESSON2_SCENARIO.net).toEqual([{ inputs: 2, units: 1, activation: 'identity' }])
    expect(LESSON2_SCENARIO.loss).toEqual({ kind: 'mse' })
    expect(LESSON2_SCENARIO.lr).toBe(0.03)
    expect(LESSON2_SCENARIO.startWeights).toEqual({ w1: [[2, 1]], b1: [0] })
  })

  it('датасет: 9 примеров — вся сетка {−1,0,1}² в порядке эмперики; y = 10·x₁+x₂; первый [−1,−1] → −11', () => {
    expect(LESSON2_SCENARIO.samples).toHaveLength(9)
    expect(LESSON2_SCENARIO.samples[0]).toEqual({ x: [-1, -1], y: -11 })
    expect(LESSON2_SCENARIO.samples[1]).toEqual({ x: [0, 0], y: 0 })
    const seen = new Set(LESSON2_SCENARIO.samples.map((s) => `${s.x[0]!},${s.x[1]!}`))
    expect(seen.size, 'сетка без повторов').toBe(9)
    for (const s of LESSON2_SCENARIO.samples) {
      expect(s.y, `y(${s.x[0]},${s.x[1]}) = 10·x₁+x₂`).toBe(10 * s.x[0]! + s.x[1]!)
    }
  })

  it('7 операций walkthrough: matvec/add/mse/mse-grad/add-grad/matvec-grad/sgd — identity/identity-grad удалены из walk (D-64 п.4), backward-опа расщеплена (UAT 2026-12-03 №8); формулы/нарративы RU непустые', () => {
    expect(LESSON2_SCENARIO.ops).toHaveLength(7)
    expect(LESSON2_SCENARIO.ops.map((o) => o.op)).toEqual([
      'matvec',
      'add',
      'mse',
      'mse-grad',
      'add-grad',
      'matvec-grad',
      'sgd',
    ])
    for (const o of LESSON2_SCENARIO.ops) {
      expect(o.formula.trim().length, `формула ${o.op}`).toBeGreaterThan(0)
      expect(o.narrative.trim().length, `нарратив ${o.op}`).toBeGreaterThan(0)
    }
  })

  it('лосс-шаг — полноценный шаг ленты (UAT 2026-12-03 №7): флага скрытия нет ни у одной опы', () => {
    expect(LESSON2_SCENARIO.ops[2]!.op, '3-я опа — mse (лосс-шаг «до L»)').toBe('mse')
    for (const o of LESSON2_SCENARIO.ops) {
      expect('hidden' in o, `${o.op}: поля скрытия нет — механизм удалён (план 4.1-10)`).toBe(false)
    }
  })
})

describe('LESSON2_SCENARIO: форма walk, правило первого шага и учебные моменты (D-64 п.4; эмпирика ресёрча — ДО съёма эталон-констант)', () => {
  /** Модель урока 2 после исполнения ops операций с начала эпохи (сэмпл 1 = (−1,−1)). */
  function lesson2Cursor(ops: number): { model: ReturnType<typeof buildModel>; cursor: SampleCursor } {
    const fresh = buildModel(LESSON2_SCENARIO)
    const sample = LESSON2_SCENARIO.samples[0]!
    const cursor = new SampleCursor(fresh, sample.x, sample.y, LESSON2_SCENARIO.lr)
    for (let k = 0; k < ops; k++) cursor.advance()
    return { model: fresh, cursor }
  }

  it('walk = 7 оп; activate/activate-grad для identity-слоя не эмитятся', () => {
    const { cursor } = lesson2Cursor(0)
    expect(cursor.walk).toHaveLength(7)
    for (const w of cursor.walk) {
      expect(w.kind === 'activate' || w.kind === 'activate-grad', `${w.kind} — не activate-шаг у identity-урока`).toBe(false)
    }
  })

  it('первый шаг читаемый: z = −3; после add ŷ = −3 (h — alias zPost); L = 64 на скрытой 3-й опе', () => {
    const step1 = lesson2Cursor(1)
    expect(step1.cursor.tensors.zPre[0]!.data[0]!, 'z = W·x = 2·(−1)+1·(−1)').toBe(-3)
    const step2 = lesson2Cursor(2)
    expect(step2.cursor.tensors.h[0], 'h[0] доступен сразу после add — alias zPost').not.toBeNull()
    expect(step2.cursor.tensors.h[0]!.data[0]!, 'ŷ = z = −3').toBe(-3)
    const step3 = lesson2Cursor(3)
    expect(step3.cursor.tensors.L, 'L исполнен на скрытой 3-й опе').not.toBeNull()
    expect(step3.cursor.tensors.L!.data[0]!, 'L = (−3 − (−11))²').toBe(64)
  })

  it('градиенты первого шага: ∂L/∂ŷ = 16 после скрытой mse-опы (4-й клик), ∂L/∂w₁ = ∂L/∂w₂ = −16, ∂L/∂b = 16 (симметрия)', () => {
    const { cursor } = lesson2Cursor(4)
    expect(cursor.tensors.h[0]!.grad, '∂L/∂ŷ посчитан на 4-м клике').not.toBeNull()
    expect(cursor.tensors.h[0]!.grad![0]!, '∂L/∂ŷ = 2(ŷ−y)').toBe(16)
    const done = lesson2Cursor(7)
    expect(done.model.weights[0]!.grad, '∂L/∂W посчитан (matvec-grad — 6-я опа walk)').not.toBeNull()
    expect(done.model.weights[0]!.grad![0]!, '∂L/∂w₁ = 16·(−1)').toBe(-16)
    expect(done.model.weights[0]!.grad![1]!, '∂L/∂w₂ = 16·(−1)').toBe(-16)
    expect(done.model.biases[0]!.grad![0]!, '∂L/∂b = 16').toBe(16)
  })

  it('учебный момент (0, 0) внутри эпохи: нулевой вход — веса не двигаются (∂L/∂W = 0)', () => {
    const lesson2Model = buildModel(LESSON2_SCENARIO)
    const first = LESSON2_SCENARIO.samples[0]!
    const c1 = new SampleCursor(lesson2Model, first.x, first.y, LESSON2_SCENARIO.lr)
    while (!c1.done) c1.advance() // сэмпл 1 завершён (веса обновлены)
    const zero = LESSON2_SCENARIO.samples[1]! // (0, 0) — второй сэмпл эпохи
    const c2 = new SampleCursor(lesson2Model, zero.x, zero.y, LESSON2_SCENARIO.lr)
    for (let k = 0; k <= 5; k++) c2.advance() // …matvec-grad (6-я опа walk)
    expect(lesson2Model.weights[0]!.grad, '∂L/∂W посчитан на matvec-grad').not.toBeNull()
    expect(Math.abs(lesson2Model.weights[0]!.grad![0]!), '∂L/∂w₁ = ∂L/∂z · x₁ = ∂L/∂z · 0').toBe(0)
    expect(Math.abs(lesson2Model.weights[0]!.grad![1]!), '∂L/∂w₂ = ∂L/∂z · x₂ = ∂L/∂z · 0').toBe(0)
    expect(lesson2Model.biases[0]!.grad![0]!, 'биас всё же шагает').not.toBe(0)
  })

  it('сходимость: средний MSE 12-й эпохи < 0.01 (lr = 0.03, веса → точно (10, 1, 0))', () => {
    const lesson2Model = buildModel(LESSON2_SCENARIO)
    const epochMse = (): number => {
      const losses: number[] = []
      for (const s of LESSON2_SCENARIO.samples) {
        const c = new SampleCursor(lesson2Model, s.x, s.y, LESSON2_SCENARIO.lr)
        while (!c.done) c.advance()
        losses.push(c.tensors.L!.data[0]!)
      }
      return losses.reduce((a, b) => a + b, 0) / losses.length
    }
    epochMse() // эпоха 1 (сброс не нужен: модель живая, эпохи идут подряд)
    let mse12 = Number.NaN
    for (let e = 2; e <= 12; e++) {
      const mse = epochMse()
      if (e === 12) mse12 = mse
    }
    expect(mse12, 'MSE < 0.01 к 12-й эпохе (эмпирика ресёрча)').toBeLessThan(0.01)
  })
})

/**
 * Спек урока 3 — GREEN-форма: прямой импорт SPIRAL_SCENARIO (RED-форма
 * 9804a3a резолвила спек через реестр и краснела на утверждении id до
 * появления спека; пороги сходимости — из эмпирики ресёрча, D-52: ослабление
 * только через разбор и запись в SUMMARY, не молча).
 */
describe('SPIRAL_SCENARIO: состав (D-52/D-53, константы апрува 04-01 Task 1 «г»)', () => {
  it('id lesson-3-spiral; 2-(3-3)-1 tanh/tanh/sigmoid; BCE; lr = 0.3', () => {
    const spec = SPIRAL_SCENARIO
    expect(spec.id).toBe('lesson-3-spiral')
    expect(spec.net).toEqual([
      { inputs: 2, units: 3, activation: 'tanh' },
      { inputs: 3, units: 3, activation: 'tanh' },
      { inputs: 3, units: 1, activation: 'sigmoid' },
    ])
    expect(spec.loss).toEqual({ kind: 'bce' })
    expect(spec.lr).toBe(0.3)
  })

  it('датасет: 50 точек (25+25), интерливинг классов (pos₀, neg₀, …), метки {0,1}, дубликатов нет (Pitfall 3)', () => {
    const spec = SPIRAL_SCENARIO
    expect(spec.samples).toHaveLength(50)
    const ys = spec.samples.map((s) => s.y)
    expect(ys.filter((y) => y === 1), 'рукав pos').toHaveLength(25)
    expect(ys.filter((y) => y === 0), 'рукав neg').toHaveLength(25)
    expect(ys.slice(0, 6), 'соседние сэмплы — разных классов').toEqual([1, 0, 1, 0, 1, 0])
    const seen = new Set(spec.samples.map((s) => `${s.x[0]!.toPrecision(17)},${s.x[1]!.toPrecision(17)}`))
    expect(seen.size, 'шум 0.1 разводит начало рукавов (Pitfall 3)').toBe(50)
  })

  it('генерация: spiralSamples() дважды → бит-идентичные массивы; spec.samples = генератор (единственный источник датасета)', () => {
    const first = spiralSamples()
    const second = spiralSamples()
    expect(first).toHaveLength(50)
    expect(second).toHaveLength(50)
    expect(first, 'повторная генерация бит-идентична (DOCS-05)').toEqual(second)
    expect(SPIRAL_SCENARIO.samples, 'спек берёт датасет у генератора').toEqual(first)
  })

  it('стартовые веса — буквальные константы полной точности (T-04-06): граничные значения = эмпирике ресёрча', () => {
    const w = SPIRAL_SCENARIO.startWeights as { w1: number[][]; b1: number[]; w2: number[][]; b2: number[]; w3: number[][]; b3: number[] }
    expect(w.w1[0]![0]!, 'mulberry32(5)±0.25, первый вес').toBe(0.09488745545968413)
    expect(w.w1[2]![1]!).toBe(0.04608247010037303)
    expect(w.w2[2]![2]!).toBe(-0.10594206035602838)
    expect(w.w3[0]![2]!).toBe(-0.14585626812186092)
    expect(w.b3[0]!).toBe(-0.1136903433362022)
  })

  it('21 операция walkthrough (tanh/sigmoid шаги на месте, backward-опа слоя расщеплена — UAT 2026-12-03 №8); формулы/нарративы RU непустые', () => {
    const spec = SPIRAL_SCENARIO
    expect(spec.ops).toHaveLength(21)
    expect(spec.ops.map((o) => o.op)).toEqual([
      'matvec',
      'add',
      'tanh',
      'matvec',
      'add',
      'tanh',
      'matvec',
      'add',
      'sigmoid',
      'bce',
      'bce-grad',
      'sigmoid-grad',
      'add-grad',
      'matvec-grad',
      'tanh-grad',
      'add-grad',
      'matvec-grad',
      'tanh-grad',
      'add-grad',
      'matvec-grad',
      'sgd',
    ])
    for (const o of spec.ops) {
      expect(o.formula.trim().length, `формула ${o.op}`).toBeGreaterThan(0)
      expect(o.narrative.trim().length, `нарратив ${o.op}`).toBeGreaterThan(0)
    }
  })

  it('walk = 21 оп на живом движке (tanh/sigmoid шаги не тронуты, backward по слоям — пара add-grad/matvec-grad); лосс-шаг bce — полноценный шаг ленты (UAT 2026-12-03 №7, план 4.1-10)', () => {
    const spec = SPIRAL_SCENARIO
    const bce = spec.ops.find((o) => o.phase === 'loss')
    expect(bce?.op, 'лосс-опа спирали — bce').toBe('bce')
    const spiralModel = buildModel(spec)
    const s = spec.samples[0]!
    const cursor = new SampleCursor(spiralModel, s.x, s.y, spec.lr)
    expect(cursor.walk).toHaveLength(21)
    const kinds = cursor.walk.map((w) => w.kind)
    expect(kinds.filter((k) => k === 'activate'), '3 activate-шага (tanh×2, sigmoid)').toHaveLength(3)
    expect(kinds.filter((k) => k === 'activate-grad'), '3 activate-grad-шага').toHaveLength(3)
    expect(kinds.filter((k) => k === 'add-grad'), '3 add-grad-шага — по одному на слой').toHaveLength(3)
    expect(kinds.filter((k) => k === 'matvec-grad'), '3 matvec-grad-шага — по одному на слой').toHaveLength(3)
    for (const o of spec.ops) {
      expect('hidden' in o, `${o.op}: поля скрытия нет — механизм удалён (план 4.1-10)`).toBe(false)
    }
  })

  it('граф циклами по слоям: 64 узла (станции BCE-цепи сняты с графа — ревью 2026-12-15), 7 рамок «Нейрон 1…7»; члены рамок = параметры + «·»/«+»', () => {
    const spec = SPIRAL_SCENARIO
    const r = spec.render
    expect(r.nodes).toHaveLength(64)
    expect(r.frames.map((f) => f.title)).toEqual([
      'Нейрон 1',
      'Нейрон 2',
      'Нейрон 3',
      'Нейрон 4',
      'Нейрон 5',
      'Нейрон 6',
      'Нейрон 7',
    ])
    // каждый узел соединён ребром; рёбра без dangling (T-2-10)
    const known = new Set(r.nodes.map((n) => n.id))
    const touched = new Set(r.edges.flatMap((e) => [e.from, e.to]))
    for (const n of r.nodes) {
      expect(touched.has(n.id), `узел ${n.id} соединён ребром`).toBe(true)
    }
    for (const e of r.edges) {
      expect(known.has(e.from), `ребро from ${e.from} существует`).toBe(true)
      expect(known.has(e.to), `ребро to ${e.to} существует`).toBe(true)
    }
    // члены рамок — параметры + «·»/«+» нейрона; значения/активации/входы,
    // σ и «∂» — вне рамок
    const members = new Set(r.frames.flatMap((f) => f.nodes))
    for (const n of r.nodes) {
      const internal = n.role === 'param' || (n.kind === 'op' && (n.label === '·' || n.label === '+'))
      expect(members.has(n.id), `${n.id} ${internal ? '— внутренний — член рамки' : '— последующее вычисление — вне рамки'}`).toBe(internal)
    }
    // группы шагов без dangling-ссылок; шагов = 33 (цепочка 4.1-24); anchor/lit/рёбра существуют
    expect(r.steps).toHaveLength(33)
    const edgeIds = new Set(r.edges.map((e) => `${e.from}->${e.to}`))
    for (const [step, s] of r.steps.entries()) {
      expect(known.has(s.anchor), `шаг ${String(step)}: якорь ${s.anchor} существует`).toBe(true)
      for (const id of s.lit) expect(known.has(id), `шаг ${String(step)}: lit-узел ${id} существует`).toBe(true)
      for (const e of s.edges) {
        expect(edgeIds.has(`${e.from}->${e.to}`), `шаг ${String(step)}: ребро ${e.from}->${e.to} существует`).toBe(true)
      }
    }
  })
})

describe('SPIRAL_SCENARIO: детерминизм и сходимость (эмпирика ресёрча, D-52)', () => {
  /** FF-прогон эпох на живом движке: per-sample SGD в порядке спека (1:1 с TrainingRun). */
  function ffEpochs(spec: ScenarioModel, epochs: number): { losses: number[]; accs: number[]; weights: number[][] } {
    const ffModel = buildModel(spec)
    const losses: number[] = []
    const accs: number[] = []
    for (let e = 0; e < epochs; e++) {
      let sum = 0
      let correct = 0
      for (const s of spec.samples) {
        const c = new SampleCursor(ffModel, s.x, s.y, spec.lr)
        while (!c.done) c.advance()
        sum += c.tensors.L!.data[0]!
        const yhat = c.tensors.h[spec.net.length - 1]!.data[0]!
        if ((yhat >= 0.5) === (s.y >= 0.5)) correct++
      }
      losses.push(sum / spec.samples.length)
      accs.push(correct / spec.samples.length)
    }
    return { losses, accs, weights: ffModel.params().map((p) => Array.from(p.data)) }
  }

  it('ŷ₀ первого сэмпла ∈ [0.3, 0.7] (0.474 по эмпирике — сеть не «уверена» на старте)', () => {
    const spec = SPIRAL_SCENARIO
    const spiralModel = buildModel(spec)
    const s = spec.samples[0]!
    const c = new SampleCursor(spiralModel, s.x, s.y, spec.lr)
    for (let k = 0; k <= 3 * spec.net.length; k++) c.advance() // …bce (10-я оп)
    const yhat = c.tensors.h[spec.net.length - 1]!.data[0]!
    expect(yhat, `ŷ₀ = ${String(yhat)}`).toBeGreaterThanOrEqual(0.3)
    expect(yhat, `ŷ₀ = ${String(yhat)}`).toBeLessThanOrEqual(0.7)
  })

  it('сходимость: в окне 50–150 эпох loss ≤ 0.19 и acc ≥ 95%; эпоха 100 loss < эпохи 1 (видимый прогресс, D-52)', () => {
    const spec = SPIRAL_SCENARIO
    const { losses, accs } = ffEpochs(spec, 150)
    const gateMet = losses.some((l, i) => i >= 49 && l <= 0.19 && accs[i]! >= 0.95)
    expect(gateMet, 'гейт сходимости эмпирики (пороги из ресёрча, НЕ ослаблены)').toBe(true)
    expect(losses[99]!, 'эпоха 100 ниже эпохи 1 — прогресс доказан числом').toBeLessThan(losses[0]!)
  })

  it('детерминизм: FF 600 эпох дважды → бит-идентичные снапшоты лосса и весов', () => {
    const spec = SPIRAL_SCENARIO
    const first = ffEpochs(spec, 600)
    const second = ffEpochs(spec, 600)
    expect(first.losses, 'лоссы бит-идентичны').toEqual(second.losses)
    expect(first.weights, 'веса бит-идентичны').toEqual(second.weights)
  })

  it('NFR-01: FF-эпоха (50 сэмплов × 21 опа = 1050 шагов) исполняется < 100 мс с запасом', () => {
    const spec = SPIRAL_SCENARIO
    const spiralModel = buildModel(spec)
    const t0 = performance.now()
    for (const s of spec.samples) {
      const c = new SampleCursor(spiralModel, s.x, s.y, spec.lr)
      while (!c.done) c.advance()
    }
    const ms = performance.now() - t0
    expect(ms, `FF-эпоха ≈ ${ms.toFixed(2)} мс (эмпирика ≈ 0.2 мс)`).toBeLessThan(100)
  })
})

/**
 * Гейты teardown звеньевого слоя (D-64 п.1, план 4.1-02): у ScenarioRender нет
 * formula/segments/series — формула-хребет, звенья цепи и ряды истории звена
 * удалены целиком (супрессия D-26); клик по узлу графа — только drill или
 * отсутствует (панель операции — план 04). Компиляция-гейты фиксируют состав
 * типа: лишнее поле ScenarioRender и звеньевой вариант RenderNode.click роняют
 * tsc -b (гейт webServer e2e); рантайм-гейты — состав данных всех трёх спеков.
 */
describe('ScenarioRender без звеньевого слоя (D-64 п.1 — формула-хребет удалён целиком)', () => {
  const LESSONS = [LESSON1_SCENARIO, LESSON2_SCENARIO, SPIRAL_SCENARIO] as const

  it.each(LESSONS)('$id: render — ровно 5 канонических полей, без formula/segments/series/stepGroups', (spec) => {
    // Компиляция-гейт: любое поле типа вне канонического набора роняет tsc -b.
    const compositionGate: keyof ScenarioRender extends
      'layerSymbols' | 'nodes' | 'edges' | 'steps' | 'frames' ? true : never = true
    expect(compositionGate, 'состав типа ScenarioRender = 5 канонических полей').toBe(true)
    expect(Object.keys(spec.render).sort(), `${spec.id}: ключи render`).toEqual([
      'edges',
      'frames',
      'layerSymbols',
      'nodes',
      'steps',
    ])
  })

  it.each(LESSONS)('$id: RenderNode.click — только {drill} или отсутствует (звеньевые клики удалены)', (spec) => {
    // Компиляция-гейт: union типа click сводится только к drill-варианту.
    const clickTypeGate: RenderNode['click'] extends { drill: string } | undefined ? true : never = true
    expect(clickTypeGate, 'тип RenderNode.click = { drill } | undefined').toBe(true)
    for (const n of spec.render.nodes) {
      if (n.click !== undefined) {
        expect(Object.keys(n.click), `${spec.id}: клик ${n.id} — только drill`).toEqual(['drill'])
      }
    }
  })
})

/**
 * Гейты backward-опы лосс-градиента на графе (D-64 п.5, план 4.1-03 — супрессия
 * D-32 частичная: сама loss-опа на граф НЕ возвращается; возвращаются
 * узел-метка y — биндинг target сэмпла, «н/д» никогда — и станция «∂» с живым
 * ∂L/∂ŷ: биндинг {kind:'grad'} тензора h выходного слоя, step = индекс
 * loss-grad-опы — гейт видимости, число появляется после loss-grad-шага).
 * Спираль — зеркально (единое правило A1): op:bce-grad, h[2], шаг 15
 * (цепочка 33 — план 4.1-24: «∂» — последний forward-шаг s16).
 */
describe('Граф: узлы y и «∂» — backward-опа лосс-градиента (D-64 п.5, план 4.1-03)', () => {
  it('урок 1: y {value/const, target, drill y}; op:mse-grad {op, «∂», grad h/0/0 шаг 3, drill ∂L/∂ŷ}; рёбра ŷ→∂, y→∂', () => {
    const r = LESSON1_SCENARIO.render
    const y = r.nodes.find((n) => n.id === 'y')
    expect(y, 'узел-метка y на графе').toBeDefined()
    expect(y!.kind).toBe('value')
    expect(y!.role).toBe('const')
    expect(y!.value).toEqual({ kind: 'target' })
    expect(y!.click).toEqual({ drill: 'y' })
    const dg = r.nodes.find((n) => n.id === 'op:mse-grad')
    expect(dg, 'станция backward-опы лосс-градиента на графе').toBeDefined()
    expect(dg!.kind).toBe('op')
    expect(dg!.role).toBe('op')
    expect(dg!.label).toBe('∂')
    expect(dg!.value, 'значение станции — ∂L/∂ŷ (grad тензора h, шаг loss-grad)').toEqual({
      kind: 'grad',
      slot: 'h',
      layer: 0,
      index: 0,
      step: 3,
    })
    expect(dg!.click).toEqual({ drill: '∂L/∂ŷ' })
    expect(r.edges.some((e) => e.from === 'ŷ' && e.to === 'op:mse-grad'), 'ребро ŷ→∂').toBe(true)
    expect(r.edges.some((e) => e.from === 'y' && e.to === 'op:mse-grad'), 'ребро y→∂').toBe(true)
  })

  it('урок 2: зеркально (y, op:mse-grad, рёбра ŷ→∂, y→∂)', () => {
    const r = LESSON2_SCENARIO.render
    const y = r.nodes.find((n) => n.id === 'y')
    expect(y, 'узел-метка y на графе').toBeDefined()
    expect(y!.kind).toBe('value')
    expect(y!.value).toEqual({ kind: 'target' })
    const dg = r.nodes.find((n) => n.id === 'op:mse-grad')
    expect(dg, 'станция backward-опы лосс-градиента на графе').toBeDefined()
    expect(dg!.label).toBe('∂')
    expect(dg!.value).toEqual({ kind: 'grad', slot: 'h', layer: 0, index: 0, step: 3 })
    expect(r.edges.some((e) => e.from === 'ŷ' && e.to === 'op:mse-grad'), 'ребро ŷ→∂').toBe(true)
    expect(r.edges.some((e) => e.from === 'y' && e.to === 'op:mse-grad'), 'ребро y→∂').toBe(true)
  })

  it('спираль: y и op:bce-grad {grad h/2/0 шаг 15 — клик «∂» s16} — единое правило A1 (приход на ŷ — шаг 16)', () => {
    const r = SPIRAL_SCENARIO.render
    const y = r.nodes.find((n) => n.id === 'y')
    expect(y, 'узел-метка y на графе спирали').toBeDefined()
    expect(y!.kind).toBe('value')
    expect(y!.value).toEqual({ kind: 'target' })
    const dg = r.nodes.find((n) => n.id === 'op:bce-grad')
    expect(dg, 'станция backward-опы лосс-градиента на графе').toBeDefined()
    expect(dg!.kind).toBe('op')
    expect(dg!.label).toBe('∂')
    expect(dg!.value, '∂L/∂ŷ спирали — grad тензора h[2], шаг клика «∂» (s16)').toEqual({
      kind: 'grad',
      slot: 'h',
      layer: 2,
      index: 0,
      step: 15,
    })
  })
})

/**
 * Гейты teardown рамки «Лосс» (ревью владельца 2026-12-15, блок 1): лосс не
 * отображается на графе — станции «−»/«²»/ln/·/+ и lossChain-биндинги
 * удалены из всех спеков; «∂» — единственный потребитель ŷ/y (дубль-рёбер
 * нет); рамка loss (blockLabel L) удалена. Absence — по union имён зоны.
 */
describe('Граф: рамка «Лосс» удалена (ревью 2026-12-15) — absence по union имён зоны', () => {
  const LESSONS = [LESSON1_SCENARIO, LESSON2_SCENARIO, SPIRAL_SCENARIO] as const

  it.each(LESSONS)('$id: нет станций лосса, lossChain, рамки loss; «∂» — единственный потребитель ŷ/y', (spec) => {
    const r = spec.render
    const zoneUnion = /op:loss-sub|op:loss-sq|op:loss-log|op:loss-mul1|op:loss-log2|op:loss-mul2|op:loss-add|op:loss-neg/
    for (const n of r.nodes) {
      expect(zoneUnion.test(n.id), `${spec.id}: станции лосса удалены (${n.id})`).toBe(false)
      expect((n.value as { kind?: string } | undefined)?.kind, `${spec.id}: lossChain-биндингов нет (${n.id})`).not.toBe('lossChain')
    }
    for (const e of r.edges) {
      expect(zoneUnion.test(e.from) || zoneUnion.test(e.to), `${spec.id}: рёбер лосс-цепи нет (${e.from}->${e.to})`).toBe(false)
    }
    expect(r.frames.some((f) => f.id === 'loss' || f.blockLabel !== undefined), `${spec.id}: рамки loss/blockLabel нет`).toBe(false)
    // «∂» — единственный потребитель ŷ/y: одно исходящее ребро на каждый
    const fromYhat = r.edges.filter((e) => e.from === 'ŷ').map((e) => e.to).sort()
    expect(fromYhat, `${spec.id}: ŷ → только «∂» (приход — то же ребро, входящее)`).toHaveLength(1)
    const fromY = r.edges.filter((e) => e.from === 'y').map((e) => e.to).sort()
    expect(fromY, `${spec.id}: y → только «∂»`).toHaveLength(1)
  })

  it.each(LESSONS)('$id: цепочка шагов полна — сумма ops[] = walk, фазы ⊆ {forward, backward, update}, hop-шаги без оп', (spec) => {
    const steps = spec.render.steps
    const total = steps.reduce((acc, s) => acc + s.ops.length, 0)
    expect(total, `${spec.id}: покрытие walked-оп полное`).toBe(spec.ops.length)
    for (const s of steps) {
      expect(['forward', 'backward', 'update'], `${spec.id}: фаза шага ${s.id}`).toContain(s.phase)
      if (s.ops.length === 0) expect(s.id, `${spec.id}: hop-шаг без оп`).toBe(s.id)
    }
  })
})

/**
 * Гейты волны ∂ (план 4.1-11 + канон владельца 2026-12-18): значение ∂ на
 * узле графа появляется ровно шагом backward-волны — индексом ШАГА
 * ПРЕЗЕНТАЦИИ, который показывает этот градиент (гейты биндингов —
 * презентационные индексы); до своего хопа — undefined («н/д» в стабильном
 * слоте под узлом). Новая цепочка уроков 1–2: «∂» (3) — последний forward-
 * шаг, вычисляет ∂L/∂ŷ на станции; приход на ŷ — отдельный шаг (4);
 * «+»-hop (5) — ∂ на «+»; веер (6) — станции «·»/b₁ (∂z/∂b₁, БЕЗ W/x);
 * приход (7) — ∂w₁,₁/∂x под узлами.
 * Гейт (г) сверяет step каждого grad-биндинга спеков с ожидаемым индексом
 * шага — защита от дрейфа спек/цепочки.
 *
 * Драйвер — ФАСАД run (прецедент formulaTokens.test): swapLesson → advance по
 * шагам цепочки → nodeGrad по списку узлов (bindingGrad читает
 * sampleOpValues прогона — те же числа, что видит UI; hop-шаги заполняют
 * значения бэктолом/advance-ом — сырой курсор их не пишет).
 */

/** nodeGrad узла id после advance до индекса шага включительно (свежий прогон спека). */
function gradAfter(spec: ScenarioModel, throughStep: number, id: string): number | undefined {
  swapLesson(spec.id)
  const r = getRun()
  for (let k = 0; k <= throughStep; k++) r.advance()
  const nodes = new Map(spec.render.nodes.map((n) => [n.id, n]))
  return nodeGrad(nodes, id)
}

/** Ожидаемые шаги хопов grad-биндингов линейного урока (презентационные
 *  индексы, канон владельца 2026-12-18: «∂» 3 → приход на ŷ 4 → «+»-hop 5 →
 *  веер «·»/b₁ 6 → приход W/x 7). */
const LINEAR_HOPS: Readonly<Record<string, number>> = {
  ŷ: 4,
  'op:add': 5,
  'op:matvec': 6,
  'b[0]': 6,
  'W[0]': 7,
  'x[0]': 7,
  'W[1]': 7,
  'x[1]': 7,
}

/** Ожидаемые шаги хопов спирали — по правилу прихода (канон владельца
 *  2026-12-18; цепочка 33 — план 4.1-24: приход ∂z на вертикаль отдельным
 *  шагом, числа вертикалей — на приходе; план 4.1-28: станции — ТОЛЬКО СВОЙ
 *  шаг, на приходе веера tanh-станции чистые; 0-based индексы):
 *  «∂» 15, приход ŷ 16, sigmoid-grad 17, приход ∂z3 18, add-grad L3 19
 *  (∂z3 на «+»), веер L3 20, arrival L3 21 (a2/W3 — value-узлы), tanh-grad
 *  L2 22 (∂a2 на станциях — свой шаг), приход ∂z2 23, add-grad L2 24,
 *  веер L2 25, arrival L2 26 (a1/W2), tanh-grad L1 27 (∂a1 на станциях —
 *  свой шаг), приход ∂z1 28, add-grad L1 29, веер L1 30, arrival L1 31
 *  (x/W1); walked ≥ 11 = презентационным индексам. */
const SPIRAL_HOPS: Readonly<Record<string, number>> = Object.fromEntries(
  [
    ...['x[0]', 'x[1]'].map((id) => [id, 31] as const),
    ...Array.from({ length: 6 }, (_, m) => [`W1[${String(m)}]`, 31] as const),
    ...Array.from({ length: 3 }, (_, j) => [`b1[${String(j)}]`, 30] as const),
    ...Array.from({ length: 3 }, (_, j) => [`op:matvec1[${String(j)}]`, 30] as const),
    ...Array.from({ length: 3 }, (_, j) => [`op:add1[${String(j)}]`, 29] as const),
    ...Array.from({ length: 3 }, (_, j) => [`z1[${String(j)}]`, 28] as const),
    ...Array.from({ length: 3 }, (_, j) => [`op:tanh1[${String(j)}]`, 27] as const),
    ...Array.from({ length: 3 }, (_, j) => [`a1[${String(j)}]`, 26] as const),
    ...Array.from({ length: 9 }, (_, m) => [`W2[${String(m)}]`, 26] as const),
    ...Array.from({ length: 3 }, (_, j) => [`b2[${String(j)}]`, 25] as const),
    ...Array.from({ length: 3 }, (_, j) => [`op:matvec2[${String(j)}]`, 25] as const),
    ...Array.from({ length: 3 }, (_, j) => [`op:add2[${String(j)}]`, 24] as const),
    ...Array.from({ length: 3 }, (_, j) => [`z2[${String(j)}]`, 23] as const),
    ...Array.from({ length: 3 }, (_, j) => [`op:tanh2[${String(j)}]`, 22] as const),
    ...Array.from({ length: 3 }, (_, j) => [`a2[${String(j)}]`, 21] as const),
    ...Array.from({ length: 3 }, (_, m) => [`W3[${String(m)}]`, 21] as const),
    ...[['b3[0]', 20], ['op:matvec3', 20], ['op:add3', 19], ['z3', 18], ['op:sigmoid', 17], ['ŷ', 16]] as const,
  ].map(([id, step]) => [id, step]),
)

describe('волна ∂: значения градиентов появляются шагом backward (UAT 2026-12-03 №8; ревью 2026-12-15)', () => {
  it('(а) урок 1, шаг 3 («∂», mse-grad): ∂L/∂ŷ ещё не на узлах — приход отдельным шагом', () => {
    const spec = LESSON1_SCENARIO
    for (const id of ['ŷ', 'op:add', 'op:matvec', 'b[0]', 'W[0]', 'x[0]']) {
      expect(gradAfter(spec, 3, id), `${id}: до прихода волны — «н/д»`).toBeUndefined()
    }
  })

  it('(б) урок 1, шаг 4 (приход на ŷ): ŷ — число; «+»/«·»/b/W/x — «н/д»', () => {
    const spec = LESSON1_SCENARIO
    expect(gradAfter(spec, 4, 'ŷ'), '∂L/∂ŷ приходит на ŷ своим шагом').toBeDefined()
    for (const id of ['op:add', 'op:matvec', 'b[0]', 'W[0]', 'x[0]']) {
      expect(gradAfter(spec, 4, id), `${id}: до своего хопа — «н/д»`).toBeUndefined()
    }
  })

  it('(в) урок 1, шаг 5 («+»-hop): «+» — число; веер — следующий шаг', () => {
    const spec = LESSON1_SCENARIO
    expect(gradAfter(spec, 5, 'op:add'), '∂ на «+» — своим шагом').toBeDefined()
    for (const id of ['op:matvec', 'b[0]', 'W[0]', 'x[0]']) {
      expect(gradAfter(spec, 5, id), `${id}: веер — следующий шаг`).toBeUndefined()
    }
  })

  it('(г) урок 1, шаг 6 (веер): «·»/b₁ несут числа; ∂w₁,₁/∂x на веере НЕ появляются (приход — следующий шаг)', () => {
    const spec = LESSON1_SCENARIO
    for (const id of ['ŷ', 'op:add', 'op:matvec', 'b[0]']) {
      expect(gradAfter(spec, 6, id), `${id}: веер — потребители градиента с числами`).toBeDefined()
    }
    for (const id of ['W[0]', 'x[0]']) {
      expect(gradAfter(spec, 6, id), `${id}: значение ∂ — только на приходе (шаг 7)`).toBeUndefined()
    }
  })

  it('(д) урок 1, шаг 7 (приход): все ∂-узлы несут числа — ∂w₁,₁ под w₁,₁, ∂x под x', () => {
    const spec = LESSON1_SCENARIO
    for (const id of ['ŷ', 'op:add', 'op:matvec', 'b[0]', 'W[0]', 'x[0]']) {
      expect(gradAfter(spec, 7, id), `${id}: backward завершён`).toBeDefined()
    }
  })

  it('(а–д) урок 2 — зеркало урока 1', () => {
    const spec = LESSON2_SCENARIO
    expect(gradAfter(spec, 3, 'ŷ'), 'ŷ до прихода — «н/д»').toBeUndefined()
    expect(gradAfter(spec, 4, 'ŷ'), 'ŷ — число на приходе').toBeDefined()
    expect(gradAfter(spec, 5, 'op:add'), '∂ на «+» — своим шагом').toBeDefined()
    expect(gradAfter(spec, 6, 'b[0]'), 'веер: b₁ — число').toBeDefined()
    expect(gradAfter(spec, 6, 'W[1]'), 'W до прихода — «н/д»').toBeUndefined()
    for (const id of ['ŷ', 'op:add', 'op:matvec', 'b[0]', 'W[0]', 'W[1]', 'x[0]', 'x[1]']) {
      expect(gradAfter(spec, 7, id), `${id}: backward завершён`).toBeDefined()
    }
  })

  it('(волна) спираль: хопы по правилу прихода — «∂» 15; ŷ 16; σ 17; приход ∂z3 18; «+»3 19; веер L3 20; a2/W3 21; приход ∂z2 23; «+»2 24; веер L2 25; a1/W2 26; приход ∂z1 28; «+»1 29; веер L1 30; x/W1 31', () => {
    const spec = SPIRAL_SCENARIO
    // через «∂» (15): на узлах ещё ничего; hop (16) — ŷ
    expect(gradAfter(spec, 15, 'ŷ'), 'ŷ до hop-прихода — «н/д»').toBeUndefined()
    expect(gradAfter(spec, 16, 'ŷ'), 'ŷ с hop-прихода').toBeDefined()
    expect(gradAfter(spec, 16, 'z3'), 'z3 до sigmoid-grad — «н/д»').toBeUndefined()
    // через sigmoid-grad (17): σ — число (∂ŷ); z3 ещё нет (приход — отдельный шаг)
    expect(gradAfter(spec, 17, 'op:sigmoid'), '∂ŷ под σ — шагом sigmoid-grad').toBeDefined()
    // через приход ∂z3 (18): z3 — число; «+» ещё нет
    expect(gradAfter(spec, 17, 'z3'), 'z3 до прихода ∂z3 — «н/д»').toBeUndefined()
    expect(gradAfter(spec, 18, 'z3'), '∂z3 на вертикали — своим приход-шагом').toBeDefined()
    expect(gradAfter(spec, 18, 'op:add3'), '∂z3 под «+» — шаг add3-grad (следующий)').toBeUndefined()
    // через add-grad L3 (19): «+»3 — число; веер L3 ещё нет
    expect(gradAfter(spec, 19, 'op:add3'), 'op:add3: хоп 19').toBeDefined()
    expect(gradAfter(spec, 19, 'op:matvec3'), 'веер L3 — следующий шаг').toBeUndefined()
    // через веер L3 (20): matvec3/b3 — числа; a2/W3 ещё нет (arrival)
    expect(gradAfter(spec, 20, 'op:matvec3'), 'веер L3 — число').toBeDefined()
    expect(gradAfter(spec, 20, 'b3[0]'), 'веер L3: b3 — число').toBeDefined()
    expect(gradAfter(spec, 20, 'a2[0]'), 'a2 до arrival L3 — «н/д»').toBeUndefined()
    // через arrival L3 (21): a2/W3 — числа (value-узлы прихода); станции tanh2
    // ЧИСТЫЕ (свой шаг — tanh-grad 22, план 4.1-28: «горят и посчитаны …
    // хотя tanh должен гореть и быть посчитан только на следующем шаге»);
    // z2-семейство ещё нет
    for (const id of ['a2[0]', 'W3[0]']) {
      expect(gradAfter(spec, 21, id), `${id}: arrival L3`).toBeDefined()
    }
    expect(gradAfter(spec, 21, 'op:tanh2[0]'), 'станция tanh2 чистая на приходе — «н/д»').toBeUndefined()
    expect(gradAfter(spec, 21, 'z2[0]'), 'z2 до tanh-grad L2 — «н/д»').toBeUndefined()
    // через tanh-grad L2 (22): ∂a2 под tanh-станциями — СВОЙ шаг; z2 ещё нет
    expect(gradAfter(spec, 22, 'op:tanh2[1]'), '∂a2 под tanh2 — свой tanh-grad шаг (22)').toBeDefined()
    expect(gradAfter(spec, 22, 'z2[1]'), 'z2 до прихода ∂z2 — «н/д»').toBeUndefined()
    // через приход ∂z2 (23): z2 — число; «+»2 ещё нет
    expect(gradAfter(spec, 23, 'z2[1]'), '∂z2 на вертикали — своим приход-шагом').toBeDefined()
    expect(gradAfter(spec, 23, 'op:add2[1]'), '∂z2 под «+» — шаг add2-grad (следующий)').toBeUndefined()
    // через add-grad L2 (24): z2/op:add2 — числа; веер L2 ещё нет
    for (const id of ['z2[1]', 'op:add2[1]']) {
      expect(gradAfter(spec, 24, id), `${id}: хоп 24`).toBeDefined()
    }
    expect(gradAfter(spec, 24, 'op:matvec2[1]'), 'веер L2 — следующий шаг').toBeUndefined()
    // через веер L2 (25): matvec2/b2 — числа; a1/W2 ещё нет (arrival)
    expect(gradAfter(spec, 25, 'b2[1]'), 'веер L2: b2 — число').toBeDefined()
    expect(gradAfter(spec, 25, 'a1[1]'), 'a1 до arrival L2 — «н/д»').toBeUndefined()
    // через arrival L2 (26): a1/W2 — числа; станции tanh1 ЧИСТЫЕ (свой шаг —
    // tanh-grad 27, план 4.1-28); z1-семейство ещё нет
    for (const id of ['a1[1]', 'W2[4]']) {
      expect(gradAfter(spec, 26, id), `${id}: arrival L2`).toBeDefined()
    }
    expect(gradAfter(spec, 26, 'op:tanh1[1]'), 'станция tanh1 чистая на приходе — «н/д»').toBeUndefined()
    expect(gradAfter(spec, 26, 'z1[2]'), 'z1 до tanh-grad L1 — «н/д»').toBeUndefined()
    // через tanh-grad L1 (27): ∂a1 под tanh-станциями — СВОЙ шаг; z1 ещё нет
    expect(gradAfter(spec, 27, 'op:tanh1[1]'), '∂a1 под tanh1 — свой tanh-grad шаг (27)').toBeDefined()
    expect(gradAfter(spec, 27, 'z1[2]'), 'z1 до прихода ∂z1 — «н/д»').toBeUndefined()
    // через приход ∂z1 (28): z1 — число; «+»1 ещё нет
    expect(gradAfter(spec, 28, 'z1[0]'), '∂z1 на вертикали — своим приход-шагом').toBeDefined()
    expect(gradAfter(spec, 28, 'op:add1[0]'), '∂z1 под «+» — шаг add1-grad (следующий)').toBeUndefined()
    // через add-grad L1 (29): z1/op:add1 — числа; веер L1 ещё нет
    expect(gradAfter(spec, 29, 'op:add1[0]'), 'op:add1: хоп 29').toBeDefined()
    expect(gradAfter(spec, 29, 'op:matvec1[0]'), 'веер L1 — следующий шаг').toBeUndefined()
    // через веер L1 (30): matvec1/b1 — числа; x/W1 ещё нет (arrival)
    expect(gradAfter(spec, 30, 'b1[0]'), 'веер L1: b1 — число').toBeDefined()
    expect(gradAfter(spec, 30, 'W1[0]'), 'W1 до arrival L1 — «н/д»').toBeUndefined()
    // через arrival L1 (31): всё
    for (const id of ['z1[0]', 'op:add1[0]', 'b1[0]', 'W1[0]', 'x[0]', 'x[1]']) {
      expect(gradAfter(spec, 31, id), `${id}: backward завершён`).toBeDefined()
    }
  })

  it.each([LESSON1_SCENARIO, LESSON2_SCENARIO, SPIRAL_SCENARIO] as const)(
    '(г) $id: step каждого grad-биндинга = ожидаемый индекс хопа (защита от дрейфа спек/walk)',
    (spec) => {
      const expected = spec.id === 'lesson-3-spiral' ? SPIRAL_HOPS : LINEAR_HOPS
      for (const node of spec.render.nodes) {
        if (node.grad === undefined) continue
        const step = 'step' in node.grad ? node.grad.step : undefined
        expect(step, `${spec.id}, узел ${node.id}: grad-биндинг несёт шаг хопа`).toBe(expected[node.id])
      }
    },
  )
})

/**
 * Гейты цепочки 33 спирали (gap-цикл 4, направление A — план 4.1-24; апрув
 * владельца 2026-12-18, схема дословно): волна ходит по op-станциям И по
 * вертикалям значений — после каждой операции слоя отдельный приход-шаг
 * (forward s3/s5/s8/s10/s13/s15, backward s19/s24/s29), «∂» — последний
 * forward-шаг (s16), update — s33. Приход вертикали = ОДИН шаг: все
 * элементы вертикали в узлах одного шага (уточнение владельца «по
 * вертикали загораются сразу все значения»); приход-шаги — hop-ы БЕЗ оп
 * (sum(ops) = walk.length = 21 держится на 33 шагах). Числа вертикалей —
 * гейтами value-биндингов на шаге прихода (на клик позже шага операции —
 * канон; суперседит «молчаливое» появление на опе слоя).
 */
describe('Спираль: цепочка 33 — приход-шаги вертикалей (план 4.1-24, цикл 4)', () => {
  const steps = SPIRAL_SCENARIO.render.steps

  it('фазовая карта 16F/16B/1U: «∂» = s16 (последний forward), update = s33; sum(ops) = 21 на 33 шагах', () => {
    expect(steps).toHaveLength(33)
    const phases = steps.map((s) => s.phase)
    expect(phases.filter((p) => p === 'forward'), 'forward 16').toHaveLength(16)
    expect(phases.filter((p) => p === 'backward'), 'backward 16').toHaveLength(16)
    expect(phases.filter((p) => p === 'update'), 'update 1').toHaveLength(1)
    const total = steps.reduce((acc, s) => acc + s.ops.length, 0)
    expect(total, 'гейт полноты: покрытие walked-оп полное').toBe(SPIRAL_SCENARIO.ops.length)
    expect(total, 'sum(ops) = walk.length = 21').toBe(21)
    // «∂» — 1-based s16 = 0-based 15, фаза forward, лосс молча в клике
    expect(steps[15]!.phase, '«∂» — ПОСЛЕДНИЙ forward-шаг (канон)').toBe('forward')
    expect(steps[15]!.anchor).toBe('op:bce-grad')
    expect(steps[15]!.ops, 'лосс + ∂ŷ — молча в клике «∂»').toEqual([9, 10])
    // первый backward — s17 (приход ∂ŷ на ŷ), update — s33
    expect(steps.findIndex((s) => s.phase === 'backward')).toBe(16)
    expect(steps[32]!.phase).toBe('update')
    expect(steps[32]!.ops, 'update — sgd-опа').toEqual([20])
  })

  it('9 приходов вертикалей — hop-ы без оп, вертикаль ОДНИМ шагом (все элементы в узлах): forward s3/s5/s8/s10/s13/s15, backward s19/s24/s29', () => {
    /** Группа шага: anchor + lit. */
    const groupOf = (i: number): readonly string[] => [steps[i]!.anchor, ...steps[i]!.lit]
    const arrivals: readonly (readonly [number, readonly string[]])[] = [
      [2, ['z1[0]', 'z1[1]', 'z1[2]']],
      [4, ['a1[0]', 'a1[1]', 'a1[2]']],
      [7, ['z2[0]', 'z2[1]', 'z2[2]']],
      [9, ['a2[0]', 'a2[1]', 'a2[2]']],
      [12, ['z3']],
      [14, ['ŷ']],
      [18, ['z3']],
      [23, ['z2[0]', 'z2[1]', 'z2[2]']],
      [28, ['z1[0]', 'z1[1]', 'z1[2]']],
    ]
    for (const [i, vertical] of arrivals) {
      expect(steps[i]!.ops, `s${String(i + 1)}: приход — hop без оп (движок не вызывается)`).toEqual([])
      expect(steps[i]!.phase === 'backward', `s${String(i + 1)}: forward-приходы — до backward`).toBe(i >= 16)
      expect([...groupOf(i)].sort(), `s${String(i + 1)}: вертикаль разом, не по-элементно`).toEqual([...vertical].sort())
      expect(steps[i]!.edges.length, `s${String(i + 1)}: явные рёбра прихода`).toBeGreaterThan(0)
    }
    // явные рёбра приходов: forward — В узлы вертикали (образец edgesInto,
    // анимация до lit); backward — ребро от станции к вертикали (реверс-
    // анимация до lit, план 4.1-28 — «до выделенного элемента»)
    expect(steps[2]!.edges.map((e) => `${e.from}->${e.to}`).sort()).toEqual(
      ['op:add1[0]->z1[0]', 'op:add1[1]->z1[1]', 'op:add1[2]->z1[2]'].sort(),
    )
    expect(steps[12]!.edges.map((e) => `${e.from}->${e.to}`)).toEqual(['op:add3->z3'])
    expect(steps[14]!.edges.map((e) => `${e.from}->${e.to}`)).toEqual(['op:sigmoid->ŷ'])
    expect(steps[18]!.edges.map((e) => `${e.from}->${e.to}`), 's19: ребро z3→σ — реверс до lit z3').toEqual([
      'z3->op:sigmoid',
    ])
    // backward-фазы у ∂z-приходов
    expect(steps[18]!.phase, 's19 — backward').toBe('backward')
    expect(steps[23]!.phase, 's24 — backward').toBe('backward')
    expect(steps[28]!.phase, 's29 — backward').toBe('backward')
  })

  it('числа вертикалей — гейты value-биндингов на шаге прихода: z1,1 на s3 (0-based 2), НЕ на s2 (шаге «+»)', () => {
    const stepOf = (id: string, kind: 'value' | 'grad'): number | undefined => {
      const n = SPIRAL_SCENARIO.render.nodes.find((x) => x.id === id)
      const b = kind === 'value' ? n?.value : n?.grad
      return b !== undefined && 'step' in b ? b.step : undefined
    }
    // forward: значение появляется на приходе (sourceOp — опа add/tanh слоя)
    expect(stepOf('z1[0]', 'value'), 'z1 — приход s3').toBe(2)
    expect(stepOf('z1[2]', 'value'), 'z1 — вся вертикаль одним гейтом').toBe(2)
    expect(stepOf('a1[1]', 'value'), 'a1 — приход s5').toBe(4)
    expect(stepOf('z2[0]', 'value'), 'z2 — приход s8').toBe(7)
    expect(stepOf('a2[2]', 'value'), 'a2 — приход s10').toBe(9)
    expect(stepOf('z3', 'value'), 'z3,1 — приход s13').toBe(12)
    expect(stepOf('ŷ', 'value'), 'ŷ — приход s15').toBe(14)
    // op-станции — на своих оп-шагах (число на станции, куда пришла волна)
    expect(stepOf('op:add1[0]', 'value'), '«+»1 — шаг add-опы s2').toBe(1)
    expect(stepOf('op:tanh1[0]', 'value'), 'tanh1 — шаг activate-опы s4').toBe(3)
    expect(stepOf('op:sigmoid', 'value'), 'σ — шаг sigmoid-опы s14').toBe(13)
    expect(stepOf('op:bce-grad', 'value'), '«∂» — клик s16').toBe(15)
    // backward: ∂z — на приходе, НЕ на веере/опе
    expect(stepOf('z3', 'grad'), '∂z3 — приход s19').toBe(18)
    expect(stepOf('z2[1]', 'grad'), '∂z2 — приход s24').toBe(23)
    expect(stepOf('z1[2]', 'grad'), '∂z1 — приход s29').toBe(28)
    expect(stepOf('op:add3', 'grad'), '∂z3 под «+» — add3-grad s20 (следом)').toBe(19)
    expect(stepOf('op:matvec3', 'grad'), '∂z3 под «·» — веер s21').toBe(20)
    expect(stepOf('ŷ', 'grad'), '∂ŷ — hop s17').toBe(16)
    // гейт полноты: каждый приход вертикали гейтится ровно своим шагом
    const arrivalSteps = [2, 4, 7, 9, 12, 14]
    const verticals = ['z1[0]', 'a1[0]', 'z2[0]', 'a2[0]', 'z3', 'ŷ']
    for (const [k, id] of verticals.entries()) {
      expect(stepOf(id, 'value'), `${id}: гейт = 0-based индекс прихода`).toBe(arrivalSteps[k])
    }
  })
})

/**
 * Гейты класса ошибки владельца (gap-цикл 5, направление A — план 4.1-28;
 * вердикт re-приёмки cycle 4 блока 1, «не ok», дословно: «На обратном шаге
 * после * горят и посчитаны ноды для tanh, a2,2 и w2,1, хотя tanh должен
 * гореть и быть посчитан только на следующем шаге. Плюс несоответствие по
 * анимации: на всех других уроках при обратном распространении анимация
 * идёт до выделенного элемента, а тут горит и после него. Нужна
 * детерминированность везде»). Канон: один сдвиг за шаг; значение появляется
 * на станции, куда пришла волна; анимация — строго ДО выделенного элемента;
 * станция горит и считает только на СВОЁМ шаге.
 */
describe('Спираль: детерминированность backward — гейты класса (план 4.1-28, cycle 5)', () => {
  const steps = SPIRAL_SCENARIO.render.steps

  it('гейт «станция не на приходе»: hop-шаг (без оп) — ТОЛЬКО value-узлы, op-станций в группе нет (приход-шаги s22/s27/s32 — подмножество класса)', () => {
    for (const [i, s] of steps.entries()) {
      if (s.ops.length !== 0) continue
      const opIds = [s.anchor, ...s.lit].filter((id) => id.startsWith('op:'))
      expect(opIds, `s${String(i + 1)}: приход = value-узлы, станций нет (класс «приход без op:*»)`).toEqual([])
    }
  })

  it('гейт «анимация до элемента»: КАЖДЫЙ backward-шаг — рёбра заданы, у каждого ребра конец анимации (from при реверсе) — lit/anchor шага, второй конец — источник волны (группа предыдущего шага); ребра «за lit» и «через lit дальше» невозможны', () => {
    /** Группа шага (anchor + lit) и рёбра предыдущего шага — источник волны. */
    const groupOf = (i: number): ReadonlySet<string> => new Set([steps[i]!.anchor, ...steps[i]!.lit])
    for (let i = 16; i < 32; i++) {
      const s = steps[i]!
      expect(s.phase, `s${String(i + 1)}: backward-диапазон цепочки`).toBe('backward')
      const group = groupOf(i)
      const prev = groupOf(i - 1)
      expect(s.edges.length, `s${String(i + 1)}: рёбра заданы ЯВНО (derive по backward-фазе удалён — edgesTouching дал бы ребро с from вне группы)`).toBeGreaterThan(0)
      for (const e of s.edges) {
        const endsInGroup = [group.has(e.from), group.has(e.to)].filter(Boolean).length
        expect(endsInGroup, `s${String(i + 1)}: ребро ${e.from}->${e.to} — ровно один конец в группе шага`).toBe(1)
        expect(group.has(e.from), `s${String(i + 1)}: ребро ${e.from}->${e.to} — конец анимации (реверс) на lit ${e.from}`).toBe(true)
        expect(prev.has(e.to), `s${String(i + 1)}: ребро ${e.from}->${e.to} — идёт от источника волны ${e.to} (пара «в lit + из lit дальше» невозможна)`).toBe(true)
      }
    }
    // update — без рёбер (подсветка параметров без анимации)
    expect(steps[32]!.edges, 'update — рёбер нет').toEqual([])
  })

  it('инварианты цепочки перегейтчены: 33 шага (16F/16B/1U), sum(ops) = 21, приходы вееров s22/s27/s32, tanh-grad s23/s28', () => {
    expect(steps).toHaveLength(33)
    const phases = steps.map((s) => s.phase)
    expect(phases.filter((p) => p === 'forward')).toHaveLength(16)
    expect(phases.filter((p) => p === 'backward')).toHaveLength(16)
    expect(phases.filter((p) => p === 'update')).toHaveLength(1)
    expect(steps.reduce((acc, s) => acc + s.ops.length, 0)).toBe(21)
    /** Группа шага: anchor + lit. */
    const groupOf = (i: number): readonly string[] => [steps[i]!.anchor, ...steps[i]!.lit]
    // приходы вееров — hop без оп, ТОЛЬКО value-узлы своего слоя
    const arrivals: readonly (readonly [number, readonly string[]])[] = [
      [21, [...Array.from({ length: 3 }, (_, m) => `W3[${String(m)}]`), 'a2[0]', 'a2[1]', 'a2[2]']],
      [26, [...Array.from({ length: 9 }, (_, m) => `W2[${String(m)}]`), 'a1[0]', 'a1[1]', 'a1[2]']],
      [31, [...Array.from({ length: 6 }, (_, m) => `W1[${String(m)}]`), 'x[0]', 'x[1]']],
    ]
    for (const [i, values] of arrivals) {
      expect(steps[i]!.ops, `s${String(i + 1)}: приход веера — hop без оп`).toEqual([])
      expect(steps[i]!.phase, `s${String(i + 1)}: backward`).toBe('backward')
      expect([...groupOf(i)].sort(), `s${String(i + 1)}: только value-узлы (станции tanh — на своём шаге)`).toEqual([...values].sort())
    }
    // tanh-grad — следующий шаг за приходом: станции горят и считают ЗДЕСЬ
    expect(steps[22]!.ops, 's23: tanh2-grad-опа').toEqual([14])
    expect([...groupOf(22)].sort(), 's23: станции tanh2 горят').toEqual(['op:tanh2[0]', 'op:tanh2[1]', 'op:tanh2[2]'].sort())
    expect(steps[27]!.ops, 's28: tanh1-grad-опа').toEqual([17])
    expect([...groupOf(27)].sort(), 's28: станции tanh1 горят').toEqual(['op:tanh1[0]', 'op:tanh1[1]', 'op:tanh1[2]'].sort())
  })
})

/**
 * Гейты класса владельца (gap-цикл 6 — план 4.1-30; вердикт re-приёмки
 * cycle 5 2026-12-18 дословно: «На линейной в обратном распространении после
 * + горят ноды * и b1, а на спирале только *»): веер = «·» + b ВМЕСТЕ —
 * потребители градиента, одинаково на всех уроках (эталон — s7 урока 1:
 * anchor op:matvec, lit ['b[0]'], рёбра «·»→«+» и b→«+», нарратив «горят
 * «·» и b₁»). «+»-grad шаг — горит только «+»: b не горит и не показывает ∂
 * до веера (grad-гейты b = веерные опы — факт отображения пинен живым
 * срезом и e2e). Кросс-уроковый класс невозможен по построению спеки.
 */
describe('Веер = «·» + b на всех уроках — гейты класса (план 4.1-30, cycle 6)', () => {
  const SPECS = [LESSON1_SCENARIO, LESSON2_SCENARIO, SPIRAL_SCENARIO] as const

  /** b-узлы слоя опы (линейные уроки — b[0]; спираль — b{layer}[...]). */
  const bIdsOfLayer = (spec: ScenarioModel, layer: number): readonly string[] =>
    spec.id === 'lesson-3-spiral'
      ? spec.render.nodes.filter((n) => n.id.startsWith(`b${String(layer)}[`)).map((n) => n.id)
      : ['b[0]']

  it.each(SPECS)('$id: каждый веер (backward matvec-grad) — anchor «·»-станция + ВСЕ b-узлы слоя горят с ребром b→«+»; «+»-grad — только «+», без b', (spec) => {
    const groupOf = (i: number): ReadonlySet<string> => new Set([spec.render.steps[i]!.anchor, ...spec.render.steps[i]!.lit])
    let fans = 0
    let addGrads = 0
    for (const [i, s] of spec.render.steps.entries()) {
      if (s.phase !== 'backward' || s.ops.length === 0) continue
      const op = spec.ops[s.ops[s.ops.length - 1]!]!
      if (op.op === 'matvec-grad') {
        fans++
        expect(s.anchor.startsWith('op:matvec'), `s${String(i + 1)}: anchor веера — «·»-станция`).toBe(true)
        const group = groupOf(i)
        for (const bId of bIdsOfLayer(spec, op.layer)) {
          expect(group.has(bId), `s${String(i + 1)}: b-узел ${bId} горит вместе с «·» (веер = «·»+b)`).toBe(true)
          expect(
            s.edges.some((e) => e.from === bId && e.to.startsWith('op:add')),
            `s${String(i + 1)}: явное ребро ${bId} → «+»-станция (эталон s7)`,
          ).toBe(true)
        }
      }
      if (op.op === 'add-grad') {
        addGrads++
        expect(s.anchor.startsWith('op:add'), `s${String(i + 1)}: anchor «+»-grad — «+»-станция`).toBe(true)
        for (const id of groupOf(i)) {
          expect(id.startsWith('b'), `s${String(i + 1)}: «+»-grad без b-узлов (найден ${id})`).toBe(false)
        }
      }
    }
    // класс запинен на всех веерах/«+»-grad урока: 1 (уроки 1–2) / 3 (спираль)
    expect(fans, `${spec.id}: веера найдены`).toBe(spec.id === 'lesson-3-spiral' ? 3 : 1)
    expect(addGrads, `${spec.id}: «+»-grad шаги найдены`).toBe(spec.id === 'lesson-3-spiral' ? 3 : 1)
  })

  it('уроки 1/2: эталон-веер s7 — anchor op:matvec, lit [b[0]], рёбра «·»→«+» и b→«+» (канон cycle 6 без регрессии)', () => {
    for (const spec of [LESSON1_SCENARIO, LESSON2_SCENARIO] as const) {
      const s = spec.render.steps[6]!
      expect(s.anchor, `${spec.id}: s7 anchor — «·»`).toBe('op:matvec')
      expect(s.lit, `${spec.id}: s7 lit — b₁`).toEqual(['b[0]'])
      expect(s.edges.map((e) => `${e.from}->${e.to}`).sort()).toEqual(['b[0]->op:add', 'op:matvec->op:add'].sort())
    }
  })

  it('спираль: инварианты цепочки перегейтчены — 33 шага (16F/16B/1U), sum(ops)=21; веерные группы s21/s26/s31 = «·» + b своего слоя', () => {
    const steps = SPIRAL_SCENARIO.render.steps
    expect(steps).toHaveLength(33)
    const phases = steps.map((s) => s.phase)
    expect(phases.filter((p) => p === 'forward')).toHaveLength(16)
    expect(phases.filter((p) => p === 'backward')).toHaveLength(16)
    expect(phases.filter((p) => p === 'update')).toHaveLength(1)
    expect(steps.reduce((acc, s) => acc + s.ops.length, 0), 'sum(ops) = walk.length = 21').toBe(21)
    const groupOf = (i: number): readonly string[] => [steps[i]!.anchor, ...steps[i]!.lit]
    expect([...groupOf(20)].sort(), 's21 = «·»3 + b3').toEqual(['b3[0]', 'op:matvec3'])
    expect([...groupOf(25)].sort(), 's26 = «·»2 + b2').toEqual(
      ['b2[0]', 'b2[1]', 'b2[2]', 'op:matvec2[0]', 'op:matvec2[1]', 'op:matvec2[2]'],
    )
    expect([...groupOf(30)].sort(), 's31 = «·»1 + b1').toEqual(
      ['b1[0]', 'b1[1]', 'b1[2]', 'op:matvec1[0]', 'op:matvec1[1]', 'op:matvec1[2]'],
    )
  })
})

/**
 * Гейты нотации узлов и кликов op-станций (re-ревью 2026-12-15, блоки
 * 2.2/2.4, план 4.1-14): метки узлов трёх уроков — без квадратных скобок
 * (нижние индексы с запятой, 1-based — w1,1/b1/z1,1; субскрипт делает
 * рендер; накрывает и бэктик-шаблоны спирали); каждый op-узел кликабелен —
 * click.drill резолвится resolveRef-ом из записи последней walked-опы шага,
 * чью группу станция представляет (драйвер formulaTokens.test); gradLabel
 * (цель-именованная подпись ∂) задан у всех op-узлов с grad-биндингом.
 */
describe('Нотация узлов и клики op-станций (план 4.1-14, блоки 2.2/2.4)', () => {
  const SPECS = [LESSON1_SCENARIO, LESSON2_SCENARIO, SPIRAL_SCENARIO] as const

  /** Записи walked-оп сэмпла 1 (драйвер formulaTokens.test). */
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

  /** Узел op:* → индекс последней walked-опы шага, чью группу он
   *  представляет (первый шаг с этой станцией; «∂» — ops [bce]..[bce-grad]:
   *  расчёт числа станции — bce-grad-опа). */
  function opIndexOfNode(spec: ScenarioModel): ReadonlyMap<string, number> {
    const map = new Map<string, number>()
    for (const step of spec.render.steps) {
      if (step.ops.length === 0) continue
      for (const id of [step.anchor, ...step.lit]) {
        if (id.startsWith('op:') && !map.has(id)) map.set(id, step.ops[step.ops.length - 1]!)
      }
    }
    return map
  }

  it.each(SPECS)('$id: ни одна метка узла не содержит квадратных скобок (нижние индексы с запятой, 1-based — блок 2.4)', (spec) => {
    for (const n of spec.render.nodes) {
      expect(n.label.includes('['), `${spec.id}/${n.id}: метка «${n.label}» без скобок`).toBe(false)
      expect(n.label, `${spec.id}/${n.id}: метка непуста`).not.toBe('')
    }
  })

  it.each(SPECS)('$id: каждый op-узел кликабелен (блок 2.2) — click.drill резолвится из записи своего шага', (spec) => {
    const records = sampleRecords(spec)
    const opIndex = opIndexOfNode(spec)
    for (const n of spec.render.nodes) {
      if (n.kind !== 'op') continue
      expect(n.click, `${spec.id}/${n.id}: op-узел имеет click.drill`).toBeDefined()
      const idx = opIndex.get(n.id)
      expect(idx, `${spec.id}/${n.id}: станция в op-группе шага с опами`).toBeDefined()
      const record = records[idx!]!
      expect(
        resolveRef(record, n.click!.drill),
        `${spec.id}/${n.id}: ref «${n.click!.drill}» резолвится из шага ${String(idx! + 1)} (${record.op})`,
      ).not.toBeNull()
    }
  })

  it.each(SPECS)('$id: gradLabel задан у каждого op-узла с grad-биндингом (подпись ∂ именуется целью)', (spec) => {
    for (const n of spec.render.nodes) {
      if (n.kind === 'op' && n.grad !== undefined) {
        expect(n.gradLabel, `${spec.id}/${n.id}: gradLabel — спек-данные`).toBeDefined()
        expect(n.gradLabel?.startsWith('∂'), `${spec.id}/${n.id}: gradLabel начинается с ∂`).toBe(true)
        expect(n.gradLabel, `${spec.id}/${n.id}: цель-именованная, не безымянное «∂»`).not.toBe('∂')
      }
    }
  })
})

/**
 * Гейты нотации формул панели (re-ревью 2026-12-15, блок 5, план 4.1-15):
 * формулы шагов/операций трёх уроков — построчно (formulas, formula =
 * formulas[0] — первичная строка ленты/пилюль), градиенты именуются целью
 * («∂L/» из имён убран — ∂ŷ/∂z/∂w1,1/∂b1), степень — явная «^2» с LHS
 * (глифов «²» и pow()/** нет), канон множителей «локальная · входящий»
 * (формулы веера заканчиваются входящим ∂z), транспонирование «ᵀ» спирали
 * сохранено. Движковые ключи записи (∂L/∂·-симы grads/ref) не тронуты —
 * гейт смотрит ТОЛЬКО поля формул спеков.
 */
describe('Нотация формул: построчно, имена = нодам, ^2 с LHS, канон множителей (план 4.1-15, блок 5)', () => {
  const SPECS = [LESSON1_SCENARIO, LESSON2_SCENARIO, SPIRAL_SCENARIO] as const

  it.each(SPECS)('$id: у каждого шага formulas.length ≥ 1 и formula = formulas[0] (первичная строка ленты)', (spec) => {
    for (const s of spec.render.steps) {
      expect(s.formulas.length, `${spec.id}/${s.id}: хотя бы одна строка формулы`).toBeGreaterThanOrEqual(1)
      expect(s.formula, `${spec.id}/${s.id}: formula = formulas[0]`).toBe(s.formulas[0])
      for (const line of s.formulas) {
        expect(line.includes('='), `${spec.id}/${s.id}: строка «${line}» — равенство с LHS`).toBe(true)
      }
    }
    for (const o of spec.ops) {
      expect(o.formula.trim().length, `${spec.id}/${o.op}: первичная формула непуста`).toBeGreaterThan(0)
      if (o.formulas !== undefined) {
        expect(o.formula, `${spec.id}/${o.op}: formula = formulas[0]`).toBe(o.formulas[0])
      }
    }
  })

  it.each(SPECS)('$id: ни одна формула шагов/операций не несёт старый префикс-цели «∂L/» (градиент именуется целью)', (spec) => {
    for (const s of spec.render.steps) {
      for (const line of s.formulas) {
        expect(line.includes('∂L/'), `${spec.id}/${s.id}: строка «${line}» без «∂L/»`).toBe(false)
      }
    }
    for (const o of spec.ops) {
      expect(o.formula.includes('∂L/'), `${spec.id}/${o.op}: формула «${o.formula}» без «∂L/»`).toBe(false)
    }
  })

  it.each(SPECS)('$id: степень — явная «^2» с LHS; глифов «²» и pow()/** в формулах нет (решение 6 блока 1)', (spec) => {
    const allLines = [...spec.render.steps.flatMap((s) => s.formulas), ...spec.ops.map((o) => o.formula)]
    for (const line of allLines) {
      expect(line.includes('²'), `${spec.id}: «${line}» без верхнего индекса «²»`).toBe(false)
      expect(line.includes('pow('), `${spec.id}: «${line}» без pow(`).toBe(false)
      expect(line.includes('**'), `${spec.id}: «${line}» без **`).toBe(false)
    }
    const mse = spec.ops.find((o) => o.op === 'mse')
    if (spec.loss.kind === 'mse') {
      expect(mse?.formula, `${spec.id}: mse — LHS-равенство с явной «^2»`).toBe('L = (ŷ − y)^2')
    }
    if (spec.loss.kind === 'bce') {
      const bce = spec.ops.find((o) => o.op === 'bce')
      expect(bce?.formula.startsWith('L ='), `${spec.id}: BCE — LHS-равенство`).toBe(true)
    }
  })

  it('урок 1/2: канон веера — обе строки заканчиваются входящим «∂z»; add-grad «∂b1 = ∂z»; «∂»-шаг «∂ŷ = …»', () => {
    for (const spec of [LESSON1_SCENARIO, LESSON2_SCENARIO] as const) {
      const fan = spec.ops.find((o) => o.op === 'matvec-grad')
      expect(fan?.formulas, `${spec.id}: веер — две строки`).toEqual(['∂w1,1 = x · ∂z', '∂x = W · ∂z'])
      expect(fan?.formulas?.every((line) => line.endsWith('∂z')), `${spec.id}: обе строки веера заканчиваются входящим ∂z`).toBe(true)
      const addGrad = spec.ops.find((o) => o.op === 'add-grad')
      expect(addGrad?.formula, `${spec.id}: add-grad`).toBe('∂b1 = ∂z')
      const mseGrad = spec.ops.find((o) => o.op === 'mse-grad')
      expect(mseGrad?.formula, `${spec.id}: «∂»-шаг`).toBe('∂ŷ = 2 · (ŷ − y)')
    }
  })

  it('спираль: слоевые matvec-grad — пары «∂W[j,i]»/«∂a…» (компонентная нотация ∂W, внешнее произведение — ревью CodeRabbit PR #5); обе строки заканчиваются входящим ∂z…; tanh-grad — «(1 − a…^2) · ∂a…»', () => {
    const ops = SPIRAL_SCENARIO.ops
    const matvecGrads = ops.filter((o) => o.op === 'matvec-grad')
    expect(matvecGrads.map((o) => o.formulas)).toEqual([
      ['∂W3[j,i] = a2[i] · ∂z3[j]', '∂a2 = W3ᵀ · ∂z3'],
      ['∂W2[j,i] = a1[i] · ∂z2[j]', '∂a1 = W2ᵀ · ∂z2'],
      ['∂W1[j,i] = x[i] · ∂z1[j]', '∂x = W1ᵀ · ∂z1'],
    ])
    for (const o of matvecGrads) {
      expect(
        o.formulas?.every(
          (line) =>
            line.endsWith('∂z3') ||
            line.endsWith('∂z2') ||
            line.endsWith('∂z1') ||
            line.endsWith('∂z3[j]') ||
            line.endsWith('∂z2[j]') ||
            line.endsWith('∂z1[j]'),
        ),
        `${o.op} L${String(o.layer)}: строки заканчиваются входящим ∂z`,
      ).toBe(true)
    }
    expect(ops.find((o) => o.op === 'tanh-grad' && o.layer === 2)?.formula).toBe('∂z2 = (1 − a2^2) · ∂a2')
    expect(ops.find((o) => o.op === 'tanh-grad' && o.layer === 1)?.formula).toBe('∂z1 = (1 − a1^2) · ∂a1')
    expect(ops.find((o) => o.op === 'sigmoid-grad')?.formula, 'канон «локальная · входящий»').toBe('∂z3 = ŷ(1 − ŷ) · ∂ŷ')
    expect(ops.find((o) => o.op === 'bce-grad')?.formula).toBe('∂ŷ = −(y − ŷ)/(ŷ(1 − ŷ))')
    expect(ops.find((o) => o.op === 'sgd')?.formula).toBe('W = W − η · ∂w1,1')
  })

  it('эталон-константы несут ту же нотацию формул/нарративов (числа не тронуты — гейт etalon.test)', () => {
    for (let k = 0; k < LESSON1_SCENARIO.ops.length; k++) {
      expect(ETALON_LESSON1_SAMPLE_1[k]!.formula).toBe(LESSON1_SCENARIO.ops[k]!.formula)
      expect(ETALON_LESSON1_SAMPLE_1[k]!.narrative).toBe(LESSON1_SCENARIO.ops[k]!.narrative)
    }
  })
})
