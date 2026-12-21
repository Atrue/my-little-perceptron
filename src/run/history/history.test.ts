import { beforeEach, describe, expect, it } from 'vitest'
import { buildLossChartData, sessionGeometryOf } from './index'
import { TrainingRun } from '../trainingRun'
import { isSampleRecord, type SampleRecord } from '../types'
import { SPIRAL_SCENARIO } from '../scenario'

/**
 * История обучения (UX-05, планы 01.1-03 → 01.2-02): per-sample история
 * сессии (SampleRecord на границе сэмпла, стартовые записи прогонов) —
 * источник графика лосса (ось — сэмплы сессии, разделители прогонов).
 * Сброс — перезапуск прогона: история живёт до reload, поэтому каждый
 * тест — свежий TrainingRun (семантика reload). Носитель — спираль
 * 2-(3-3)-1 (план 04-06, D-54); спек пинится явно. Построители истории
 * получают спек прогона явным аргументом (04-08) и реестр не читают.
 * Ряды истории звена удалены вместе с звеньевым слоем (D-64 п.1);
 * лосс-чарт питается epochLossPoints/completedEpochs/sessionGeometry.
 */

const SPEC = SPIRAL_SCENARIO
const SAMPLE_COUNT = SPEC.samples.length
/** Длина цепочки презентации спирали (кликов на сэмпл) — шаги сэмплов в e2e-стиле. */
const STEPS = SPEC.render.steps.length
/** Всех плоских весов спирали: W1×6, b1×3, W2×9, b2×3, W3×3, b3. */
const WEIGHT_COUNT = 25

/** Плоские стартовые веса (layer-major: W1, b1, W2, b2, W3, b3). */
const START_FLAT: number[] = []
for (const key of ['w1', 'b1', 'w2', 'b2', 'w3', 'b3'] as const) {
  START_FLAT.push(...(SPEC.startWeights[key] as number[]).flat())
}

/** Свежий прогон на каждый тест — сессия без истории (семантика reload). */
let run: TrainingRun

beforeEach(() => {
  run = new TrainingRun(SPEC)
})

/** Завершает две эпохи: FF эпохи 1 → следующая → FF эпохи 2. */
function runTwoEpochs(): void {
  run.runEpoch()
  run.advance()
  run.runEpoch()
}

/** Записи сэмплов истории (стартовые записи отброшены). */
function sampleRecords(): SampleRecord[] {
  return run.sampleHistory.filter(isSampleRecord)
}

describe('Геометрия сессии: sessionGeometryOf + buildLossChartData (01.2-02)', () => {
  it('полные эпохи → x-границы эпох; сброс → граница прогона; база линии текущей эпохи', () => {
    expect(sessionGeometryOf([], 0, SPEC)).toEqual({ runBounds: [], epochEndXs: [], samples: 0, samplesBefore: 0 })
    run.runEpoch()
    expect(sessionGeometryOf(run.sampleHistory, run.completedEpochs.length, SPEC)).toEqual({
      runBounds: [],
      epochEndXs: [SAMPLE_COUNT],
      samples: SAMPLE_COUNT,
      samplesBefore: SAMPLE_COUNT,
    })
    // старт эпохи 2
    run.advance()
    run.runEpoch()
    expect(sessionGeometryOf(run.sampleHistory, run.completedEpochs.length, SPEC)).toEqual({
      runBounds: [],
      epochEndXs: [SAMPLE_COUNT, SAMPLE_COUNT * 2],
      samples: SAMPLE_COUNT * 2,
      samplesBefore: SAMPLE_COUNT * 2,
    })
    // сброс после двух эпох: граница прогона на 100, точки эпох живы
    run.reset()
    const afterReset = sessionGeometryOf(run.sampleHistory, run.completedEpochs.length, SPEC, {
      runId: run.runId,
      epoch: run.epoch,
    })
    expect(afterReset.runBounds).toEqual([SAMPLE_COUNT * 2])
    expect(afterReset.epochEndXs).toEqual([SAMPLE_COUNT, SAMPLE_COUNT * 2])
    expect(afterReset.samples).toBe(SAMPLE_COUNT * 2)
    // сэмплов прогона 2 ещё нет
    expect(afterReset.samplesBefore).toBe(SAMPLE_COUNT * 2)
    // эпоха 1 прогона 2
    run.runEpoch()
    const afterRun2 = sessionGeometryOf(run.sampleHistory, run.completedEpochs.length, SPEC, {
      runId: run.runId,
      epoch: run.epoch,
    })
    expect(afterRun2.runBounds).toEqual([SAMPLE_COUNT * 2])
    expect(afterRun2.epochEndXs).toEqual([SAMPLE_COUNT, SAMPLE_COUNT * 2, SAMPLE_COUNT * 3])
    expect(afterRun2.samples).toBe(SAMPLE_COUNT * 3)
    expect(afterRun2.samplesBefore).toBe(SAMPLE_COUNT * 2)
  })

  it('сброс внутри эпохи: граница прогона без точки эпохи (эпоха не завершена)', () => {
    // сэмплы 1–2 эпохи 1
    for (let i = 0; i < 2 * STEPS; i++) run.advance()
    run.reset()
    const g = sessionGeometryOf(run.sampleHistory, run.completedEpochs.length, SPEC)
    expect(g.runBounds).toEqual([2])
    expect(g.epochEndXs).toEqual([])
    expect(g.samples).toBe(2)
  })

  it('buildLossChartData: точки эпох на накопительных позициях сессии; линия нового прогона — правее границы', () => {
    runTwoEpochs()
    run.reset()
    const geometry = sessionGeometryOf(run.sampleHistory, run.completedEpochs.length, SPEC, {
      runId: run.runId,
      epoch: run.epoch,
    })
    const chart = buildLossChartData(run.epochLossPoints, run.completedEpochs, geometry, SPEC)
    expect(chart.dots.map((p) => p.x)).toEqual([SAMPLE_COUNT, SAMPLE_COUNT * 2])
    expect(chart.dots[1]!.y).toBe(run.completedEpochs[1]!.lossAfter)
    expect(chart.runBounds).toEqual([SAMPLE_COUNT * 2])
    // текущая эпоха прогона 2 чиста
    expect(chart.line).toHaveLength(0)
    // первые два сэмпла прогона 2: линия растёт правее границы — по точке на сэмпл
    for (let i = 0; i < 2 * STEPS; i++) run.advance()
    const geometry2 = sessionGeometryOf(run.sampleHistory, run.completedEpochs.length, SPEC, {
      runId: run.runId,
      epoch: run.epoch,
    })
    expect(run.epochLossPoints, 'лосс-точка на лосс-опе каждого сэмпла').toHaveLength(2)
    const chart2 = buildLossChartData(run.epochLossPoints, run.completedEpochs, geometry2, SPEC)
    expect(chart2.line.map((p) => p.x)).toEqual([SAMPLE_COUNT * 2 + 1, SAMPLE_COUNT * 2 + 2])
    expect(chart2.line.map((p) => p.y)).toEqual([...run.epochLossPoints])
    expect(chart2.runBounds).toEqual([SAMPLE_COUNT * 2])
    expect(Number.isFinite(chart2.yMin)).toBe(true)
    expect(Number.isFinite(chart2.yMax)).toBe(true)
  })
})

