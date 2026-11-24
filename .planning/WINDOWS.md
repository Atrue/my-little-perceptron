---
schema_version: 1
open_count: 4
waived_count: 1
fixed_count: 4
total_count: 9
last_updated: 2026-11-24T18:28:10.947Z
---

# Broken Windows Ledger

> Cross-phase defect register. With `workflow.windows_enforce` enabled, `/gsd-ship` blocks while `open_count > 0`.
> Waive with `gsd-tools windows waive <id> "<reason>"` (reason required).
> Mark fixed with `gsd-tools windows fixed <id>`.

| id | phase | kind | file | line | description | status | reason | recorded_at | resolved_at |
|----|-------|------|------|------|-------------|--------|--------|-------------|-------------|
| 1 | 1 | deviation | src/player/store.ts | 1 | zustand исключён решением пользователя (checkpoint 01-01); store на React-хуках; правило: store-библиотеки — только после вопроса пользователю | open |  | 2026-11-02T12:35:08.302Z |  |
| 2 | 1 | stub | src/ui/App.tsx |  | Слот диаграммы (55%) пуст — SVG-диаграмма 2-3-1: план 01-03 (отложено objective плана 01-02) | fixed |  | 2026-11-02T12:58:55.554Z | 2026-11-02T13:15:07.131Z |
| 3 | 1 | stub | src/ui/StepPanel.tsx |  | Клик по числу вызывает openDrill; панель NumberDrilldown не рендерится — план 01-03 (отложено objective плана 01-02) | fixed |  | 2026-11-02T12:58:55.635Z | 2026-11-02T13:15:07.217Z |
| 4 | 4 | stub | src/ui/dataset/ResultPanel.tsx |  | Интерим трейсера: YHAT_OP/LOSS_OP ищут 'sigmoid'/'bce' — на MSE-уроках ŷ/L показывают «н/д»; входы захардкожены x1/x2 (адаптация — 04-04/04-05) | fixed |  | 2026-11-23T13:36:52.929Z | 2026-11-24T17:17:13.448Z |
| 5 | 4 | stub | src/ui/dataset/ExamplesPanel.tsx |  | Интерим трейсера: колонки таблицы примеров захардкожены под 2 входа — на уроке 1 колонка x2 пустая (режимы D-60..63 — 04-05) | fixed |  | 2026-11-23T13:36:53.028Z | 2026-11-24T17:17:13.529Z |
| 6 | 4 | stub | src/ui/numbers/hint.ts |  | Интерим трейсера: expandOutput не знает kinds identity/mse — tier-1 тултипы новых оп без формулы (инвариант экспандеров зелёный; подключение — 04-04/04-05) | open |  | 2026-11-23T13:36:53.122Z |  |
| 7 | 04 | fixme | src/ui/graph/inventory.ts | 50 | Смена урока через меню (04-04) оставляет граф/звенья старого урока: таблицы GRAPH_NODES/STEP_GROUPS/SEGMENT_GROUPS/symbolToSegment/renderNodeById — модульные константы по activeScenario() на импорте; урок 1 → меню → урок 3: граф 8 узлов урока 1, 9-й «Шаг» роняет приложение (Cannot read properties of undefined 'nodes'). Найдено в 04-06, вне его плана — 04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20/deferred-items.md №1 | open |  | 2026-11-24T17:53:01.232Z |  |
| 8 | 04 | fixme | src/ui/app/App.tsx | 65 | Канонизация URL не снимает query-string на валидном пути: /lesson-1-line?x=1 открывает урок 1, но ?x=1 остаётся в адресной строке (init смотрит на hash, не на search). Найдено в 04-06 (e2e 36), вне плана — 04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20/deferred-items.md №2 | open |  | 2026-11-24T17:53:01.316Z |  |
| 9 | 04 | deviation | src/tensor/expanders.test.ts | 1 | 04-06 Deviations №2: буквальный гейт GATES-UNTOUCHED неисполним вместе с D54-REMOVED — колокационный тест инварианта «drill-down = движок» импортировал XOR_SCENARIO и перепараметризован на спираль (a01e286); не-тестовые файлы src/tensor, .oxlintrc.json, src/structure.test.ts — без изменений. Прошу waive/подтвердить владельцу | waived | Подтверждено владельцем 2026-11-24: колокационный тест-инвариант «drill-down = движок» обязан следовать за составом реестра (XOR удалён по D-54); правка op-for-op только в src/tensor/expanders.test.ts, не-тестовые файлы src/tensor без изменений | 2026-11-24T17:53:01.399Z | 2026-11-24T18:28:10.947Z |

