# src/ui — walkthrough-экран

Экран тренажёра: React 19 + SVG (без графовых/анимационных библиотек).
Компоненты — именованные экспорты (D-28б), селекторы e2e (`data-testid`) и
RU-строки UI описывают содержимое экрана и не зависят от имён компонентов (R2).
Структура — подпапки сущностей экрана (D-34, 02-11): домен = папка,
сущность = файл; корень `src/ui/` — только этот README. Формула-хребет и
звенья цепи удалены целиком (D-64 п.1, супрессия D-26): навигация — лента
шагов и клик по узлам графа → drill.

## Зоны экрана (после D-64 п.1)

- **Вычислительный граф** (`graph/`) — подсветка активной op, клик узла →
  drill числа.
- **Лента шагов** (`stepper/`) — первая зона под шапкой, автоскролл.

## Состав (подпапки сущностей)

| Подпапка | Файлы | Ответственность |
|---|---|---|
| `app/` | `App.tsx`, `LessonMenu.tsx` | каркас workbench, экраны walkthrough/epoch-end; переключатель уроков в шапке |
| `scenario/` | `ScenarioProvider.tsx`, `tables.ts`, `scenarioTables.test.ts`, `scenarioSource.test.ts` | таблицы урока: чистая сборка из спека (`buildScenarioTables`) + контекст с ключом урока (`useScenario`); сценарий-гейт «UI без реестра» |
| `stepper/` | `StepperBand.tsx`, `FooterControls.tsx`, `footerButtons.ts` | лента шагов и футер-контролы прогона (Шаг/Следующая эпоха/Следующий пример/Сброс/лекция — 4.1 п.7; модель состава — `footerButtons`) |
| `graph/` | `ComputationGraph.tsx`, `geometry.ts`, `inventory.ts`, `frames.ts`, `graphHint.ts`, `capacity.ts` | вычислительный граф: раскладка (pitch/координаты), инвентарь (узлы/рёбра/группы шагов), рамки-нейроны, живые числа узлов |
| `operation/` | `OperationPanel.tsx`, `operationRows.ts` | панель текущей операции (формула, входы/выходы/градиенты) |
| `numbers/` | `NumberDrilldown.tsx`, `NumberHint.tsx`, `resolve.ts`, `hint.ts` | drill-down числа и подсказка: resolveRef + контент тултипа |
| `dataset/` | `ExamplesPanel.tsx`, `ScatterView.tsx`, `scatterLayout.ts`, `datasetColumns.ts` | примеры выборки (таблица) и график датасета — 4.1 п.10: «Результат» удалён |
| `epoch/` | `EpochSummary.tsx`, `LossChart.tsx` | экран эпохи и график лосса |
| `typography/` | `SubscriptText.tsx`, `NarrativeLine.tsx` | типографика (ASCII-индексы → sub-рендер) |

## Дизайн-контракт

DESIGN.md + токены `src/index.css @theme` (D-25): тёмная «приборная» тема,
Space Grotesk / Geist / JetBrains Mono (tabular-nums), Okake-Ito для знака
числа. UI-слой не лезет вглубь движка — только `src/tensor/index.ts` и
публичная поверхность `src/run`.

## Урок и его таблицы (04-08)

- **UI не спрашивает у реестра, какой урок активен** (гейт
  `scenario/scenarioSource.test.ts`): спек урока — только из прогона
  (`useRunSlice((r) => r.scenario)`) или из контекста `useScenario()`.
- **Производные урока — таблицы в контексте.** `buildScenarioTables(spec)` —
  чистая функция (граф, рамки, render-узлы); `ScenarioProvider` держит её
  результат как memo по спеку и монтируется в `App` с `key={spec.id}`. Смена
  урока меню или кнопками браузера = новый прогон = другой ключ: React
  размонтирует поддерево урока — таблицы и локальное состояние (зум/коллапс
  графа, hover, режимы панелей) уничтожаются, семантика reload (D-59). Шапка
  с `LessonMenu` — вне ключа.
- Новые строители таблиц принимают спек **обязательным аргументом**;
  модульных констант и мемо по спеку в `src/ui` быть не должно.
