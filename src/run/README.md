# src/run — политика прогона

Прогон walkthrough на живом движке (`src/tensor`): студент исполняет операции
по одной, движок считает числа, UI их рендерит.

## Политика прогона

- **Forward-only (R3):** «шаг назад» не существует; reload = честный сброс;
  URL несёт только урок — путь `/lesson-N-slug` (D-55; легаси `#scenario=`
  клампится к дефолту без 404).
- **Шаг = вызов в описании модели — модель-цепочка `spec.render.steps`
  (D-66, re-ревью 2026-12-15, план 4.1-13):** один вызов `advance()` исполняет
  ровно один шаг цепочки (8 кликов/сэмпл у линейных уроков, 21 у спирали);
  hop-шаги (copy('ŷ'), приход ∂ŷ) движок не вызывают — их числа строятся из
  записи опы-источника (`buildStepPresentation`); лосс исполняется молча в
  клике «∂» (его число — в графике «Лосс»; walk движка — 7/7/21 операций,
  backward-опа слоя = пара add-grad → matvec-grad, 4.1-11).
- **Границы прогона бесшовны (D-66 — экран эпохи удалён; UAT 2026-12-03 №9):**
  после последнего шага сэмпла/эпохи панель остаётся на update — следующий
  «Шаг» и «Следующий пример»/«Следующая эпоха» тихо ведут в эпоху N+1
  (ровно одна запись `finalizeEpoch` за эпоху — гейт `trainingRun.test`);
  история лосса непрерывна.
- **Fast-forward:** `runEpoch()`/тихие прыжки `nextSampleStart()`/`nextEpochStart()`
  исполняют остаток пакетно тем же кодом исполнения (`cursor.advance()`), что и
  пошаговый режим, — инвариант «пошагово = fast-forward» (бит-идентичность)
  держится тестами.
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
| `trainingRun.ts` | `TrainingRun` | класс прогона (advance = один шаг модель-цепочки, эпохи, тихие прыжки `nextSampleStart`/`nextEpochStart` — бесшовные границы, reset, история; Set-listeners) |
| `stepRecords.ts` | `buildStepRecord`, `buildStepPresentation`, `currentPhase`, `firstOpValue`, `flatWeights` | снимки операций/шагов цепочки (связная группа: `buildStepPresentation` строит запись hop-шага из записи опы-источника — план 4.1-13) |
| `types.ts` | `Mode`, `EpochSummaryData`, `Drill`, `SampleRecord`, `StartRecord`, `HistoryRecord`, `isSampleRecord` | типы и guard'ы истории сессии (`RunScreen`/экран эпохи удалены — D-66, план 4.1-13; `EpochSummaryData` = loss до/после — ряды `completedEpochs` для лосс-чарта) |
| `url.ts` | путь-парсер | `LESSON_SLUGS`/`DEFAULT_LESSON`/`parsePath`/`toPath`/`canonicalRedirect`/`isLegacyHash`: путь `/lesson-N-slug` несёт только урок, невалидное клампится (D-55); дефолт — урок 1 (корень → `/lesson-1-line`); `canonicalRedirect(pathname, search, hash)` — решение канонизации адреса ДО первого рендера (04-08): корень, невалидное, любой query или хэш → канонический путь урока, в замену попадает только путь белого списка |
| `etalon-constants.ts` | эталонные константы | plain-TS, 0 импортов (NFR-02): `ETALON_LESSON1_SAMPLE_1` — эталон-мостик урока 1 |
| `scenario/` | `LESSON1_SCENARIO`, `LESSON2_SCENARIO`, `SPIRAL_SCENARIO`, `SPIRAL_START_WEIGHTS`, `spiralSamples`, `activeScenario`, `activateScenario`, `netShapeOf`, `SCENARIO_IDS`, `LESSON_CATALOG`, типы | декларативные модели уроков — библиотека ровно трёх (DOCS-03, D-54): types / bindings (фабрики узлов-рёбер) / lesson1 / lesson2 / spiral / registry (реестр) + баррел; урок = файл данных (слаг `url.ts` + запись реестра приходят вместе); с плана 4.1-13 спек несёт модель-цепочку `render.steps` (8/8/21 — D-66) |
| `history/` | `sessionGeometryOf`, `buildLossChartData`, типы | история обучения (UX-05): session (геометрия сессии) / lossChart (график лосса) + баррел; построители получают спек прогона явным аргументом — модульных констант урока нет (смена урока без перезагрузки, D-59). Ряды истории звена удалены вместе с звеньевым слоем (D-64 п.1): лосс-чарт питается epochLossPoints/completedEpochs/sessionGeometry; `historyLine` — непрерывная полилиния всей лосс-истории (сортированное слияние dots+line — план 4.1-17, блок 7.2) |

Собственные поля `window.*` для состояния не используются (D-33) — стейт
живёт в синглтоне `run`.

## Урок и его производные (D-59, 04-08)

- **Урок читается из прогона**, а не из реестра: UI берёт спек через
  `useRunSlice((r) => r.scenario)`; реестр (`activateScenario`) трогает
  только `run.ts` (старт и `swapLesson`).
- **Производные урока живут время жизни урока.** В UI — в контексте таблиц
  урока (`src/ui/scenario`: `ScenarioProvider` с ключом урока). Смена
  урока = новый прогон = новые производные; модульных констант урока нет.
  Ряды истории звена (`series` инстанса) удалены вместе с звеньевым слоем
  (D-64 п.1).

## DevTools

Состояние прогона можно инспектировать из консоли dev-режима Vite динамическим
импортом модуля (REPL-строка, не runtime-код):

```js
const { getRun } = await import('/src/run/run.ts')
getRun().stepInSample // 1..8 урока 1 (8 шагов модель-цепочки — D-66, план 4.1-13)
getRun().model.weights[0].data // Float64Array живых весов
```

В продакшен-сборке путь модуля иной — используйте breakpoint на `subscribe`
или React DevTools.
