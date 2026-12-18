import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  buildLossChartData,
  capLinkHistory,
  linkHistoryOf,
  sessionGeometryOf,
  seriesOf,
  type HistorySeries,
  type LinkHistoryPoint,
  type LinkSeries,
} from './index'
import { TrainingRun } from '../trainingRun'
import { isSampleRecord, type SampleRecord } from '../types'
import { activateScenario, LESSON1_SCENARIO, SPIRAL_SCENARIO } from '../scenario'

/**
 * История обучения (UX-05/UX-06, планы 01.1-03 → 01.2-02): per-sample
 * история сессии (SampleRecord на границе сэмпла, стартовые записи прогонов)
 * — источник графика лосса (ось — сэмплы сессии, разделители прогонов) и
 * истории звена цепи (linkHistoryOf). Сброс — перезапуск прогона: история
 * живёт до reload, поэтому каждый тест — свежий TrainingRun (семантика reload).
 * Носитель — спираль 2-(3-3)-1 (план 04-06, D-54): многослойные серии —
 * весовые символы слоёв (W1 — 6 рядов), узловые активации (a1 — 3 ряда),
 * звено W — все 25 весов; спек пинится явно. Построители истории получают
 * спек (серии) ПРОГОНА явным аргументом (04-08) и реестр не читают: поэтому
 * тест больше не активирует реестр под прогон — история строится по спеку
 * того прогона, чьи записи лежат в sampleHistory.
 */

const SPEC = SPIRAL_SCENARIO
const SAMPLE_COUNT = SPEC.samples.length
const OPS = SPEC.ops.length
const SPIRAL_SERIES = seriesOf(SPEC)
const WEIGHT_ROWS = SPIRAL_SERIES.weightRows
/** Всех плоских весов спирали: W1×6, b1×3, W2×9, b2×3, W3×3, b3. */
const WEIGHT_COUNT = WEIGHT_ROWS.length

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

/** Метаданные точек сэмплов двух эпох: value по индексу точки внутри эпохи. */
function twoEpochMeta(value: (i: number) => number): number[] {
  return [...Array.from({ length: SAMPLE_COUNT }, (_, i) => value(i)), ...Array.from({ length: SAMPLE_COUNT }, (_, i) => value(i))]
}

