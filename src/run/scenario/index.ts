/**
 * Баррел домена scenario/ — декларативные модели уроков (D-30, D-51..D-53)
 * и реестр. Импорт-спецификаторы './scenario' и '../run/scenario' у
 * потребителей не меняются (D-34). Библиотека — ровно три урока (DOCS-03,
 * D-54): урок = файл данных; новый урок добавляется файлом в эту папку
 * вместе со слагом (url.ts LESSON_SLUGS) и записью реестра.
 */
export { LESSON1_SCENARIO } from './lesson1'
export { LESSON2_SCENARIO } from './lesson2'
export { SPIRAL_SCENARIO, SPIRAL_START_WEIGHTS, spiralSamples } from './spiral'
export { activateScenario, activeScenario, netShapeOf, SCENARIO_IDS, LESSON_CATALOG } from './registry'
export type {
  FormulaSeg,
  FormulaToken,
  LayerSymbols,
  NodeBinding,
  RenderEdge,
  RenderNode,
  RenderNodeKind,
  RenderNodeRole,
  RenderSegment,
  RenderSeries,
  ScenarioModel,
  ScenarioOpMeta,
  ScenarioRender,
  SeriesNodePick,
} from './types'
