import type { ScenarioModel } from '../../run/scenario'

/**
 * Колонки датасета урока (UI-SPEC фазы 4, режим «Таблица»: «колонки =
 * переменные урока, адаптивно из спека»): входы — `x` у урока с одним входом,
 * `x1`, `x2`… у многосвязных; цель — datasetMeta.target спека (урок 2 —
 * переменная плоскости `z`), по умолчанию `y`. Чистая функция спека — один
 * источник подписей входов/цели для таблицы «Примеров» и карточки
 * «Результат» (смена носителя = данные, D-30).
 */

export interface DatasetColumns {
  /** Подписи входов по индексам sample.x (ASCII-индексы рендерит SubscriptText). */
  readonly inputs: readonly string[]
  /** Подпись целевой переменной датасета. */
  readonly target: string
}

/** Колонки датасета спека: входы по размерности x, цель из datasetMeta. */
export function datasetColumns(spec: ScenarioModel): DatasetColumns {
  const inputs = spec.samples[0]?.x.length ?? spec.net[0]?.inputs ?? 1
  return {
    inputs: Array.from({ length: inputs }, (_, i) => (inputs === 1 ? 'x' : `x${String(i + 1)}`)),
    target: spec.datasetMeta?.target ?? 'y',
  }
}
