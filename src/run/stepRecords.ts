/**
 * Снимки операций в StepRecord (D-28б/D-30): buildStepRecord собирается из
 * метаданных ops спека (формула/нарратив/провенанс) и walked-опы курсора —
 * без сценарного switch. Входы/выходы/градиенты копируются из живых тензоров
 * в момент записи (заморозка чисел — поздний opt.step() не испортит историю,
 * R1 §2.2). Provenance-строки RU — константы модуля: на них завязаны
 * etalon-тест и UI. Backward-опа слоя — два walked-шага (UAT 2026-12-03 №8):
 * add-grad (биас + восходящий градиент) и matvec-grad (вес + вход).
 */

import { gradIo, tensorIo, type Phase, type SampleCursor, type StepRecord, type Tensor, type TensorIo, type WalkOp } from '../tensor'
import { activeScenario, type ScenarioModel, type ScenarioStepMeta } from './scenario'

const PROV_WEIGHT = 'вес модели (стартовые константы сценария)'
const PROV_INPUT = 'входные данные — граница графа'
const PROV_TARGET = 'метка — граница графа'
const PROV_LR = 'гиперпараметр SGD'

function stepProv(opIndex: number, spec: ScenarioModel): string {
  return `шаг ${String(opIndex + 1)} (${spec.ops[opIndex]!.op})`
}

const WALK_STEP_RE = /^шаг (\d+) \((.+)\)$/

/** Презентационная нумерация provenance (ревью CodeRabbit PR #5): строка
 *  buildStepRecord несёт walked-опу («шаг 6 (matvec-grad)» у урока 1), но
 *  презентационная цепочка перенумерована (hidden-лосс исполняется молча
 *  в клике «∂», приходы — hop-шаги): walk-оп адресуется первому шагу
 *  презентации, который её исполняет. Нераспознанное (PROV_INPUT/TARGET/LR
 *  и пр.) — строка как есть; walk-оп без шага презентации — как есть. */
function presentationProvenance(spec: ScenarioModel, provenance: string): string {
  const m = WALK_STEP_RE.exec(provenance)
  if (m === null) return provenance
  const walkOp = Number(m[1]) - 1
  if (walkOp < 0 || walkOp >= spec.ops.length) return provenance
  const idx = spec.render.steps.findIndex((s) => s.ops.includes(walkOp))
  return idx < 0 ? provenance : `шаг ${String(idx + 1)} (${m[2]!})`
}

/** Копия записи с provenance-строками входов в презентационной нумерации;
 *  числа и остальные поля — как есть (presentation-only, NFR-02: канон
 *  buildStepRecord не тронут). */
function withPresentationProvenance(record: StepRecord, spec: ScenarioModel): StepRecord {
  const inputs = record.inputs.map((io) =>
    io.provenance === undefined ? io : { ...io, provenance: presentationProvenance(spec, io.provenance) },
  )
  return { ...record, inputs }
}

/** Позиция walked-опы в маршруте сэмпла — lookup вместо формул 3K+…: форма
 *  walk зависит от активаций (identity-слой не порождает activate-шагов,
 *  D-64 п.4). Нет такого шага — ошибка: спек и walk разъехались. */
function stepIndexOf(walk: SampleCursor['walk'], kind: WalkOp['kind'], layer?: number): number {
  const idx = walk.findIndex((s) => {
    if (s.kind !== kind) return false
    if (layer === undefined || !('layer' in s)) return true
    return s.layer === layer
  })
  if (idx < 0) {
    throw new Error(`stepIndexOf: в walk нет шага ${kind}${layer === undefined ? '' : ` слоя ${String(layer)}`}`)
  }
  return idx
}

/** Шаг — источник h[k]: identity-слой проходной (h = zPost сразу после add,
 *  D-64 п.4), остальные — activate-шаг слоя. */
function activationStepOf(cursor: SampleCursor, k: number): number {
  return cursor.model.layers[k]!.activation === 'identity'
    ? stepIndexOf(cursor.walk, 'add', k)
    : stepIndexOf(cursor.walk, 'activate', k)
}

