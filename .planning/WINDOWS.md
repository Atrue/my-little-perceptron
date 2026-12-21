---
schema_version: 1
open_count: 9
waived_count: 1
fixed_count: 7
total_count: 17
last_updated: 2026-12-07T09:36:01.242Z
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
| 6 | 4 | stub | src/ui/numbers/hint.ts |  | Интерим трейсера: expandOutput не знает kinds identity/mse — tier-1 тултипы новых оп без формулы (инвариант экспандеров зелёный; подключение — 04-04/04-05). Исправлено: 6045d50 (план 04-08 — раскрытие выхода знает все walk-опы; гейт hint.test.ts, e2e 41) | fixed |  | 2026-11-23T13:36:53.122Z | 2026-11-25T06:56:09.459Z |
| 7 | 04 | fixme | src/ui/graph/inventory.ts | 50 | Смена урока через меню (04-04) оставляет граф/звенья старого урока: таблицы GRAPH_NODES/STEP_GROUPS/SEGMENT_GROUPS/symbolToSegment/renderNodeById — модульные константы по activeScenario() на импорте; урок 1 → меню → урок 3: граф 8 узлов урока 1, 9-й «Шаг» роняет приложение (Cannot read properties of undefined 'nodes'). Найдено в 04-06, вне его плана — 04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20/deferred-items.md №1. Исправлено: a2de8cd (план 04-08 — таблицы урока в React-контексте с ключом урока, гейт scenarioSource.test.ts; e2e 37–39) | fixed |  | 2026-11-24T17:53:01.232Z | 2026-11-25T06:56:09.536Z |
| 8 | 04 | fixme | src/ui/app/App.tsx | 65 | Канонизация URL не снимает query-string на валидном пути: /lesson-1-line?x=1 открывает урок 1, но ?x=1 остаётся в адресной строке (init смотрит на hash, не на search). Найдено в 04-06 (e2e 36), вне плана — 04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20/deferred-items.md №2. Исправлено: 0c3264a (план 04-08 — canonicalRedirect: любой query или хэш → канонический путь урока; e2e 40) | fixed |  | 2026-11-24T17:53:01.316Z | 2026-11-25T06:56:09.609Z |
| 9 | 04 | deviation | src/tensor/expanders.test.ts | 1 | 04-06 Deviations №2: буквальный гейт GATES-UNTOUCHED неисполним вместе с D54-REMOVED — колокационный тест инварианта «drill-down = движок» импортировал XOR_SCENARIO и перепараметризован на спираль (a01e286); не-тестовые файлы src/tensor, .oxlintrc.json, src/structure.test.ts — без изменений. Прошу waive/подтвердить владельцу | waived | Подтверждено владельцем 2026-11-24: колокационный тест-инвариант «drill-down = движок» обязан следовать за составом реестра (XOR удалён по D-54); правка op-for-op только в src/tensor/expanders.test.ts, не-тестовые файлы src/tensor без изменений | 2026-11-24T17:53:01.399Z | 2026-11-24T18:28:10.947Z |
| 10 | 04 | stub | src/ui/numbers/hint.ts |  | Тултип выхода градиентов активаций спирали (шаги 12 sigmoid-grad, 14 и 16 tanh-grad) без формулы подстановки: в записи activate-grad нет снапшота выхода активации — операнд формулы нечем взять из записи шага; так было до 04-08 (найдено тестом src/ui/numbers/hint.test.ts — пин известного пробела; вне плана — 04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20/deferred-items.md №9) | open |  | 2026-11-25T06:56:34.629Z |  |
| 11 | 04 | lint-warning | src/ui/scenario/ScenarioProvider.tsx | 29 | Новый warning lint-а (04-08, a2de8cd): react(only-export-components) в src/ui/scenario/ScenarioProvider.tsx — хук useScenario и компонент-провайдер в одном файле (Fast refresh работает только для файлов с одними компонентами); baseline предупреждений 18 → 19. Следствие решения плана 04-08 (маркер SCENARIO-PROVIDER требует createContext и useMemo в этом файле; тот же warning стоит на файлах кита) | open |  | 2026-11-25T07:05:35.086Z |  |
| 12 | 4.1 | deviation | src/ui/dataset/ExamplesPanel.tsx |  | 4.1-08 deviation 1: Card className joined the bottom track (file outside Task 1 files list, required by plan's own layout gates) — auto-fixed, committed 9376060 | open |  | 2026-12-03T19:05:06.012Z |  |
| 13 | 4.1 | deviation | e2e/smoke.spec.ts |  | 4.1-08 deviations 2/3/5: negative grep gate scoped to scenario specs (plan pattern caught unrelated HintData.note), removal-doc comments rephrased under the gate, e2e -g paren escaping — auto-fixed, committed 2096489 | open |  | 2026-12-03T19:05:06.150Z |  |
| 14 | 4.1 | deviation | e2e/smoke.spec.ts |  | 4.1-09 deviations: plan grep literals -g "4)" are invalid regex (unmatched paren — escaped \\); plan test numbers 4a/16 map to actual spec (4a merged into 4 in 4.1-07; footer asserts live in 15, frames are 16) — asserts applied where they live + new 42; pre-existing test-15 pin on test-2 module var (stepwiseLossAfter) fails under isolated -g "5\\)" — out of scope, full-suite gate green | open |  | 2026-12-07T08:56:13.917Z |  |
| 15 | 4.1 | deviation | src/ui/graph/frames.test.ts |  | 4.1-10 deviation 1: frames.test.ts added to Task 2 file slice (plan file list not closure-complete — loss-frame spec change broke its frame-count/membership gates); auto-fixed per Rule 3, committed fa495a1 | open |  | 2026-12-07T09:36:01.052Z |  |
| 16 | 4.1 | deviation | src/run/scenario/types.ts |  | 4.1-10 deviation 2: hidden-flag removal staged to Task 3 (plan Task 2 action said drop the flag from op metas, but Task 2's own verify gate pnpm test would fail — trainingRun.test still filters by the field and the 5-click e2e contract is Task 3's slice); flag removed with the whole mechanism as one atomic slice, committed 5153c49; end state matches must_haves truth #4 | open |  | 2026-12-07T09:36:01.146Z |  |
| 17 | 4.1 | deviation | src/run/scenario/bindings.ts |  | 4.1-10 deviation 3: bindings.ts added to Task 2 slice (lossChain factory — PATTERNS rule: spec bindings are built only via factories) and compGraph matvec gate narrowed to op:matvec ids (glyph dot no longer identifies matvec — BCE loss stations are also dot); committed fa495a1 | open |  | 2026-12-07T09:36:01.242Z |  |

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
    "description": "Интерим трейсера: expandOutput не знает kinds identity/mse — tier-1 тултипы новых оп без формулы (инвариант экспандеров зелёный; подключение — 04-04/04-05). Исправлено: 6045d50 (план 04-08 — раскрытие выхода знает все walk-опы; гейт hint.test.ts, e2e 41)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-11-23T13:36:53.122Z",
    "resolved_at": "2026-11-25T06:56:09.459Z",
    "milestone": "v1.3"
  },
  {
    "id": 7,
    "kind": "fixme",
    "phase": "04",
    "file": "src/ui/graph/inventory.ts",
    "line": 50,
    "description": "Смена урока через меню (04-04) оставляет граф/звенья старого урока: таблицы GRAPH_NODES/STEP_GROUPS/SEGMENT_GROUPS/symbolToSegment/renderNodeById — модульные константы по activeScenario() на импорте; урок 1 → меню → урок 3: граф 8 узлов урока 1, 9-й «Шаг» роняет приложение (Cannot read properties of undefined 'nodes'). Найдено в 04-06, вне его плана — 04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20/deferred-items.md №1. Исправлено: a2de8cd (план 04-08 — таблицы урока в React-контексте с ключом урока, гейт scenarioSource.test.ts; e2e 37–39)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-11-24T17:53:01.232Z",
    "resolved_at": "2026-11-25T06:56:09.536Z",
    "milestone": "v1.3"
  },
  {
    "id": 8,
    "kind": "fixme",
    "phase": "04",
    "file": "src/ui/app/App.tsx",
    "line": 65,
    "description": "Канонизация URL не снимает query-string на валидном пути: /lesson-1-line?x=1 открывает урок 1, но ?x=1 остаётся в адресной строке (init смотрит на hash, не на search). Найдено в 04-06 (e2e 36), вне плана — 04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20/deferred-items.md №2. Исправлено: 0c3264a (план 04-08 — canonicalRedirect: любой query или хэш → канонический путь урока; e2e 40)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-11-24T17:53:01.316Z",
    "resolved_at": "2026-11-25T06:56:09.609Z",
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
  },
  {
    "id": 10,
    "kind": "stub",
    "phase": "04",
    "file": "src/ui/numbers/hint.ts",
    "line": null,
    "description": "Тултип выхода градиентов активаций спирали (шаги 12 sigmoid-grad, 14 и 16 tanh-grad) без формулы подстановки: в записи activate-grad нет снапшота выхода активации — операнд формулы нечем взять из записи шага; так было до 04-08 (найдено тестом src/ui/numbers/hint.test.ts — пин известного пробела; вне плана — 04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20/deferred-items.md №9)",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-11-25T06:56:34.629Z",
    "resolved_at": null,
    "milestone": "v1.3"
  },
  {
    "id": 11,
    "kind": "lint-warning",
    "phase": "04",
    "file": "src/ui/scenario/ScenarioProvider.tsx",
    "line": 29,
    "description": "Новый warning lint-а (04-08, a2de8cd): react(only-export-components) в src/ui/scenario/ScenarioProvider.tsx — хук useScenario и компонент-провайдер в одном файле (Fast refresh работает только для файлов с одними компонентами); baseline предупреждений 18 → 19. Следствие решения плана 04-08 (маркер SCENARIO-PROVIDER требует createContext и useMemo в этом файле; тот же warning стоит на файлах кита)",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-11-25T07:05:35.086Z",
    "resolved_at": null,
    "milestone": "v1.3"
  },
  {
    "id": 12,
    "kind": "deviation",
    "phase": "4.1",
    "file": "src/ui/dataset/ExamplesPanel.tsx",
    "line": null,
    "description": "4.1-08 deviation 1: Card className joined the bottom track (file outside Task 1 files list, required by plan's own layout gates) — auto-fixed, committed 9376060",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-12-03T19:05:06.012Z",
    "resolved_at": null,
    "milestone": "v1.3"
  },
  {
    "id": 13,
    "kind": "deviation",
    "phase": "4.1",
    "file": "e2e/smoke.spec.ts",
    "line": null,
    "description": "4.1-08 deviations 2/3/5: negative grep gate scoped to scenario specs (plan pattern caught unrelated HintData.note), removal-doc comments rephrased under the gate, e2e -g paren escaping — auto-fixed, committed 2096489",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-12-03T19:05:06.150Z",
    "resolved_at": null,
    "milestone": "v1.3"
  },
  {
    "id": 14,
    "kind": "deviation",
    "phase": "4.1",
    "file": "e2e/smoke.spec.ts",
    "line": null,
    "description": "4.1-09 deviations: plan grep literals -g \"4)\" are invalid regex (unmatched paren — escaped \\); plan test numbers 4a/16 map to actual spec (4a merged into 4 in 4.1-07; footer asserts live in 15, frames are 16) — asserts applied where they live + new 42; pre-existing test-15 pin on test-2 module var (stepwiseLossAfter) fails under isolated -g \"5\\)\" — out of scope, full-suite gate green",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-12-07T08:56:13.917Z",
    "resolved_at": null,
    "milestone": "v1.3"
  },
  {
    "id": 15,
    "kind": "deviation",
    "phase": "4.1",
    "file": "src/ui/graph/frames.test.ts",
    "line": null,
    "description": "4.1-10 deviation 1: frames.test.ts added to Task 2 file slice (plan file list not closure-complete — loss-frame spec change broke its frame-count/membership gates); auto-fixed per Rule 3, committed fa495a1",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-12-07T09:36:01.052Z",
    "resolved_at": null,
    "milestone": "v1.3"
  },
  {
    "id": 16,
    "kind": "deviation",
    "phase": "4.1",
    "file": "src/run/scenario/types.ts",
    "line": null,
    "description": "4.1-10 deviation 2: hidden-flag removal staged to Task 3 (plan Task 2 action said drop the flag from op metas, but Task 2's own verify gate pnpm test would fail — trainingRun.test still filters by the field and the 5-click e2e contract is Task 3's slice); flag removed with the whole mechanism as one atomic slice, committed 5153c49; end state matches must_haves truth #4",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-12-07T09:36:01.146Z",
    "resolved_at": null,
    "milestone": "v1.3"
  },
  {
    "id": 17,
    "kind": "deviation",
    "phase": "4.1",
    "file": "src/run/scenario/bindings.ts",
    "line": null,
    "description": "4.1-10 deviation 3: bindings.ts added to Task 2 slice (lossChain factory — PATTERNS rule: spec bindings are built only via factories) and compGraph matvec gate narrowed to op:matvec ids (glyph dot no longer identifies matvec — BCE loss stations are also dot); committed fa495a1",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-12-07T09:36:01.242Z",
    "resolved_at": null,
    "milestone": "v1.3"
  }
]
````
