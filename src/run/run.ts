/**
 * Модульный держатель прогона (R4 + D-59): стабильный фасад run делегирует
 * текущему TrainingRun, swapLesson(slug) меняет урок ЧЕСТНЫМ СБРОСОМ —
 * activateScenario → новый TrainingRun → оповещение общего listener-набора
 * (reset() не используется: он сохраняет историю сессии, D-26 — история и
 * звенья старого урока умирают при смене, семантика = reload).
 *
 * Урок фиксируется по URL ДО создания прогона (D-31/D-55: путь /lesson-N-slug
 * выбирает урок, корень и невалидное клампятся к дефолту — уроку 1):
 * parsePath клампит невалидное к дефолту (T-04-01), url.ts остаётся чистым
 * модулем — DOM читается только здесь. UI не строит таблиц на init (04-08):
 * производные урока (граф/цепочка/рамки/серии) собираются из спека ПРОГОНА
 * и живут время жизни урока — swapLesson меняет урок, и они следуют за ним.
 */

import { activateScenario, activeScenario } from './scenario'
import { TrainingRun } from './trainingRun'
import { parsePath } from './url'
import type { SegmentId } from './types'

type Listener = () => void

const pathname = typeof window === 'undefined' ? '/' : window.location.pathname
activateScenario(parsePath(pathname).lesson)

let current = new TrainingRun(activeScenario())

/** Общий listener-набор держателя: подписки переживают смену урока (D-59);
 *  события текущего TrainingRun переизлучаются сюда (re-emit). */
const listeners = new Set<Listener>()

function wire(instance: TrainingRun): void {
  instance.subscribe(() => {
    for (const listener of listeners) listener()
  })
}

wire(current)

/** Текущий прогон (снапшот-функция useRunSlice читает его на каждый ререндер). */
export function getRun(): TrainingRun {
  return current
}

/** Подписка держателя: живёт дольше урока (смена = новый TrainingRun). */
export function subscribeRun(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Смена урока = честный сброс (D-59): activateScenario → новый TrainingRun
 *  → оповещение общего набора; состояние прогона между уроками не
 *  переносится, возврат на урок — прогон с нуля. */
export function swapLesson(slug: string): void {
  activateScenario(slug)
  current = new TrainingRun(activeScenario())
  wire(current)
  for (const listener of listeners) listener()
}

/** Стабильный фасад прогона: геттеры/методы делегируют текущему
 *  TrainingRun — импорты потребителей не меняются при смене урока. */
export const run = {
  get scenario() {
    return current.scenario
  },
  get model() {
    return current.model
  },
  get activeCursor() {
    return current.activeCursor
  },
  get sampleOpValues() {
    return current.sampleOpValues
  },
  subscribe: (listener: Listener): (() => void) => subscribeRun(listener),
  advance: (): void => current.advance(),
  runEpoch: (): void => current.runEpoch(),
  nextSampleStart: (): void => current.nextSampleStart(),
  nextEpochStart: (): void => current.nextEpochStart(),
  reset: (): void => current.reset(),
  toggleMode: (): void => current.toggleMode(),
  openDrill: (ref: string): void => current.openDrill(ref),
  closeDrill: (): void => current.closeDrill(),
  selectLink: (segment: SegmentId, symbol: string): void => current.selectLink(segment, symbol),
  clearLink: (): void => current.clearLink(),
}