/** Шаг — источник ∂L/∂z слоя k: activate-grad слоя; у identity-проходного
 *  градиент пришёл от loss-grad (выходной слой) или matvec-grad следующего. */
function dzStepOf(cursor: SampleCursor, k: number, K: number): number {
  if (cursor.model.layers[k]!.activation !== 'identity') return stepIndexOf(cursor.walk, 'activate-grad', k)
  return k === K - 1 ? stepIndexOf(cursor.walk, 'loss-grad') : stepIndexOf(cursor.walk, 'matvec-grad', k + 1)
}

function scalarIo(sym: string, values: readonly number[], provenance?: string): TensorIo {
  const io: TensorIo = { sym, shape: [values.length], values: [...values] }
  if (provenance !== undefined) io.provenance = provenance
  return io
}

/** Снимок градиента вектора [n] как number[] (t.grad уже вычислен). */
function gradVec(t: Tensor): number[] {
  if (t.grad === null) throw new Error(`gradVec: у тензора [${t.shape.join(',')}] нет градиента`)
  return Array.from(t.grad)
}

/** ASCII-ключ changed-маркера: «ŷ» → «yhat» (соответствие normalizeSym UI). */
function ascii(sym: string): string {
  return sym.replace('ŷ', 'yhat')
}

/** «∂L/∂ŷ» → «dyhat» — changed-маркер градиентного символа. */
function dAscii(sym: string): string {
  return `d${ascii(sym)}`
}

/** Плоские веса модели в порядке снапшота (layer-major): W1, b1, W2, b2… */
export function flatWeights(m: { weights: readonly Tensor[]; biases: readonly Tensor[] }): number[] {
  const out: number[] = []
  for (let k = 0; k < m.weights.length; k++) {
    out.push(...Array.from(m.weights[k]!.data), ...Array.from(m.biases[k]!.data))
  }
  return out
}

/**
 * Снимок выполненной операции opIndex в StepRecord: входы/выходы/градиенты
 * копируются из живых тензоров курсора в момент записи. Символы —
 * рендер-метки слоёв спека (render.layerSymbols); индексы шагов provenance
 * выведены из топологии walked-оп (buildWalk).
 */
