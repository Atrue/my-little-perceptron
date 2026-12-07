import { describe, expect, it } from 'vitest'
import { buildModel, SampleCursor } from '../../tensor'
import { nodeGrad } from '../../ui/graph/graphHint'
import { getRun, swapLesson } from '../run'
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

  it('граф циклами по слоям: 70 узлов (64 + 6 станций BCE-цепи, UAT 2026-12-03 №10), 8 рамок «Нейрон 1…7, Лосс»; члены рамок = параметры + «·»/«+» + станции лосс-цепи', () => {
    const spec = SPIRAL_SCENARIO
    const r = spec.render
    expect(r.nodes).toHaveLength(70)
    expect(r.frames.map((f) => f.title)).toEqual([
      'Нейрон 1',
      'Нейрон 2',
      'Нейрон 3',
      'Нейрон 4',
      'Нейрон 5',
      'Нейрон 6',
      'Нейрон 7',
      'Лосс',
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
    // члены рамок — параметры + «·»/«+» нейрона + станции лосс-цепи (рамка
    // «Лосс» — UAT №10); значения/активации/входы, σ и «∂» — вне рамок
    const members = new Set(r.frames.flatMap((f) => f.nodes))
    for (const n of r.nodes) {
      const internal =
        n.role === 'param' || (n.kind === 'op' && (n.label === '·' || n.label === '+' || n.id.startsWith('op:loss-')))
      expect(members.has(n.id), `${n.id} ${internal ? '— внутренний — член рамки' : '— последующее вычисление — вне рамки'}`).toBe(internal)
    }
    // группы шагов без dangling-ссылок; шагов = ops.length; лосс-шаг (bce,
    // №10) — станция цепи BCE в группе, видимые шаги непусты
    expect(r.stepGroups).toHaveLength(spec.ops.length)
    for (const [step, ids] of r.stepGroups.entries()) {
      if (spec.ops[step]?.phase === 'loss') {
        expect(ids.length, `шаг ${String(step)}: лосс-группа = станции BCE-цепи`).toBe(6)
      } else {
        expect(ids.length, `шаг ${String(step)}: группа непуста`).toBeGreaterThan(0)
      }
      for (const id of ids) expect(known.has(id), `шаг ${String(step)}: узел ${id} существует`).toBe(true)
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

  it.each(LESSONS)('$id: render — ровно 5 канонических полей, без formula/segments/series', (spec) => {
    // Компиляция-гейт: любое поле типа вне канонического набора роняет tsc -b.
    const compositionGate: keyof ScenarioRender extends
      'layerSymbols' | 'nodes' | 'edges' | 'stepGroups' | 'frames' ? true : never = true
    expect(compositionGate, 'состав типа ScenarioRender = 5 канонических полей').toBe(true)
    expect(Object.keys(spec.render).sort(), `${spec.id}: ключи render`).toEqual([
      'edges',
      'frames',
      'layerSymbols',
      'nodes',
      'stepGroups',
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
 * Спираль — зеркально (единое правило A1): op:bce-grad, h[2], шаг 10.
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

  it('спираль: y и op:bce-grad {grad h/2/0 шаг 10} — единое правило A1', () => {
    const r = SPIRAL_SCENARIO.render
    const y = r.nodes.find((n) => n.id === 'y')
    expect(y, 'узел-метка y на графе спирали').toBeDefined()
    expect(y!.kind).toBe('value')
    expect(y!.value).toEqual({ kind: 'target' })
    const dg = r.nodes.find((n) => n.id === 'op:bce-grad')
    expect(dg, 'станция backward-опы лосс-градиента на графе').toBeDefined()
    expect(dg!.kind).toBe('op')
    expect(dg!.label).toBe('∂')
    expect(dg!.value, '∂L/∂ŷ спирали — grad тензора h[2], шаг bce-grad').toEqual({
      kind: 'grad',
      slot: 'h',
      layer: 2,
      index: 0,
      step: 10,
    })
  })
})

/**
 * Гейты рамки «Лосс» (план 4.1-10, UAT 2026-12-03 №7 визуальная часть/№10):
 * forward-pass получает недостающий шаг «до L» — станции вычисления лосса на
 * графах всех трёх уроков с биндингами lossChain (значения — из expander-цепи,
 * гейт hint.test.ts) и слотом L для итога; рамка-нейрон «Лосс» с коллапсом в
 * блок L (blockLabel); лосс-группа шага = станции (подсветка «от ŷ/y вперёд
 * до L» — inventory loss→входящие рёбра); «∂» сдвинута правее лосс-рамки.
 */
describe('Граф: рамка «Лосс» — станции вычисления лосса (план 4.1-10, UAT 2026-12-03 №7/№10)', () => {
  it('урок 1: 11 узлов/11 рёбер/2 рамки; «−» (lossChain[0]) и «²» (слот L) на шаге 2; рёбра цепи; лосс-группа = станции; рамка loss {Лосс, blockLabel L, drill L}', () => {
    const r = LESSON1_SCENARIO.render
    expect(r.nodes).toHaveLength(11)
    expect(r.edges).toHaveLength(11)
    const sub = r.nodes.find((n) => n.id === 'op:loss-sub')
    expect(sub, 'станция «−» на графе').toBeDefined()
    expect(sub!.kind).toBe('op')
    expect(sub!.label).toBe('−')
    expect(sub!.value, 'значение «−» — lossChain[0] с гейтом лосс-опы (шаг 2)').toEqual({ kind: 'lossChain', index: 0, step: 2 })
    const sq = r.nodes.find((n) => n.id === 'op:loss-sq')
    expect(sq, 'станция «²» на графе').toBeDefined()
    expect(sq!.label).toBe('²')
    expect(sq!.value, 'итог лосса — слот L с тем же гейтом').toEqual({ kind: 'tensor', slot: 'L', layer: 0, index: 0, step: 2 })
    // рёбра цепи лосса; backward-рёбра ŷ/y→∂ не тронуты
    expect(r.edges.some((e) => e.from === 'ŷ' && e.to === 'op:loss-sub'), 'ребро ŷ→«−»').toBe(true)
    expect(r.edges.some((e) => e.from === 'y' && e.to === 'op:loss-sub'), 'ребро y→«−»').toBe(true)
    expect(r.edges.some((e) => e.from === 'op:loss-sub' && e.to === 'op:loss-sq'), 'ребро «−»→«²»').toBe(true)
    expect(r.edges.some((e) => e.from === 'ŷ' && e.to === 'op:mse-grad'), 'ребро ŷ→∂').toBe(true)
    expect(r.edges.some((e) => e.from === 'y' && e.to === 'op:mse-grad'), 'ребро y→∂').toBe(true)
    // лосс-группа шага = станции (не пустая — UAT №7)
    expect([...r.stepGroups[2]!]).toEqual(['op:loss-sub', 'op:loss-sq'])
    // рамка «Лосс»: члены = станции (y вне рамки — как x вне нейрона)
    const frame = r.frames.find((f) => f.id === 'loss')
    expect(frame, 'рамка «Лосс» на графе').toBeDefined()
    expect(frame!.title).toBe('Лосс')
    expect([...frame!.nodes]).toEqual(['op:loss-sub', 'op:loss-sq'])
    expect(frame!.output).toEqual({ kind: 'tensor', slot: 'L', layer: 0, index: 0, step: 2 })
    expect(frame!.drill, 'клик по коллапс-блоку — drill лосса').toBe('L')
    expect(frame!.blockLabel, 'метка коллапс-блока — L').toBe('L')
    expect(r.frames.map((f) => f.id)).toEqual(['n1', 'loss'])
    for (const f of r.frames) expect(f.nodes.includes('y'), 'y вне рамок').toBe(false)
    // «∂» сдвинута правее лосс-рамки (правее обеих станций)
    const dg = r.nodes.find((n) => n.id === 'op:mse-grad')!
    expect(dg.col, '«∂» правее станции «²»').toBeGreaterThan(sq!.col)
  })

  it('урок 2: зеркально — 13 узлов/13 рёбер/2 рамки, станции и рамка «Лосс» те же', () => {
    const r = LESSON2_SCENARIO.render
    expect(r.nodes).toHaveLength(13)
    expect(r.edges).toHaveLength(13)
    const sub = r.nodes.find((n) => n.id === 'op:loss-sub')
    expect(sub, 'станция «−» на графе').toBeDefined()
    expect(sub!.value).toEqual({ kind: 'lossChain', index: 0, step: 2 })
    const sq = r.nodes.find((n) => n.id === 'op:loss-sq')
    expect(sq!.value).toEqual({ kind: 'tensor', slot: 'L', layer: 0, index: 0, step: 2 })
    expect(r.edges.some((e) => e.from === 'ŷ' && e.to === 'op:loss-sub'), 'ребро ŷ→«−»').toBe(true)
    expect(r.edges.some((e) => e.from === 'y' && e.to === 'op:loss-sub'), 'ребро y→«−»').toBe(true)
    expect(r.edges.some((e) => e.from === 'op:loss-sub' && e.to === 'op:loss-sq'), 'ребро «−»→«²»').toBe(true)
    expect([...r.stepGroups[2]!]).toEqual(['op:loss-sub', 'op:loss-sq'])
    const frame = r.frames.find((f) => f.id === 'loss')
    expect(frame, 'рамка «Лосс» на графе').toBeDefined()
    expect([...frame!.nodes]).toEqual(['op:loss-sub', 'op:loss-sq'])
    expect(frame!.blockLabel).toBe('L')
    expect(r.frames.map((f) => f.id)).toEqual(['n1', 'loss'])
    const dg = r.nodes.find((n) => n.id === 'op:mse-grad')!
    expect(dg.col).toBeGreaterThan(sq!.col)
  })

  it('спираль: 70 узлов/8 рамок; шесть станций BCE-цепи ln/·/ln/·/+/− с lossChain 0..4 и слотом L (шаг 9); лосс-группа = станции; «∂» правее рамки', () => {
    const r = SPIRAL_SCENARIO.render
    expect(r.nodes).toHaveLength(70)
    expect(r.frames).toHaveLength(8)
    const expected = [
      { id: 'op:loss-log', label: 'ln', index: 0 },
      { id: 'op:loss-mul1', label: '·', index: 1 },
      { id: 'op:loss-log2', label: 'ln', index: 2 },
      { id: 'op:loss-mul2', label: '·', index: 3 },
      { id: 'op:loss-add', label: '+', index: 4 },
    ]
    for (const e of expected) {
      const st = r.nodes.find((n) => n.id === e.id)
      expect(st, `станция ${e.id} на графе`).toBeDefined()
      expect(st!.label, `глиф станции ${e.id}`).toBe(e.label)
      expect(st!.value, `биндинг станции ${e.id} — lossChain[${String(e.index)}] с гейтом шага 9`).toEqual({
        kind: 'lossChain',
        index: e.index,
        step: 9,
      })
    }
    const neg = r.nodes.find((n) => n.id === 'op:loss-neg')
    expect(neg, 'итоговая станция «−» на графе').toBeDefined()
    expect(neg!.label).toBe('−')
    expect(neg!.value, 'итог BCE — слот L с гейтом шага 9').toEqual({ kind: 'tensor', slot: 'L', layer: 2, index: 0, step: 9 })
    // рёбра цепи: ŷ/y → ln, далее по станциям до «−»; backward-рёбра не тронуты
    expect(r.edges.some((e) => e.from === 'ŷ' && e.to === 'op:loss-log'), 'ребро ŷ→ln').toBe(true)
    expect(r.edges.some((e) => e.from === 'y' && e.to === 'op:loss-log'), 'ребро y→ln').toBe(true)
    const chain = ['op:loss-log', 'op:loss-mul1', 'op:loss-log2', 'op:loss-mul2', 'op:loss-add', 'op:loss-neg']
    for (let i = 0; i < chain.length - 1; i++) {
      expect(r.edges.some((e) => e.from === chain[i] && e.to === chain[i + 1]!), `ребро цепи ${chain[i]}→${chain[i + 1]}`).toBe(true)
    }
    expect(r.edges.some((e) => e.from === 'ŷ' && e.to === 'op:bce-grad'), 'ребро ŷ→∂').toBe(true)
    // лосс-группа шага (индекс 9) = станции
    expect([...r.stepGroups[9]!]).toEqual(chain)
    // рамка «Лосс» — восьмая
    const frame = r.frames.find((f) => f.id === 'loss')
    expect(frame, 'рамка «Лосс» на графе спирали').toBeDefined()
    expect([...frame!.nodes]).toEqual(chain)
    expect(frame!.output).toEqual({ kind: 'tensor', slot: 'L', layer: 2, index: 0, step: 9 })
    expect(frame!.drill).toBe('L')
    expect(frame!.blockLabel).toBe('L')
    expect(r.frames.map((f) => f.id)).toEqual(['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'loss'])
    // «∂» сдвинута правее всех станций лосс-рамки
    const dg = r.nodes.find((n) => n.id === 'op:bce-grad')!
    const maxStationCol = Math.max(...r.nodes.filter((n) => n.id.startsWith('op:loss-')).map((n) => n.col))
    expect(dg.col, '«∂» правее лосс-рамки').toBeGreaterThan(maxStationCol)
  })
})

/**
 * Гейты волны ∂ (план 4.1-11, UAT 2026-12-03 №8): значение ∂ на узле графа
 * появляется ровно шагом backward-волны — шагом walked-опы, которая пишет/
 * показывает этот градиент; до своего хопа — undefined («н/д» в стабильном
 * слоте под узлом). Значения — НЕ обгоняют волну: на mse-grad шаге ∂ виден
 * только на ŷ; на шаге «+» (add-grad) — на z, «+», «·» и b; на шаге «·»
 * (matvec-grad) — на W и x. Гейт (г) сверяет step каждого grad-биндинга
 * спеков с ожидаемым walked-индексом хопа — защита от дрейфа спек/walk.
 *
 * Драйвер — фасад run (прецедент formulaTokens.test): swapLesson → курсор →
 * advance до walked-индекса → nodeGrad по списку узлов (bindingGrad читает
 * sampleOpValues прогона — те же числа, что видит UI).
 */

/** nodeGrad узла id после advance до walked-индекса включительно (свежий прогон спека). */
function gradAfter(spec: ScenarioModel, through: number, id: string): number | undefined {
  swapLesson(spec.id)
  const cursor = getRun().activeCursor
  for (let k = 0; k <= through; k++) cursor.advance()
  const nodes = new Map(spec.render.nodes.map((n) => [n.id, n]))
  return nodeGrad(nodes, id)
}

/** Ожидаемые шаги хопов grad-биндингов линейного урока (walked-индексы после
 *  расщепления: mse-grad 3, add-grad 4, matvec-grad 5). Для identity-уроков
 *  zPost-алиас: ∂L/∂z пишется на лосс-градиенте (шаг 3), но ПОКАЗЫВАЕТСЯ
 *  шагом «+» (4) — показ позже записи, замечание №8. */
const LINEAR_HOPS: Readonly<Record<string, number>> = {
  ŷ: 3,
  z: 4,
  'op:add': 4,
  'op:matvec': 4,
  'b[0]': 4,
  'W[0]': 5,
  'x[0]': 5,
  'W[1]': 5,
  'x[1]': 5,
}

/** Ожидаемые шаги хопов спирали — по слоям от выхода (walked-индексы:
 *  bce-grad 10, sigmoid-grad 11, add/matvec-grad L3 12/13, tanh-grad L2 14,
 *  add/matvec-grad L2 15/16, tanh-grad L1 17, add/matvec-grad L1 18/19). */
const SPIRAL_HOPS: Readonly<Record<string, number>> = Object.fromEntries(
  [
    ...['x[0]', 'x[1]'].map((id) => [id, 19] as const),
    ...Array.from({ length: 6 }, (_, m) => [`W1[${String(m)}]`, 19] as const),
    ...Array.from({ length: 3 }, (_, j) => [`b1[${String(j)}]`, 18] as const),
    ...Array.from({ length: 3 }, (_, j) => [`op:matvec1[${String(j)}]`, 17] as const),
    ...Array.from({ length: 3 }, (_, j) => [`op:add1[${String(j)}]`, 17] as const),
    ...Array.from({ length: 3 }, (_, j) => [`z1[${String(j)}]`, 17] as const),
    ...Array.from({ length: 3 }, (_, j) => [`op:tanh1[${String(j)}]`, 16] as const),
    ...Array.from({ length: 3 }, (_, j) => [`a1[${String(j)}]`, 16] as const),
    ...Array.from({ length: 9 }, (_, m) => [`W2[${String(m)}]`, 16] as const),
    ...Array.from({ length: 3 }, (_, j) => [`b2[${String(j)}]`, 15] as const),
    ...Array.from({ length: 3 }, (_, j) => [`op:matvec2[${String(j)}]`, 14] as const),
    ...Array.from({ length: 3 }, (_, j) => [`op:add2[${String(j)}]`, 14] as const),
    ...Array.from({ length: 3 }, (_, j) => [`z2[${String(j)}]`, 14] as const),
    ...Array.from({ length: 3 }, (_, j) => [`op:tanh2[${String(j)}]`, 13] as const),
    ...Array.from({ length: 3 }, (_, j) => [`a2[${String(j)}]`, 13] as const),
    ...Array.from({ length: 3 }, (_, m) => [`W3[${String(m)}]`, 13] as const),
    ...[['b3[0]', 12], ['op:matvec3', 11], ['op:add3', 11], ['z3', 11], ['op:sigmoid', 10], ['ŷ', 10]] as const,
  ].map(([id, step]) => [id, step]),
)

describe('волна ∂: значения градиентов появляются шагом backward (UAT 2026-12-03 №8, план 4.1-11)', () => {
  it('(а) урок 1, walked-индекс 3 (mse-grad): ∂ виден только на ŷ; z/«+»/«·»/b/W/x — «н/д»', () => {
    const spec = LESSON1_SCENARIO
    expect(gradAfter(spec, 3, 'ŷ'), 'ŷ — число (∂L/∂ŷ с лосс-градиента)').toBeDefined()
    for (const id of ['z', 'op:add', 'op:matvec', 'b[0]', 'W[0]', 'x[0]']) {
      expect(gradAfter(spec, 3, id), `${id}: до своего хопа — «н/д»`).toBeUndefined()
    }
  })

  it('(б) урок 1, walked-индекс 4 (add-grad, хоп «+»): z/«+»/«·»/b — числа; W/x — «н/д»', () => {
    const spec = LESSON1_SCENARIO
    for (const id of ['z', 'op:add', 'op:matvec', 'b[0]']) {
      expect(gradAfter(spec, 4, id), `${id}: ∂ с хопа «+»`).toBeDefined()
    }
    for (const id of ['W[0]', 'x[0]']) {
      expect(gradAfter(spec, 4, id), `${id}: вес-градиент — следующий шаг`).toBeUndefined()
    }
  })

  it('(в) урок 1, walked-индекс 5 (matvec-grad, хоп «·»): все ∂-узлы несут числа', () => {
    const spec = LESSON1_SCENARIO
    for (const id of ['ŷ', 'z', 'op:add', 'op:matvec', 'b[0]', 'W[0]', 'x[0]']) {
      expect(gradAfter(spec, 5, id), `${id}: backward завершён`).toBeDefined()
    }
  })

  it('(а–в) урок 2 — зеркало урока 1 (те же walked-индексы 3/4/5)', () => {
    const spec = LESSON2_SCENARIO
    expect(gradAfter(spec, 3, 'ŷ'), 'ŷ — число на mse-grad').toBeDefined()
    expect(gradAfter(spec, 3, 'z'), 'z до хопа — «н/д»').toBeUndefined()
    for (const id of ['z', 'op:add', 'op:matvec', 'b[0]']) {
      expect(gradAfter(spec, 4, id), `${id}: ∂ с хопа «+»`).toBeDefined()
    }
    expect(gradAfter(spec, 4, 'W[1]'), 'W до хопа «·» — «н/д»').toBeUndefined()
    for (const id of ['ŷ', 'z', 'op:add', 'op:matvec', 'b[0]', 'W[0]', 'W[1]', 'x[0]', 'x[1]']) {
      expect(gradAfter(spec, 5, id), `${id}: backward завершён`).toBeDefined()
    }
  })

  it('(волна) спираль: хопы по слоям от выхода — ŷ 10; z3 11; b3 12; a2/W3 13; z2 14; b2 15; a1/W2 16; z1 17; b1 18; x/W1 19', () => {
    const spec = SPIRAL_SCENARIO
    // через bce-grad (10): ŷ — число, z3 ещё нет
    expect(gradAfter(spec, 10, 'ŷ'), 'ŷ с лосс-градиента').toBeDefined()
    expect(gradAfter(spec, 10, 'z3'), 'z3 до sigmoid-grad — «н/д»').toBeUndefined()
    // через matvec-grad L3 (13): z3-семейство, b3, a2/W3 — числа; z2-семейство ещё нет
    for (const id of ['z3', 'op:add3', 'op:matvec3', 'b3[0]', 'a2[0]', 'W3[0]']) {
      expect(gradAfter(spec, 13, id), `${id}: хопы слоёв 11–13`).toBeDefined()
    }
    expect(gradAfter(spec, 13, 'z2[0]'), 'z2 до tanh-grad L2 — «н/д»').toBeUndefined()
    // через matvec-grad L2 (16): z2/b2/a1/W2 — числа; z1-семейство ещё нет
    for (const id of ['z2[1]', 'op:add2[1]', 'b2[1]', 'a1[1]', 'W2[4]']) {
      expect(gradAfter(spec, 16, id), `${id}: хопы слоёв 14–16`).toBeDefined()
    }
    expect(gradAfter(spec, 16, 'z1[2]'), 'z1 до tanh-grad L1 — «н/д»').toBeUndefined()
    // через matvec-grad L1 (19): всё
    for (const id of ['z1[0]', 'op:add1[0]', 'b1[0]', 'W1[0]', 'x[0]', 'x[1]']) {
      expect(gradAfter(spec, 19, id), `${id}: backward завершён`).toBeDefined()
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
