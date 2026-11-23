/**
 * Селекторный хук прогона (R4 + D-59): срезы — примитивы/стабильные ссылки,
 * сравнение Object.is; useSyncExternalStore подписан на общий listener-набор
 * ДЕРЖАТЕЛЯ (переживает смену урока), снапшот-функция читает текущий инстанс
 * через getRun() — селективные перерисовки без реактивных библиотек.
 */

import { useSyncExternalStore } from 'react'
import { getRun, subscribeRun } from './run'
import type { TrainingRun } from './trainingRun'

export function useRunSlice<T>(sel: (r: TrainingRun) => T): T {
  return useSyncExternalStore(subscribeRun, () => sel(getRun()))
}
