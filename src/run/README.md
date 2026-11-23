# src/run — политика прогона

Прогон walkthrough на живом движке (`src/tensor`): студент исполняет операции
по одной, движок считает числа, UI их рендерит.

## Политика прогона

- **Forward-only (R3):** «шаг назад» не существует; reload = честный сброс;
  URL несёт только урок — путь `/lesson-N-slug` (D-55; легаси `#scenario=`
  клампится к дефолту без 404).
- **Эпохи бесконечны:** после последней операции эпохи открывается экран
  завершения эпохи; продолжение — следующая эпоха (счётчик +1).
- **Fast-forward:** `runEpoch()` исполняет остаток эпохи пакетно тем же кодом
  исполнения (`cursor.advance()`), что и пошаговый режим, — инвариант
  «пошагово = fast-forward» (бит-идентичность) держится тестами.
- **reset = перезапуск прогона (D-26):** позиция/модель/текущая эпоха — с
  чистого листа, но история сессии (`sampleHistory`, `completedEpochs`) живёт
  до reload; прогоны разделяются `runId`.

## Структура (D-28б/D-34: домен = папка, сущность = файл)

Политика прогона разложена по границам ответственности; `stepRecords` —
связная группа одного субъекта (снимки операций в StepRecord), по инструкции
гранулометрии не дробится. Публичная поверхность модуля:

| Модуль | Экспорт | Назначение |
|---|---|---|
| `run.ts` | `run`, `getRun`, `swapLesson`, `subscribeRun` | модульный держатель прогона (реактивный корень R4): стабильный фасад делегирует текущему TrainingRun; смена урока = честный сброс (D-59) |
| `useRunSlice.ts` | `useRunSlice` | селекторный хук поверх `useSyncExternalStore` |
| `trainingRun.ts` | `TrainingRun` | класс прогона (эпохи/FF/reset/история, Set-listeners) |
| `stepRecords.ts` | `buildStepRecord`, `currentPhase`, `firstOpValue`, `flatWeights` | снимки операций в StepRecord (связная группа) |
| `types.ts` | `Mode`, `LinkSelection`, `RunScreen`, `EpochSummaryData`, `Drill`, `SampleRecord`, `StartRecord`, `HistoryRecord`, `isSampleRecord`, `SegmentId` | типы и guard'ы истории сессии; SegmentId живёт в run-слое (D-34) |
| `url.ts` | путь-парсер | `LESSON_SLUGS`/`parsePath`/`toPath`/`isLegacyHash`: путь `/lesson-N-slug` несёт только урок, невалидное клампится (D-55) |
| `etalon-constants.ts` | эталонные константы | plain-TS, 0 импортов (NFR-02) |
| `scenario/` | `NEURON_SCENARIO`, `XOR_SCENARIO`, `LESSON1_SCENARIO`, `XOR_START_WEIGHTS`, `activeScenario`, `activateScenario`, `netShapeOf`, `SCENARIO_IDS`, типы | декларативные модели сценариев: types / bindings (фабрики узлов-рёбер) / xor / neuron / lesson1 / registry (реестр) + баррел; сценарий = файл данных (интерим neuron/xor до 04-06 — D-54) |
| `history/` | `seriesOf`, `sessionGeometryOf`, `buildLossChartData`, `linkHistoryOf`, `capLinkHistory`, `WEIGHT_ROWS`, типы | история обучения (UX-05/UX-06): series (серии спека) / session (геометрия сессии) / lossChart (график лосса) / linkHistory (история звена) + баррел; LINK_HISTORY_CAP — внутренняя |

Собственные поля `window.*` для состояния не используются (D-33) — стейт
живёт в синглтоне `run`.

## DevTools

Состояние прогона можно инспектировать из консоли dev-режима Vite динамическим
импортом модуля (REPL-строка, не runtime-код):

```js
const { getRun } = await import('/src/run/run.ts')
getRun().stepInSample // 1..8 урока 1
getRun().model.weights[0].data // Float64Array живых весов
```

В продакшен-сборке путь модуля иной — используйте breakpoint на `subscribe`
или React DevTools.
