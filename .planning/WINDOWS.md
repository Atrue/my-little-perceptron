---
schema_version: 1
open_count: 2
waived_count: 0
fixed_count: 4
total_count: 6
last_updated: 2026-11-24T17:17:13.529Z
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
  }
]
````
