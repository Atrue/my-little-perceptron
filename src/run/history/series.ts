/**
 * Серии истории звена из spec.render.series (перенос из history.ts телом,
 * D-34): узловые пики записей + плоские срезы весов. Чистая функция ЯВНОГО
 * спека (04-08): серии — производная урока и живут на инстансе TrainingRun
 * (ленивое поле series — то же время жизни, что у прогона). Модульной
 * константы урока открытия больше нет: смена урока без перезагрузки (D-59)
 * обязана менять и серии.
 */

import type { ScenarioModel } from '../scenario'
import type { SegmentId, SampleRecord } from '../types'
import type { NodePick } from './types'

/** Серии истории звена одного урока (render.series спека прогона). */
export interface HistorySeries {
  readonly node: Readonly<Record<string, { readonly labels: readonly string[]; readonly pick: NodePick }>>
  readonly weight: Readonly<Record<string, { readonly labels: readonly string[]; readonly from: number; readonly to: number }>>
  /** Символ звена по умолчанию (выбор без символа). */
  readonly defaultSymbol: Readonly<Record<SegmentId, string>>
  /** Метки плоских весов в порядке среза — ряды звена W (SGD: все веса). */
  readonly weightRows: readonly string[]
}

/** Серии истории из spec.render.series — чистая функция явного спека. */
export function seriesOf(spec: ScenarioModel): HistorySeries {
  const node: Record<string, { labels: readonly string[]; pick: NodePick }> = Object.fromEntries(
    Object.entries(spec.render.series.node).map(([sym, n]) => [
      sym,
      {
        labels: n.labels,
        pick: (r: SampleRecord): readonly number[] => {
          if (n.pick.kind === 'scalar') return [r[n.pick.field] as number]
          if (n.pick.kind === 'record') return r[n.pick.field] as readonly number[]
          return r.nodes[n.pick.node] ?? []
        },
      },
    ]),
  )
  return {
    node,
    weight: Object.fromEntries(
      Object.entries(spec.render.series.weight).map(([sym, w]) => [sym, { labels: w.labels, from: w.from, to: w.to }]),
    ) as Record<string, { labels: readonly string[]; from: number; to: number }>,
    defaultSymbol: { ...spec.render.series.defaultSymbol } as Record<SegmentId, string>,
    weightRows: Object.values(spec.render.series.weight).flatMap((w) => w.labels),
  }
}