````json
[
  {
    "id": 1,
    "kind": "deviation",
    "phase": "1",
    "file": "src/player/store.ts",
    "line": 1,
    "description": "zustand исключён решением пользователя (checkpoint 01-01); store на React-хуках; правило: store-библиотеки — только после вопроса пользователю",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-11-02T12:35:08.302Z",
    "resolved_at": null,
    "milestone": null
  },
  {
    "id": 2,
    "kind": "stub",
    "phase": "1",
    "file": "src/ui/App.tsx",
    "line": null,
    "description": "Слот диаграммы (55%) пуст — SVG-диаграмма 2-3-1: план 01-03 (отложено objective плана 01-02)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-11-02T12:58:55.554Z",
    "resolved_at": "2026-11-02T13:15:07.131Z",
    "milestone": null
  },
  {
    "id": 3,
    "kind": "stub",
    "phase": "1",
    "file": "src/ui/StepPanel.tsx",
    "line": null,
    "description": "Клик по числу вызывает openDrill; панель NumberDrilldown не рендерится — план 01-03 (отложено objective плана 01-02)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-11-02T12:58:55.635Z",
    "resolved_at": "2026-11-02T13:15:07.217Z",
    "milestone": null
  },
  {
    "id": 4,
    "kind": "stub",
    "phase": "4",
    "file": "src/ui/dataset/ResultPanel.tsx",
    "line": null,
    "description": "Интерим трейсера: YHAT_OP/LOSS_OP ищут 'sigmoid'/'bce' — на MSE-уроках ŷ/L показывают «н/д»; входы захардкожены x1/x2 (адаптация — 04-04/04-05)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-11-23T13:36:52.929Z",
    "resolved_at": "2026-11-24T17:17:13.448Z",
    "milestone": "v1.3"
  },
  {
    "id": 5,
    "kind": "stub",
    "phase": "4",
    "file": "src/ui/dataset/ExamplesPanel.tsx",
    "line": null,
    "description": "Интерим трейсера: колонки таблицы примеров захардкожены под 2 входа — на уроке 1 колонка x2 пустая (режимы D-60..63 — 04-05)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-11-23T13:36:53.028Z",
    "resolved_at": "2026-11-24T17:17:13.529Z",
    "milestone": "v1.3"
  },
  {
    "id": 6,
    "kind": "stub",
    "phase": "4",
    "file": "src/ui/numbers/hint.ts",
    "line": null,
    "description": "Интерим трейсера: expandOutput не знает kinds identity/mse — tier-1 тултипы новых оп без формулы (инвариант экспандеров зелёный; подключение — 04-04/04-05)",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-11-23T13:36:53.122Z",
    "resolved_at": null,
    "milestone": "v1.3"
  },
  {
    "id": 7,
    "kind": "fixme",
    "phase": "04",
    "file": "src/ui/graph/inventory.ts",
    "line": 50,
    "description": "Смена урока через меню (04-04) оставляет граф/звенья старого урока: таблицы GRAPH_NODES/STEP_GROUPS/SEGMENT_GROUPS/symbolToSegment/renderNodeById — модульные константы по activeScenario() на импорте; урок 1 → меню → урок 3: граф 8 узлов урока 1, 9-й «Шаг» роняет приложение (Cannot read properties of undefined 'nodes'). Найдено в 04-06, вне его плана — 04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20/deferred-items.md №1",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-11-24T17:53:01.232Z",
    "resolved_at": null,
    "milestone": "v1.3"
  },
  {
    "id": 8,
    "kind": "fixme",
    "phase": "04",
    "file": "src/ui/app/App.tsx",
    "line": 65,
    "description": "Канонизация URL не снимает query-string на валидном пути: /lesson-1-line?x=1 открывает урок 1, но ?x=1 остаётся в адресной строке (init смотрит на hash, не на search). Найдено в 04-06 (e2e 36), вне плана — 04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20/deferred-items.md №2",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-11-24T17:53:01.316Z",
    "resolved_at": null,
    "milestone": "v1.3"
  },
  {
    "id": 9,
    "kind": "deviation",
    "phase": "04",
    "file": "src/tensor/expanders.test.ts",
    "line": 1,
    "description": "04-06 Deviations №2: буквальный гейт GATES-UNTOUCHED неисполним вместе с D54-REMOVED — колокационный тест инварианта «drill-down = движок» импортировал XOR_SCENARIO и перепараметризован на спираль (a01e286); не-тестовые файлы src/tensor, .oxlintrc.json, src/structure.test.ts — без изменений. Прошу waive/подтвердить владельцу",
    "status": "waived",
    "reason": "Подтверждено владельцем 2026-11-24: колокационный тест-инвариант «drill-down = движок» обязан следовать за составом реестра (XOR удалён по D-54); правка op-for-op только в src/tensor/expanders.test.ts, не-тестовые файлы src/tensor без изменений",
    "recorded_at": "2026-11-24T17:53:01.399Z",
    "resolved_at": "2026-11-24T18:28:10.947Z",
    "milestone": "v1.3"
  }
]
````
