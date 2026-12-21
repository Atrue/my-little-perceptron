/**
 * Типы модуля run (D-28б): срезы состояния прогона, экраны и записи истории
 * сессии. Тип-файл — легальная агрегация по A6 (1 модуль + типы).
 *
 * История сессии (01.2-02): SampleRecord на границе сэмпла + StartRecord на
 * старте/сбросе прогона; живёт до reload (reset = перезапуск прогона, D-26).
 * Типы выбора звена удалены вместе с звеньевым слоем (D-64 п.1).
 */

export type Mode = 'default' | 'lecture'

/** Сводка завершённой эпохи — данные лосс-чарта (история обучения, UX-05;
 *  экран эпохи и точность удалены — ревью владельца 2026-12-15, блок 1). */
export interface EpochSummaryData {
  /** Идентификатор прогона: Reset делает runId+1 — сводки прошлого
   *  прогона живут в истории сессии (лосс-чарт), но НЕ подпадают под
   *  LOSS-метрику текущего прогона (ревью CodeRabbit PR #5). */
  runId: number
  epoch: number
  /** L первого сэмпла эпохи («до»). */
  lossBefore: number
  /** L последнего сэмпла эпохи («после»). */
  lossAfter: number
}

/**
 * Владелец клика drill (план 4.1-20, ответ владельца 3 от 2026-12-18):
 * drill элемента = его СОБСТВЕННЫЙ шаг цепочки презентации (исполнен —
 * замороженная запись; не исполнен — «н/д»-разбор из спека) или константа
 * сэмпла (x/y). Гейта доступности НЕТ — цель валидна всегда («кликабельно
 * всё — всегда», включая начальный экран до первого шага).
 */
export type DrillSource = { kind: 'step'; step: number } | { kind: 'constant' }

export interface Drill {
  kind: 'number'
  ref: string
  /** Владелец числа (drillTargetOf графа); нет — прежнее поведение
   *  (панельные символы, запись текущего шага). */
  source?: DrillSource
  /** input-статья формулы (ревью CodeRabbit PR #5): ref резолвится входом
   *  записи (prefer 'input' resolveRef), не выходом того же символа. */
  prefer?: 'input'
}

/**
 * Запись истории сессии на границе сэмпла (01.2-02): срез состояния
 * прогона — вход/метка/числа завершённого сэмпла + плоские веса ПОСЛЕ его
 * SGD-шага. Пишется в общем коде исполнения (инвариант «пошагово = FF»
 * распространяется на историю автоматически). Узловые ряды записи (nodes)
 * удалены вместе с историей звена (D-64 п.1); вердикт (correct) удалён
 * (ревью 2026-12-15).
 */
export interface SampleRecord {
  kind: 'sample'
  runId: number
  epoch: number
  sampleIndex: number
  x: readonly number[]
  y: number
  yhat: number
  loss: number
  weights: readonly number[]
}

/** Стартовая запись прогона: веса-константы на старте/сбросе, без чисел сэмпла. */
export interface StartRecord {
  kind: 'start'
  runId: number
  epoch: number
  weights: readonly number[]
}

/** Запись истории сессии: стартовые константы прогона или граница сэмпла. */
export type HistoryRecord = SampleRecord | StartRecord

/** Type-guard записи сэмпла (стартовые записи чисел сэмпла не несут). */
export function isSampleRecord(rec: HistoryRecord): rec is SampleRecord {
  return rec.kind === 'sample'
}