export function buildStepRecord(cursor: SampleCursor, opIndex: number, spec: ScenarioModel = activeScenario()): StepRecord {
  const meta = spec.ops[opIndex]!
  const w = cursor.walk[opIndex]!
  const t = cursor.tensors
  const m = cursor.model
  const K = m.layers.length
  const L = spec.render.layerSymbols
  const base = {
    index: opIndex,
    op: meta.op,
    layer: meta.layer,
    phase: meta.phase,
    formula: meta.formula,
    narrative: { ru: meta.narrative },
  }
  // provenance-индексы — lookup по cursor.walk (форма walk зависит от
  // активаций, D-64 п.4): matvec/add/activate шаги, loss-grad и пары
  // add-grad/matvec-grad от выхода ко входу (UAT 2026-12-03 №8)
  switch (w.kind) {
    case 'matvec': {
      const k = w.layer
      const input =
        k === 0 ? tensorIo('x', cursor.x, PROV_INPUT) : tensorIo(L[k - 1]!.h, t.h[k - 1]!, stepProv(activationStepOf(cursor, k - 1), spec))
      return {
        ...base,
        inputs: [tensorIo(L[k]!.w, m.weights[k]!, PROV_WEIGHT), input],
        outputs: tensorIo(L[k]!.z, t.zPre[k]!),
        grads: null,
        changed: [ascii(L[k]!.z)],
      }
    }
    case 'add': {
      const k = w.layer
      return {
        ...base,
        inputs: [
          tensorIo(L[k]!.z, t.zPre[k]!, stepProv(stepIndexOf(cursor.walk, 'matvec', k), spec)),
          tensorIo(L[k]!.b, m.biases[k]!, PROV_WEIGHT),
        ],
        outputs: tensorIo(L[k]!.z, t.zPost[k]!),
        grads: null,
        changed: [ascii(L[k]!.z)],
      }
    }
    case 'activate': {
      const k = w.layer
      return {
        ...base,
        inputs: [tensorIo(L[k]!.z, t.zPost[k]!, stepProv(stepIndexOf(cursor.walk, 'add', k), spec))],
        outputs: tensorIo(L[k]!.h, t.h[k]!),
        grads: null,
        changed: [ascii(L[k]!.h)],
      }
    }
    case 'loss':
      return {
        ...base,
        inputs: [tensorIo(L[K - 1]!.h, t.h[K - 1]!, stepProv(activationStepOf(cursor, K - 1), spec)), tensorIo('y', cursor.y, PROV_TARGET)],
        outputs: tensorIo('L', t.L!),
        grads: null,
        changed: ['L'],
      }
    case 'loss-grad': {
      const dOut = gradVec(t.h[K - 1]!)
      const sym = `∂L/∂${L[K - 1]!.h}`
      return {
        ...base,
        inputs: [tensorIo(L[K - 1]!.h, t.h[K - 1]!, stepProv(activationStepOf(cursor, K - 1), spec)), tensorIo('y', cursor.y, PROV_TARGET)],
        outputs: scalarIo(sym, dOut),
        grads: { [sym]: dOut },
        changed: [dAscii(L[K - 1]!.h)],
      }
    }
    case 'activate-grad': {
      const k = w.layer
      const dz = gradVec(t.zPost[k]!)
      const sym = `∂L/∂${L[k]!.z}`
      const upFrom =
        k === K - 1
          ? stepIndexOf(cursor.walk, 'loss-grad')
          : stepIndexOf(cursor.walk, 'matvec-grad', k + 1)
      return {
        ...base,
        inputs: [scalarIo(`∂L/∂${L[k]!.h}`, gradVec(t.h[k]!), stepProv(upFrom, spec))],
        outputs: scalarIo(sym, dz),
        grads: { [sym]: dz },
        changed: [dAscii(L[k]!.z)],
      }
    }
    case 'add-grad': {
      // биас-часть расщеплённой backward-опы слоя (UAT 2026-12-03 №8):
      // восходящий градиент ∂L/∂z — вход, ∂L/∂b — выход
      const k = w.layer
      const db = gradVec(m.biases[k]!)
      return {
        ...base,
        inputs: [scalarIo(`∂L/∂${L[k]!.z}`, gradVec(t.zPost[k]!), stepProv(dzStepOf(cursor, k, K), spec))],
        outputs: scalarIo(`∂L/∂${L[k]!.b}`, db),
        grads: { [`∂L/∂${L[k]!.b}`]: db },
        changed: [dAscii(L[k]!.b)],
      }
    }
    case 'matvec-grad': {
      // вес/вход-часть расщеплённой backward-опы слоя (UAT 2026-12-03 №8):
      // как прежний общий case минус биас (∂L/∂b — выход add-grad)
      const k = w.layer
      const layer = m.layers[k]!
      const dW = gradIo(`∂L/∂${L[k]!.w}`, m.weights[k]!)
      const inputSym = k === 0 ? 'x' : L[k - 1]!.h
      const input =
        k === 0 ? tensorIo('x', cursor.x, PROV_INPUT) : tensorIo(L[k - 1]!.h, t.h[k - 1]!, stepProv(activationStepOf(cursor, k - 1), spec))
      return {
        ...base,
        inputs: [scalarIo(`∂L/∂${L[k]!.z}`, gradVec(t.zPost[k]!), stepProv(dzStepOf(cursor, k, K), spec)), input],
        outputs: { sym: `∂L/∂${L[k]!.w}`, shape: [layer.units, layer.inputs], values: dW },
        grads: {
          [`∂L/∂${L[k]!.w}`]: dW,
          [`∂L/∂${inputSym}`]: gradVec(k === 0 ? cursor.x : t.h[k - 1]!),
        },
        changed: [dAscii(L[k]!.w), dAscii(inputSym)],
      }
    }
    case 'sgd': {
      const wOut = m.weights[K - 1]!
      const before = cursor.sgdBefore ?? wOut.data[0]!
      const ref = `${L[K - 1]!.w}[0,0]`
      return {
        ...base,
        inputs: [
          scalarIo(ref, [before], PROV_WEIGHT),
          scalarIo(`∂L/∂${ref}`, [wOut.grad![0]!], stepProv(stepIndexOf(cursor.walk, 'matvec-grad', K - 1), spec)),
          scalarIo('η', [cursor.lr], PROV_LR),
        ],
        outputs: scalarIo(ref, [before, wOut.data[0]!]),
        grads: null,
        changed: ['W'],
      }
    }
  }
}

