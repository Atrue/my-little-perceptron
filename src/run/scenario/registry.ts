/**
 * Реестр уроков (перенос из scenario.ts телом, D-34): белый список id →
 * спек, активный урок сессии (фиксируется по URL до создания прогона,
 * D-31/D-55) и форма сети для подписей. Библиотека — ровно три урока
 * (DOCS-03/D-54): реестр, слаги url.ts и id-union типов синхронны
 * (инвариант round-trip url.test.ts). scenarioById — внутренняя функция
 * реестра (внешних потребителей нет, аудит ревью 02-11).
 */

import { LESSON_SLUGS } from '../url'
import { LESSON1_SCENARIO } from './lesson1'
import { LESSON2_SCENARIO } from './lesson2'
import { SPIRAL_SCENARIO } from './spiral'
import type { ScenarioModel } from './types'

const SCENARIOS: Readonly<Record<string, ScenarioModel>> = {
  'lesson-1-line': LESSON1_SCENARIO,
  'lesson-2-plane': LESSON2_SCENARIO,
  'lesson-3-spiral': SPIRAL_SCENARIO,
}

/** Белый список id реестра (инвариант round-trip слаг ↔ спек, url.test.ts). */
export const SCENARIO_IDS: readonly string[] = Object.keys(SCENARIOS)

/** Каталог уроков для переключателя (D-57): слаги LESSON_SLUGS в их порядке. */
export const LESSON_CATALOG: readonly ScenarioModel[] = LESSON_SLUGS.map(
  (slug) => SCENARIOS[slug]!,
)

/** Спец по id из белого списка url (невалидное клампится к дефолту — уроку 1,
 *  та же точка дефолта, что DEFAULT_LESSON в url.ts). */
function scenarioById(id: string): ScenarioModel {
  return SCENARIOS[id] ?? LESSON1_SCENARIO
}

let currentScenario: ScenarioModel = LESSON1_SCENARIO

/** Активный урок сессии (фиксируется один раз на старте по URL). */
export function activeScenario(): ScenarioModel {
  return currentScenario
}

/** Фиксация активного урока (run.ts по parsePath до первого рендера). */
export function activateScenario(id: string): void {
  currentScenario = scenarioById(id)
}

/** Форма сети для подписей («2-3-3-1» / «2-1») — механическая производная net. */
export function netShapeOf(spec: ScenarioModel): string {
  return [spec.net[0]!.inputs, ...spec.net.map((l) => l.units)].join('-')
}