describe('historyLine: непрерывная полилиния всей лосс-истории (блок 7.2, план 4.1-17)', () => {
  /** Допуск инварианта «график = движок» (прецедент boundaryPlane-теста). */
  const INV = 1e-9

  it('точки эпох соединены: сортированное слияние dots+line по x монотонно; стык «dot эпохи → сэмпл новой эпохи» без разрыва', () => {
    run.runEpoch() // эпоха 1 завершена: dot на границе SAMPLE_COUNT
    run.advance() // старт эпохи 2 — лосс-точек ещё нет
    for (let i = 0; i < 2 * STEPS; i++) run.advance() // два сэмпла эпохи 2
    const geometry = sessionGeometryOf(run.sampleHistory, run.completedEpochs.length, SPEC, {
      runId: run.runId,
      epoch: run.epoch,
    })
    const chart = buildLossChartData(run.epochLossPoints, run.completedEpochs, geometry, SPEC)
    expect(chart.dots, 'одна завершённая эпоха').toHaveLength(1)
    expect(chart.line, 'два сэмпла текущей эпохи').toHaveLength(2)
    expect(chart.historyLine, 'полилиния = dot + линия текущей эпохи').toHaveLength(3)
    const xs = chart.historyLine.map((p) => p.x)
    for (let i = 1; i < xs.length; i++) {
      expect(xs[i]!, 'соседние x монотонны').toBeGreaterThanOrEqual(xs[i - 1]!)
    }
    expect(xs).toEqual([SAMPLE_COUNT, SAMPLE_COUNT + 1, SAMPLE_COUNT + 2])
    // стык соединён: вершина 0 — dot эпохи, вершина 1 — первый сэмпл линии
    expect(chart.historyLine[0]!.x).toBe(chart.dots[0]!.x)
    expect(chart.historyLine[1]!.x).toBe(chart.line[0]!.x)
    expect(chart.historyLine[0]!.y).toBe(chart.dots[0]!.y)
    expect(chart.historyLine[1]!.y).toBe(chart.line[0]!.y)
  })

  it('после прыжка эпохи линия не исчезает: historyLine — цепочка точек завершённых эпох (соседние эпохи соединены ребром)', () => {
    runTwoEpochs()
    run.advance() // эпоха 3 начата: точек текущей эпохи ещё нет
    const geometry = sessionGeometryOf(run.sampleHistory, run.completedEpochs.length, SPEC, {
      runId: run.runId,
      epoch: run.epoch,
    })
    const chart = buildLossChartData(run.epochLossPoints, run.completedEpochs, geometry, SPEC)
    expect(chart.line, 'линия новой эпохи чиста').toHaveLength(0)
    expect(chart.dots).toHaveLength(2)
    // полилиния несёт обе точки эпох — визуально соединены ребром dot0→dot1
    expect(chart.historyLine).toEqual(chart.dots)
    expect(chart.historyLine.map((p) => p.x)).toEqual([SAMPLE_COUNT, SAMPLE_COUNT * 2])
    expect(chart.historyLine.map((p) => p.y)).toEqual([
      run.completedEpochs[0]!.lossAfter,
      run.completedEpochs[1]!.lossAfter,
    ])
  })

  it('инвариант «график = движок»: числа historyLine — только lossAfter summaries / lossPoints (допуск 1e-9)', () => {
    runTwoEpochs()
    run.advance() // эпоха 3
    for (let i = 0; i < STEPS; i++) run.advance() // один сэмпл текущей эпохи
    const geometry = sessionGeometryOf(run.sampleHistory, run.completedEpochs.length, SPEC, {
      runId: run.runId,
      epoch: run.epoch,
    })
    const chart = buildLossChartData(run.epochLossPoints, run.completedEpochs, geometry, SPEC)
    const source = [...run.completedEpochs.map((s) => s.lossAfter), ...run.epochLossPoints]
    expect(chart.historyLine).toHaveLength(run.completedEpochs.length + run.epochLossPoints.length)
    for (const p of chart.historyLine) {
      const fromRun = source.some((v) => Math.abs(v - p.y) <= INV)
      expect(fromRun, `вершина y=${String(p.y)} — число движка (новых вычислений нет)`).toBe(true)
    }
    // значения на позициях точек эпох = lossAfter summaries
    for (const dot of chart.dots) {
      const vertex = chart.historyLine.find((p) => p.x === dot.x)
      expect(vertex, `dot x=${String(dot.x)} — вершина полилинии`).toBeDefined()
      expect(Math.abs(vertex!.y - dot.y)).toBeLessThanOrEqual(INV)
    }
    // значения на позициях сэмплов линии = lossPoints
    for (const lp of chart.line) {
      const vertex = chart.historyLine.find((p) => p.x === lp.x)
      expect(vertex).toBeDefined()
      expect(Math.abs(vertex!.y - lp.y)).toBeLessThanOrEqual(INV)
    }
  })
})

