import { createContext, useContext, useMemo, type ReactNode } from 'react'
import type { ScenarioModel } from '../../run/scenario'
import { buildScenarioTables, type ScenarioTables } from './tables'

/**
 * Контекст таблиц урока (04-08; решение владельца 2026-11-24) — единственное
 * место, где живут производные урока в UI. Провайдер держит таблицы как memo
 * по спеку и монтируется С КЛЮЧОМ УРОКА (App: key = spec.id, спек — из
 * прогона): смена урока или уход со страницы размонтирует провайдер —
 * стандартный реактовский дестрой старых таблиц и локального состояния
 * поддерева урока (зум и коллапс графа, hover, режимы панелей — семантика
 * reload, D-59). Возврат на урок монтирует новое поддерево, а не воскрешает
 * старое — прогон с нуля.
 *
 * Это не второй источник состояния и не store: значение иммутабельно на
 * время жизни урока и полностью выводится из спека прогона; единственный
 * корень реактивности — прогон (R4: useRunSlice). Идентичность таблиц
 * стабильна внутри урока, поэтому селекторы не зацикливаются.
 */

const ScenarioContext = createContext<ScenarioTables | null>(null)

export function ScenarioProvider({ spec, children }: { spec: ScenarioModel; children: ReactNode }) {
  const tables = useMemo(() => buildScenarioTables(spec), [spec])
  return <ScenarioContext.Provider value={tables}>{children}</ScenarioContext.Provider>
}

/** Таблицы текущего урока — только внутри ScenarioProvider. */
export function useScenario(): ScenarioTables {
  const tables = useContext(ScenarioContext)
  if (tables === null) throw new Error('useScenario: компонент смонтирован вне ScenarioProvider')
  return tables
}
