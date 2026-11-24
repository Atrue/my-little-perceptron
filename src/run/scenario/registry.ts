/**
 * Реестр сценариев (перенос из scenario.ts телом, D-34): белый список id →
 * спек, активный сценарий сессии (фиксируется по URL до создания прогона,
 * D-31) и форма сети для подписей. scenarioById — внутренняя функция
 * реестра (внешних потребителей нет, аудит ревью 02-11).
 */

import { LESSON_SLUGS } from '../url'
import { LESSON1_SCENARIO } from './lesson1'
import { LESSON2_SCENARIO } from './lesson2'
import { NEURON_SCENARIO } from './neuron'
import { SPIRAL_SCENARIO } from './spiral'
import type { ScenarioModel } from './types'
import { XOR_SCENARIO } from './xor'

const SCENARIOS: Readonly<Record<string, ScenarioModel>> = {
  neuron: NEURON_SCENARIO,
  xor: XOR_SCENARIO,
  'lesson-1-line': LESSON1_SCENARIO,
  'lesson-2-plane': LESSON2_SCENARIO,
  'lesson-3-spiral': SPIRAL_SCENARIO,
}

/** Белый список id реестра (инвариант round-trip слаг ↔ спек, url.test.ts). */
export const SCENARIO_IDS: readonly string[] = Object.keys(SCENARIOS)

/** Каталог уроков для переключателя (D-57): только слаги LESSON_SLUGS в их
 *  порядке — интерим neuron/xor в меню не показываются (до 04-06). */
export const LESSON_CATALOG: readonly ScenarioModel[] = LESSON_SLUGS.map(
  (slug) => SCENARIOS[slug]!,
)

/** Спец по id из белого списка url (невалидное клампится к дефолту). */
function scenarioById(id: string): ScenarioModel {
  return SCENARIOS[id] ?? NEURON_SCENARIO
}

let currentScenario: ScenarioModel = NEURON_SCENARIO

/** Активный сценарий сессии (фиксируется один раз на старте по URL). */
export function activeScenario(): ScenarioModel {
  return currentScenario
}

/** Фиксация активного сценария (run.ts по parseHash до первого рендера). */
export function activateScenario(id: string): void {
  currentScenario = scenarioById(id)
}

/** Форма сети для подписей («2-3-1» / «2-1») — механическая производная net. */
export function netShapeOf(spec: ScenarioModel): string {
  return [spec.net[0]!.inputs, ...spec.net.map((l) => l.units)].join('-')
}