/** Текущая фаза для бейджа (до первого шага — фаза предстоящей операции). */
export function currentPhase(record: StepRecord | null): Phase {
  return record?.phase ?? activeScenario().render.steps[0]!.phase
}

/** Ключевое число операции для ленты шагов (D-25): первый элемент выхода
 *  (sgd — последний: значение после update-опы). */
export function firstOpValue(record: StepRecord): number {
  const flat = Array.isArray(record.outputs.values[0])
    ? (record.outputs.values as number[][]).flat()
    : (record.outputs.values as number[])
  return record.op === 'sgd' ? flat[flat.length - 1]! : flat[0]!
}

/**
 * Запись шага ПРЕЗЕНТАЦИИ (ревью владельца 2026-12-15, блок 1): числа — из
 * buildStepRecord опы-источника шага (последняя исполненная op-шага; hop —
 * его source-опа — числа тензоров между шагами сэмпла не меняются), а
 * index/phase/formula/narrative — из ScenarioStepMeta (index = презентационный
 * индекс: им адресуются группы подсветки графа и гейты биндингов). Эталонный
 * путь buildStepRecord(cursor, opIndex) не тронут — NFR-02 стабилен.
 */
export function buildStepPresentation(
  cursor: SampleCursor,
  step: ScenarioStepMeta,
  stepIndex: number,
  sourceOp: number,
  spec: ScenarioModel = activeScenario(),
): StepRecord {
  const record = buildStepRecord(cursor, sourceOp, spec)
  return withPresentationProvenance(
    {
      ...record,
      index: stepIndex,
      phase: step.phase,
      formula: step.formula,
      formulas: step.formulas,
      narrative: { ru: step.narrative },
    },
    spec,
  )
}

/**
 * Презентационная оболочка НАД готовой записью: index/phase/formula/
 * formulas/narrative — из ScenarioStepMeta, числа — из записи как есть.
 * БЕЗ переписывания provenance (чистая «копия-в-слот» для hop-шагов:
 * источник — уже презентационная запись, повторная конвертация приняла бы
 * презентационные номера за walked-опы — ревью CodeRabbit PR #5, второй
 * заход). resultSym шага переименовывает outputs.sym копией записи
 * (presentation-only, прецедент formulas 4.1-15).
 */
export function presentationShell(record: StepRecord, step: ScenarioStepMeta, stepIndex: number): StepRecord {
  const presented: StepRecord = {
    ...record,
    index: stepIndex,
    phase: step.phase,
    formula: step.formula,
    formulas: step.formulas,
    narrative: { ru: step.narrative },
  }
  if (step.resultSym !== undefined) {
    presented.outputs = { ...presented.outputs, sym: step.resultSym }
  }
  return presented
}

/**
 * Обёртка НАД КАНОНИЧЕСКОЙ записью (план 4.1-20, «drill = собственный шаг»):
 * оболочка + provenance-строки входов в презентационной нумерации (ревью
 * CodeRabbit PR #5). ВЫЗЫВАЕТСЯ ТОЛЬКО для канонических buildStepRecord
 * (рекордер курсора); копии презентационных записей (hop) — через
 * presentationShell БЕЗ переписывания: двойная конвертация «шаг 6» → walk 5
 * → «шаг 9» давала чужой источник (same review).
 */
export function buildStepPresentationFromRecord(
  record: StepRecord,
  step: ScenarioStepMeta,
  stepIndex: number,
  spec: ScenarioModel = activeScenario(),
): StepRecord {
  return withPresentationProvenance(presentationShell(record, step, stepIndex), spec)
}
