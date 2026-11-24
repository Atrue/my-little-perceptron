/**
 * Звенья цепи «формулы-хребта» (перенос из chainLinks.ts телом, D-34):
 * цепь звеньев (спираль: x → z1 → a1 → z2 → a2 → z3 → ŷ → L → W; линейные
 * уроки: x → z → ŷ → L → W) — чистый view-слой над прогоном (без React,
 * fast-refresh-safe; движок не меняется). Заголовки — символ формулы первым
 * (Gap 6). Пользовательские строки (RU) изолированы в данных спека (D-10,
 * RU-first). Идентификаторы звеньев — строки спека (набор звеньев — данные
 * сценария). Спек — обязательный аргумент (04-08): звенья — производная
 * урока с временем жизни урока (контекст таблиц ScenarioProvider), модульной
 * константы урока открытия больше нет.
 */

import type { ScenarioModel } from '../../run/scenario'
import type { SegmentId } from '../../run/types'

export interface ChainSegment {
  id: SegmentId
  /** Заголовок звена (RU, символ формулы первым) — шапка панели звена. */
  title: string
  /** Формула звена — данные спека (z1: склейка формул opMeta matvec+add). */
  formula: string
  /** Символы формулы-строки, выбирающие это звено. */
  symbols: readonly string[]
}

/** Звенья и символы цепочки одного урока (данные spec.render.segments). */
export interface ScenarioChain {
  /** Звенья в порядке цепи. */
  readonly segments: readonly ChainSegment[]
  /** Каждый символ формулы сети — ровно в одно звено. */
  readonly symbolToSegment: Readonly<Record<string, SegmentId>>
  /** Символы живых чисел панели звена (значения — живые тензоры прогона). */
  readonly numberSyms: Readonly<Record<SegmentId, readonly string[]>>
  /** Точечные подмножества узлов графа по символу (подсветка символа). */
  readonly symbolNodes: Readonly<Record<string, readonly string[]>>
}

/** Звенья/символы/подмножества из спека — чистая функция явного спека. */
export function chainOf(spec: ScenarioModel): ScenarioChain {
  const segments: readonly ChainSegment[] = spec.render.segments.map((seg) => ({
    id: seg.id,
    title: seg.title,
    formula: seg.formula,
    symbols: seg.symbols,
  }))
  return {
    segments,
    symbolToSegment: Object.fromEntries(segments.flatMap((s) => s.symbols.map((sym) => [sym, s.id]))) as Readonly<
      Record<string, SegmentId>
    >,
    numberSyms: Object.fromEntries(spec.render.segments.map((seg) => [seg.id, seg.numberSyms])) as Readonly<
      Record<SegmentId, readonly string[]>
    >,
    symbolNodes: Object.assign({}, ...spec.render.segments.map((seg) => seg.symbolNodes)) as Readonly<
      Record<string, readonly string[]>
    >,
  }
}