describe('История звена цепи: linkHistoryOf (01.2-02)', () => {
  it('весовой символ W1: 6 рядов — значения weights[индексы W1] по записям, включая стартовые', () => {
    runTwoEpochs()
    const { series } = linkHistoryOf(run.sampleHistory, 'z1', 'W1', SPIRAL_SERIES)
    expect(series).toHaveLength(6)
    expect(series.map((s) => s.label)).toEqual([...WEIGHT_ROWS.slice(0, 6)])
    const samples = sampleRecords()
    expect(samples).toHaveLength(SAMPLE_COUNT * 2)
    for (let j = 0; j < 6; j++) {
      const points = series[j]!.points
      // стартовая запись прогона + 2×SAMPLE_COUNT границ сэмплов
      expect(points).toHaveLength(1 + SAMPLE_COUNT * 2)
      expect(points[0]!.sampleIndex).toBe(-1)
      expect(points[0]!.value).toBe(START_FLAT[j])
      for (let k = 0; k < samples.length; k++) {
        expect(points[k + 1]!.value).toBe(samples[k]!.weights[j])
      }
    }
  })

  it('разделители эпох и прогонов: метаданные точек несут границы runId/epoch', () => {
    runTwoEpochs()
    const { series } = linkHistoryOf(run.sampleHistory, 'L', 'L', SPIRAL_SERIES)
    const points = series[0]!.points
    expect(points).toHaveLength(SAMPLE_COUNT * 2)
    // сэмплы двух эпох: эпоха 1 → эпоха 2, один прогон, индексы сэмплов
    // начинаются заново в каждой эпохе
    expect(points.map((p) => p.epoch)).toEqual([...Array.from({ length: SAMPLE_COUNT }, () => 1), ...Array.from({ length: SAMPLE_COUNT }, () => 2)])
    expect(points.every((p) => p.runId === 1), 'обе эпохи — один прогон').toBe(true)
    expect(points.map((p) => p.sampleIndex)).toEqual(twoEpochMeta((i) => i))
    // сброс — граница прогона: прогон 2 пишет свой runId и свою эпоху 1
    run.reset()
    run.runEpoch()
    const after = linkHistoryOf(run.sampleHistory, 'L', 'L', SPIRAL_SERIES).series[0]!.points
    expect(after.map((p) => p.runId)).toEqual([
      ...Array.from({ length: SAMPLE_COUNT * 2 }, () => 1),
      ...Array.from({ length: SAMPLE_COUNT }, () => 2),
    ])
    expect(after[SAMPLE_COUNT * 2]!.epoch).toBe(1)
    expect(after[SAMPLE_COUNT * 2]!.sampleIndex).toBe(0)
  })

  it('скалярные и узловые символы: L — лосс, ŷ — прогноз, x — входы; звено W — все 25 весов', () => {
    runTwoEpochs()
    const samples = sampleRecords()
    const loss: LinkSeries = linkHistoryOf(run.sampleHistory, 'L', 'L', SPIRAL_SERIES).series[0]!
    expect(loss.label).toBe('L')
    expect(loss.points.map((p) => p.value)).toEqual(samples.map((s) => s.loss))
    const yhat = linkHistoryOf(run.sampleHistory, 'yhat', 'ŷ', SPIRAL_SERIES).series[0]!
    expect(yhat.label).toBe('ŷ')
    expect(yhat.points.map((p) => p.value)).toEqual(samples.map((s) => s.yhat))
    const x = linkHistoryOf(run.sampleHistory, 'x', 'x', SPIRAL_SERIES)
    expect(x.series).toHaveLength(2)
    expect(x.series[0]!.points.map((p) => p.value)).toEqual(samples.map((s) => s.x[0]!))
    // символ активации tanh1 звена a1: 3 ряда — активации a1 (по слоям спека)
    const a1 = linkHistoryOf(run.sampleHistory, 'a1', 'tanh1', SPIRAL_SERIES)
    expect(a1.series).toHaveLength(3)
    expect(a1.series[0]!.points.map((p) => p.value)).toEqual(samples.map((s) => s.nodes.a1![0]!))
    // звено W (SGD): судьба обновления — все веса по сэмплам
    const w = linkHistoryOf(run.sampleHistory, 'W', 'η', SPIRAL_SERIES)
    expect(w.series).toHaveLength(WEIGHT_COUNT)
    expect(w.series.map((s) => s.label)).toEqual([...WEIGHT_ROWS])
  })

  it('WEIGHT_ROWS: 25 меток в порядке плоского среза (W1 → b1 → W2 → b2 → W3 → b3)', () => {
    expect(WEIGHT_ROWS).toHaveLength(25)
    expect(WEIGHT_ROWS[0]).toBe('W1[0,0]')
    expect(WEIGHT_ROWS[5]).toBe('W1[2,1]')
    expect(WEIGHT_ROWS[6]).toBe('b1[0]')
    expect(WEIGHT_ROWS[8]).toBe('b1[2]')
    expect(WEIGHT_ROWS[9]).toBe('W2[0,0]')
    expect(WEIGHT_ROWS[17]).toBe('W2[2,2]')
    expect(WEIGHT_ROWS[18]).toBe('b2[0]')
    expect(WEIGHT_ROWS[21]).toBe('W3[0,0]')
    expect(WEIGHT_ROWS[24]).toBe('b3[0]')
  })

  it('capLinkHistory: потолок ~40 точек — показаны последние, скрытое считается слева', () => {
    const mk = (n: number): LinkHistoryPoint[] =>
      Array.from({ length: n }, (_, i) => ({ runId: 1, epoch: 1, sampleIndex: i, value: i }))
    const short = capLinkHistory(mk(9))
    expect(short.shown).toHaveLength(9)
    expect(short.hidden).toBe(0)
    // 12 эпох × 4 + старт
    const long = capLinkHistory(mk(49))
    expect(long.shown).toHaveLength(40)
    expect(long.hidden).toBe(9)
    // последние точки, не первые
    expect(long.shown[0]!.sampleIndex).toBe(9)
    expect(long.shown.at(-1)!.sampleIndex).toBe(48)
  })
})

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
    for (let i = 0; i < 2 * OPS; i++) run.advance()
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
    for (let i = 0; i < 2 * OPS; i++) run.advance()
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

  it('точность/сводка вычислены верно; все числа истории конечны (спираль)', () => {
    runTwoEpochs()
    for (const s of run.completedEpochs) {
      expect(s.accuracy).toBeGreaterThanOrEqual(0)
      expect(s.accuracy).toBeLessThanOrEqual(1)
      expect(s.correct).toBeGreaterThanOrEqual(0)
      expect(s.correct).toBeLessThanOrEqual(SAMPLE_COUNT)
      expect(s.accuracy).toBeCloseTo(s.correct / SAMPLE_COUNT, 15)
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

describe('История звена цепи: границы эпох в весовом ряду', () => {
  it('весовой ряд: стартовая точка прогона (sampleIndex −1) + сэмплы эпох 1 и 2 с метаданными', () => {
    runTwoEpochs()
    const points = linkHistoryOf(run.sampleHistory, 'z1', 'W1', SPIRAL_SERIES).series[0]!.points
    expect(points).toHaveLength(1 + SAMPLE_COUNT * 2)
    expect(points[0]!.sampleIndex).toBe(-1)
    expect(points[0]!.epoch).toBe(1)
    expect(points[0]!.value).toBe(START_FLAT[0])
    expect(points.slice(1).map((p) => p.epoch)).toEqual([...Array.from({ length: SAMPLE_COUNT }, () => 1), ...Array.from({ length: SAMPLE_COUNT }, () => 2)])
    expect(points.slice(1).map((p) => p.sampleIndex)).toEqual(twoEpochMeta((i) => i))
    expect(points.every((p) => p.runId === 1)).toBe(true)
  })
})

/** Данные серий без функций-пиков (метки, срезы весов, символ по умолчанию). */
function dataOf(series: HistorySeries): unknown {
  return {
    node: Object.fromEntries(Object.entries(series.node).map(([sym, n]) => [sym, n.labels])),
    weight: series.weight,
    defaultSymbol: series.defaultSymbol,
    weightRows: series.weightRows,
  }
}

describe('Серии на инстансе прогона (04-08): история строится по спеку прогона, а не по реестру', () => {
  afterEach(() => {
    activateScenario(SPEC.id)
  })

  it('TrainingRun.series — производная спека прогона: ссылка стабильна, содержимое — seriesOf(спек); у другого урока — другие серии', () => {
    const series: HistorySeries = run.series
    expect(run.series, 'ленивое поле держит одну ссылку — селектор useRunSlice((r) => r.series) не зацикливается').toBe(series)
    // пики — функции (сравниваются по ссылке), поэтому равенство — по данным серий
    expect(dataOf(series)).toEqual(dataOf(seriesOf(SPEC)))
    expect(series.weightRows).toEqual([...WEIGHT_ROWS])
    const other = new TrainingRun(LESSON1_SCENARIO)
    expect(dataOf(other.series)).toEqual(dataOf(seriesOf(LESSON1_SCENARIO)))
    expect(other.series.weightRows, 'урок 1: два веса (W, b) против 25 у спирали').toHaveLength(2)
    expect(other.series).not.toBe(series)
  })

  it('при «чужом» активном уроке реестра история спирали строится по спеку спирали (50 сэмплов в эпохе)', () => {
    run.runEpoch()
    expect(run.completedEpochs).toHaveLength(1)
    activateScenario(LESSON1_SCENARIO.id)
    // эпоха завершена ⇔ группа насчитала сэмплы СПЕКА прогона (50), а не реестра (10)
    expect(sessionGeometryOf(run.sampleHistory, run.completedEpochs.length, SPEC).epochEndXs).toEqual([SAMPLE_COUNT])
    const { series } = linkHistoryOf(run.sampleHistory, 'W', undefined, run.series)
    expect(series, 'звено W спирали — все веса').toHaveLength(WEIGHT_COUNT)
    expect(series.map((s) => s.label)).toEqual([...WEIGHT_ROWS])
  })
})
