/**
 * Баррел домена history/ — история обучения (UX-05): чистые построители
 * поверх per-sample истории сессии. Импорт-спецификаторы './history' и
 * '../run/history' у потребителей не меняются (D-34). Модульных констант
 * урока нет (04-08): построители получают спек прогона явным аргументом.
 * Серии истории звена удалены вместе с звеньевым слоем (D-64 п.1):
 * лосс-чарт строится из epochLossPoints/completedEpochs/sessionGeometry.
 */
export { buildLossChartData, type LossChartData, type LossPoint } from './lossChart'
export { sessionGeometryOf, type SessionGeometry } from './session'
