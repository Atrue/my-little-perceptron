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
| `trainingRun.ts` | `TrainingRun` | класс прогона (эпохи/FF/reset/история, Set-listeners); `series` — ленивое поле: серии истории звена как производная спека прогона (время жизни = прогон) |
| `stepRecords.ts` | `buildStepRecord`, `currentPhase`, `firstOpValue`, `flatWeights` | снимки операций в StepRecord (связная группа) |
| `types.ts` | `Mode`, `LinkSelection`, `RunScreen`, `EpochSummaryData`, `Drill`, `SampleRecord`, `StartRecord`, `HistoryRecord`, `isSampleRecord`, `SegmentId` | типы и guard'ы истории сессии; SegmentId живёт в run-слое (D-34) |
| `url.ts` | путь-парсер | `LESSON_SLUGS`/`DEFAULT_LESSON`/`parsePath`/`toPath`/`canonicalRedirect`/`isLegacyHash`: путь `/lesson-N-slug` несёт только урок, невалидное клампится (D-55); дефолт — урок 1 (корень → `/lesson-1-line`); `canonicalRedirect(pathname, search, hash)` — решение канонизации адреса ДО первого рендера (04-08): корень, невалидное, любой query или хэш → канонический путь урока, в замену попадает только путь белого списка |
| `etalon-constants.ts` | эталонные константы | plain-TS, 0 импортов (NFR-02): `ETALON_LESSON1_SAMPLE_1` — эталон-мостик урока 1 |
| `verdict.ts` | `isCorrect` | вердикт примера per-loss (mse — порог близости \|ŷ−y\| ≤ 0.5, bce — порог 0.5): один предикат на историю, сводку эпохи и карточку «Результат» |
| `scenario/` | `LESSON1_SCENARIO`, `LESSON2_SCENARIO`, `SPIRAL_SCENARIO`, `SPIRAL_START_WEIGHTS`, `spiralSamples`, `activeScenario`, `activateScenario`, `netShapeOf`, `SCENARIO_IDS`, `LESSON_CATALOG`, типы | декларативные модели уроков — библиотека ровно трёх (DOCS-03, D-54): types / bindings (фабрики узлов-рёбер) / lesson1 / lesson2 / spiral / registry (реестр) + баррел; урок = файл данных (слаг `url.ts` + запись реестра приходят вместе) |
| `history/` | `seriesOf`, `sessionGeometryOf`, `buildLossChartData`, `linkHistoryOf`, `capLinkHistory`, типы | история обучения (UX-05/UX-06): series (серии спека) / session (геометрия сессии) / lossChart (график лосса) / linkHistory (история звена) + баррел; LINK_HISTORY_CAP — внутренняя. Построители получают спек/серии прогона явным аргументом — модульных констант урока нет (смена урока без перезагрузки, D-59) |

Собственные поля `window.*` для состояния не используются (D-33) — стейт
живёт в синглтоне `run`.

## Урок и его производные (D-59, 04-08)

- **Урок читается из прогона**, а не из реестра: UI берёт спек через
  `useRunSlice((r) => r.scenario)`; реестр (`activateScenario`) трогает
  только `run.ts` (старт и `swapLesson`).
- **Производные урока живут время жизни урока.** В run-слое — на инстансе
  `TrainingRun` (`series`); в UI — в контексте таблиц урока
  (`src/ui/scenario`: `ScenarioProvider` с ключом урока). Смена урока =
  новый прогон = новые производные; модульных констант урока нет.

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