describe('История обучения: лосс и сводные эпох (UX-05)', () => {
  it('лосс-точки обеих эпох сохранены: сводные L до/после корректны', () => {
    runTwoEpochs()
    expect(run.completedEpochs).toHaveLength(2)
    const first = run.completedEpochs[0]!
    const second = run.completedEpochs[1]!
    // эпоха 1: L до — bce первого сэмпла (число движка)
    expect(first.epoch).toBe(1)
    expect(first.lossBefore).toBe(sampleRecords()[0]!.loss)
    expect(first.lossBefore).toBeGreaterThan(0)
    // точки текущей (второй) эпохи доступны: сводка согласована с ними
    expect(run.epochLossPoints).toHaveLength(SAMPLE_COUNT)
    expect(second.epoch).toBe(2)
    expect(second.lossBefore).toBe(run.epochLossPoints[0])
    expect(second.lossAfter).toBe(run.epochLossPoints[SAMPLE_COUNT - 1]!)
  })

  it('сводка эпохи: числа конечны (спираль); точность удалена с экраном эпохи (ревью 2026-12-15)', () => {
    runTwoEpochs()
    for (const s of run.completedEpochs) {
      expect(Number.isFinite(s.lossBefore)).toBe(true)
      expect(Number.isFinite(s.lossAfter)).toBe(true)
    }
    for (const p of run.epochLossPoints) expect(Number.isFinite(p)).toBe(true)
    // per-sample история: записи сэмплов конечны, лосс согласован с границами эпох
    const samples = sampleRecords()
    expect(samples).toHaveLength(SAMPLE_COUNT * 2)
    for (const rec of samples) {
      expect(Number.isFinite(rec.loss)).toBe(true)
      expect(Number.isFinite(rec.yhat)).toBe(true)
      expect(rec.weights).toHaveLength(WEIGHT_COUNT)
      for (const w of rec.weights) expect(Number.isFinite(w)).toBe(true)
    }
    // L до/после каждой эпохи — лосс первого/последнего сэмпла этой эпохи
    expect(samples[0]!.loss).toBe(run.completedEpochs[0]!.lossBefore)
    expect(samples[SAMPLE_COUNT - 1]!.loss).toBe(run.completedEpochs[0]!.lossAfter)
    expect(samples[SAMPLE_COUNT]!.loss).toBe(run.completedEpochs[1]!.lossBefore)
    expect(samples[SAMPLE_COUNT * 2 - 1]!.loss).toBe(run.completedEpochs[1]!.lossAfter)
  })
})
