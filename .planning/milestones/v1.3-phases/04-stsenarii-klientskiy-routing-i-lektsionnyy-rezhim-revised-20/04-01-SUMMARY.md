---
phase: 04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20
plan: "01"
subsystem: engine
tags: [mse, identity, wouter, routing, etalon, scenario-spec]

# Dependency graph
requires:
  - phase: 03-shadcn-i-animatsiya-deystviy
    provides: UI-платформа (kit/motion/travel-гало), на которой строится роутинг-слой
  - phase: 02-dvizhok-i-mvp-walkthrough-na-odnom-neyrone
    provides: ScenarioModel (D-30), процесс эталонов 02-09, ScenarioNet/SampleCursor
provides:
  - ops mse/identity в движке (D-51) + экспандеры drill-down
  - спек LESSON1_SCENARIO «Урок 1 · Прямая: y = 2x + 10» + запись в реестре
  - URL-контракт путей /lesson-N-slug (url.ts: LESSON_SLUGS/parsePath/toPath/isLegacyHash)
  - шов смены урока swapLesson (D-59) + стабильный фасад run/getRun/subscribeRun
  - ETALON_LESSON1_SAMPLE_1 (self-capture, NFR-02) + параметризация gradcheck/etalon/invariants
  - wouter@3.13.0 (точный пин) + <Router> на корне App
  - public/_redirects (SPA-фоллбэк CF Pages)
affects: [04-02, 04-03, 04-04, 04-05, 04-06, 04-07]

# Actuals (#2632) — pairs with the plan's `estimate` (70000 tokens, low confidence)
actuals:
  tokens: 24798 # chars/4 over files actually changed (99190 chars / 31 files)
  tasks: 3
  commits: 10 # MEASURED: git rev-list --count f25c2d2..HEAD

plan_head_before: f25c2d267d77a63f8ee6f10e3405628a1f244689
plan_head_after: 7075349

# Tech tracking
tech-stack:
  added: ["wouter@3.13.0 (точный пин, pnpm add -E; sanctioned план-ревью 2026-11-20)"]
  patterns:
    - "URL-контракт = чистый модуль url.ts (белый список + кламп, литеральное сравнение); роутер — только библиотека локации"
    - "Смена урока = честный сброс: держатель run.ts (фасад + общий listener-Set + re-emit), reset() не используется"
    - "loss-grad — общий walk-kind для bce/mse; identity — явная walk-оп (единая форма walk 3K+2+2K+1)"

key-files:
  created:
    - src/tensor/ops/mse.ts
    - src/run/scenario/lesson1.ts
    - src/run/run.test.ts
    - public/_redirects
  modified:
    - src/tensor/tensor.ts
    - src/tensor/functional.ts
    - src/tensor/backward.ts
    - src/tensor/model.ts
    - src/tensor/expanders.ts
    - src/tensor/trace/walk.ts
    - src/tensor/trace/cursor.ts
    - src/run/stepRecords.ts
    - src/run/scenario/types.ts
    - src/run/scenario/registry.ts
    - src/run/url.ts
    - src/run/run.ts
    - src/run/useRunSlice.ts
    - src/run/etalon-constants.ts
    - src/ui/app/App.tsx
    - e2e/smoke.spec.ts

key-decisions:
  - "wouter@3.13.0 — ТОЛЬКО библиотека локации (<Router>/useLocation/navigate); контракт parsePath/кламп/канонизация — наш url.ts (D-55/D-56)"
  - "walk-kind 'bce-grad' → общий 'loss-grad'; identity — явная walk-оп: урок 1 = 8 оп, walk 3K+2+2K+1 без особых веток"
  - "swapLesson = activateScenario → новый TrainingRun → re-emit общего listener-набора; reset() не используется (сохраняет историю, D-26)"
  - "Интерим до 04-02/04-06: DEFAULT_LESSON='neuron', '/lesson-2-plane' клампится, neuron/xor живы — все 21 e2e зелёные на каждом коммите"

patterns-established:
  - "Урок = файл данных по образцу neuron.ts (lesson1.ts): id-union знает все 5 ids, слаг входит в LESSON_SLUGS только вместе со спеком (round-trip инвариант)"
  - "Эталон-мостик на новый лосс без нового тест-слоя: gradcheck(спек-параметризован) → self-capture → expectEtalonMatch/инварианты"

requirements-completed: [DOCS-03, DOCS-04]

coverage:
  - id: D1
    description: "Движок mse/identity (D-51): ops, F-слой, backward (порядок p → t), walk/cursor, экспандеры drill-down"
    requirement: DOCS-03
    verification:
      - kind: unit
        ref: "src/tensor/expanders.test.ts#инвариант «drill-down = движок» per-op (урок 1: identity + mse, D-51)"
        status: pass
      - kind: unit
        ref: "src/run/gradcheck.test.ts#gradcheck: численная vs аналитическая производная (урок 1 «2x+10» (mse + identity), сэмпл 1)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Спек урока 1 + реестр + эталон-мостик NFR-02 (ETALON_LESSON1_SAMPLE_1, rel ≤ 1e-6; инварианты пошагово=FF и детерминизм)"
    requirement: DOCS-03
    verification:
      - kind: unit
        ref: "src/run/etalon.test.ts#урок 1 «2x+10» (identity + MSE, D-51): 8 операций"
        status: pass
      - kind: unit
        ref: "src/run/invariants.test.ts#инварианты урока 1 «2x+10» (D-51: identity + MSE)"
        status: pass
      - kind: unit
        ref: "src/run/scenario/scenario.test.ts#LESSON1_SCENARIO: правило первого шага"
        status: pass
    human_judgment: false
  - id: D3
    description: "URL-контракт путей /lesson-N-slug: parsePath никогда не бросает, кламп без 404, round-trip слаг ↔ спек"
    requirement: DOCS-04
    verification:
      - kind: unit
        ref: "src/run/url.test.ts#url: белый список слагов и клампинг (D-55) + инвариант-компаньон"
        status: pass
    human_judgment: false
  - id: D4
    description: "Держатель прогона: swapLesson = честный сброс (D-59), подписчики переживают смену"
    verification:
      - kind: unit
        ref: "src/run/run.test.ts#держатель прогона: swapLesson = честный сброс (D-59)"
        status: pass
    human_judgment: false
  - id: D5
    description: "e2e: проверки 5/6 на путь-семантике + урок 1 по прямой ссылке /lesson-1-line; двойной прогон бит-идентичен; _redirects закоммичен"
    requirement: DOCS-04
    verification:
      - kind: e2e
        ref: "pnpm e2e ×2 (21/21, baseline hash c8a857f18391c2bc бит-идентичен)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Интерим-экран урока 1 (карточки «Результат»/«Примеры» остаются нейроновскими 2-входовыми до адаптации)"
    verification: []
    human_judgment: true
    rationale: "Трейсер-план сознательно не трогает ResultPanel/ExamplesPanel (файлы вне Task 2/3) — адаптация карточек под MSE-уроки и 1 вход = планы 04-04/04-05; визуальная достаточность интерима — решение владельца"

# Metrics
duration: 21min
completed: 2026-11-23
status: complete
---

# Phase 04 Plan 01: Трейсер фазы — mse/identity, урок 1 «2x+10», путь-роутинг, swapLesson Summary

**Сквозной срез «движок → спек → реестр → путь URL → реактивный держатель → экран»: аддитивные ops mse/identity (D-51), урок 1 по пути /lesson-1-line с эталонами NFR-02 (процесс 02-09), wouter@3.13.0 поверх нашего url.ts-контракта (D-55/D-56), смена урока честным сбросом (D-59) и e2e-миграцией URL-проверок.**

## Performance

- **Duration:** ~21 min (2026-11-23T13:14Z → 13:35Z)
- **Tasks:** 3 of 3 (Task 1 — апрув владельца, Tasks 2–3 — исполнение)
- **Files modified:** 31 (+24.8K tokens по diff)
- **NFR-01 (замер урока 1):** FF-эпоха урока 1 (10 сэмплов × 8 оп = 80 оп живого движка) = **0.047 мс/эпоха ≈ 0.584 мкс/оп** — «Шаг» < 100 мс с запасом ~5 порядков (юнит-замер, 200 эпох, vitest).

## Task 1: Мастер-ревью владельца — РЕШЕНО ДО ИСПОЛНЕНИЯ

**Approved: approve-research-defaults (владелец, 2026-11-23).** Фактические значения (перенос из таблицы Task 1 плана):

| # | Развилка | Решение |
|---|---|---|
| а | Роутер (D-56) | wouter@3.13.0 (точный пин; +3.1 KB gz, Unlicense, 2 транзитивные deps, без postinstall) |
| б | Слаги/имена | plane; «Урок 1 · Прямая: y = 2x + 10» / «Урок 2 · Плоскость: z = 10·x₁ + x₂» / «Урок 3 · Спираль: два класса» |
| в | Identity-оп | явная walk-оп (8 оп/сэмпл, walk 3K+2+2K+1) |
| г | Спираль | turns 0.75 + noise 0.1 + radius 5 + 25+25 (сид 42), lr 0.3 |
| д | lr урока 2 | 0.03 |
| е | e2e-распределение | базовые 1–4/7–10/16 → урок 1; 11–14 → урок 1; 15 → урок 2; 17 → урок 3; 18–20 — текущий носитель |
| ж | UI-SPEC | ✓ MSE при \|ŷ−y\| ≤ 0.5; datasetLabel «10 точек: y = 2x + 10» / «9 точек сетки 3×3» / «50 точек · 2 рукава»; document.title = «\<имя урока\> — Backprop без магии»; смена «Примеров» → «Таблица» при смене урока; лосс-строка «L = (ŷ−y)²» (MSE, n = 1) |

Константы урока 1: датасет 10 примеров x ∈ {−4…5}, y = 2x+10 без шума; w1=[[1.0]], b1=[5.0] (первый шаг z=−4, ŷ=1, L=1, ∂L/∂w=+8, ∂L/∂b=−2); lr=0.02 (MSE<0.01 к 11-й эпохе; резервный 0.01).

## Accomplishments

- **Движок (D-51):** ops/mse.ts (mseForward/mseGradP), F.mse, BackwardPlan-кейсы (порядок accumulate p → t не переставлен), identity-активация (проходная, ∂=1), общий walk-kind 'loss-grad', диспетчеризация лосса по spec.loss.kind, экспандеры mse/mse-grad/identity/identity-grad — существующие эталоны neuron/xor зелёные без правок констант (бит-идентичность).
- **Урок 1:** LESSON1_SCENARIO (1-1-1, identity+MSE, 10 примеров, 8 оп, граф 8 узлов, звенья x→z→ŷ→L→W) в реестре; types.ts id-union знает все 5 ids, loss + 'mse', datasetMeta.
- **Роутинг (D-55/D-56):** url.ts — LESSON_SLUGS (только слаги со спеком), parsePath (никогда не бросает, литеральное сравнение без нормализации/декодирования), toPath, isLegacyHash; wouter@3.13.0 запинен, корень App в <Router>; init-канонизация — наша синхронная replaceState до первого рендера; инвариант round-trip слаг ↔ спек.
- **Держатель (D-59):** стабильный фасад run + getRun/subscribeRun/swapLesson (новый TrainingRun + re-emit; reset() не используется).
- **Эталон-мостик (02-09, порядок в коммитах):** gradcheck(mse+identity) зелёный ДО констант (439e671) → self-capture ETALON_LESSON1_SAMPLE_1 (8 шагов; числа первого шага = эмпирике ресёрча с отклонением 0 ≤ 1e-6) → expectEtalonMatch + инварианты «пошагово = FF»/детерминизм на уроке 1.
- **e2e:** 21/21 зелёные (проверки 5/6 переписаны на путь-семантику, новая 21 — урок 1 по прямой ссылке с пином констант); двойной прогон бит-идентичен (hash c8a857f18391c2bc); public/_redirects (CF Pages SPA-фоллбэк); Vite preview отдаёт /lesson-1-line без 404 (A3 подтверждена).

## Task Commits

Each task was committed atomically (gates green per commit):

1. **Task 1: Мастер-ревью** — без коммита; approved владельцем (approve-research-defaults, 2026-11-23)
2. **Task 2: Трейсер** — 7 коммитов:
   - `089093b` feat: движок mse/identity — аддитивное расширение D-51
   - `3a040fd` feat: спек урока 1 «Прямая: y = 2x+10» + типы уроков
   - `3c264eb` feat: реестр + lesson-1-line (интерим-дефолт neuron)
   - `65c8a29` chore: пин wouter@3.13.0 — библиотека локации фазы (D-56)
   - `6a21307` feat: url.ts-контракт путей /lesson-N-slug (D-55) + init на pathname
   - `647478c` feat: держатель прогона — swapLesson честным сбросом (D-59)
   - `6e0520f` feat: корень App обёрнут в <Router> wouter@3.13.0 (D-56)
3. **Task 3: Эталон-мостик + e2e** — 3 коммита:
   - `439e671` test: gradcheck(mse+identity) на уроке 1 + сценарные гейты — ДО констант (02-09)
   - `8ff724a` feat: ETALON_LESSON1_SAMPLE_1 — self-capture урока 1 + инварианты NFR-02
   - `7075349` feat: e2e-миграция URL-проверок на пути + урок 1 по ссылке + SPA-фоллбэк

**Порядок 02-09 доказан историей:** gradcheck-зелёный коммит `439e671` идёт ДО коммита констант `8ff724a`.

## Decisions Made

- См. key-decisions выше; решения Task 1 перенесены в таблицу раздела Task 1. Остальное — по плану без новых архитектурных решений.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Коммит «url.ts-контракт» тянет init-миграцию run.ts/App.tsx**
- **Found during:** Task 2, пункт 5 (url)
- **Issue:** План предписывал порядок «url → держатель → App» с зелёными гейтами на каждом шаге, но удаление parseHash/toHash из url.ts ломает сборку run.ts/App.tsx — промежуточный коммит «только url.ts» был бы красным.
- **Fix:** Коммит url.ts (6a21307) включает минимальную init-миграцию потребителей (run.ts: activateScenario(parsePath(pathname)); App.tsx: канонизация replaceState); пункты 6–7 остались отдельными коммитами (647478c держатель, 6e0520f Router).
- **Files modified:** src/run/url.ts, src/run/url.test.ts, src/run/run.ts, src/ui/app/App.tsx, registry (SCENARIO_IDS)
- **Verification:** pnpm test && pnpm lint && pnpm build зелёные на каждом коммите
- **Committed in:** 6a21307

**2. [Rule 3 - Blocking] Баррел-экспорт LESSON1_SCENARIO перенесён из пункта 4 в пункт 3**
- **Found during:** Task 2, пункт 3 (спек)
- **Issue:** Колоцированный per-op тест экспандеров (файл пункта 2) импортирует LESSON1_SCENARIO из '../run/scenario' — без строки в барреле коммит спека красный.
- **Fix:** scenario/index.ts экспортирует LESSON1_SCENARIO в коммите спека (3a040fd); запись реестра — отдельным коммитом (3c264eb), как в плане.
- **Verification:** pnpm test зелёный на 3a040fd
- **Committed in:** 3a040fd

---

**Total deviations:** 2 auto-fixed (2 blocking-sequencing; обе — сохранение «каждый коммит зелёный» из требований плана, semantic scope не расширен).
**Impact on plan:** Нет расширения скоупа; порядок «движок → спек → реестр → url → держатель → App» сохранён.

## Known Stubs

- **src/ui/dataset/ResultPanel.tsx** — модульные константы YHAT_OP/LOSS_OP ищут ops 'sigmoid'/'bce' (−1 на MSE-уроках → ŷ/L показывают «н/д»); входы хардкодят x1/x2 (на уроке 1 x2 пуст). Сознательный интерим трейсера — адаптация карточек = план 04-04/04-05 (файлы вне Task 2/3).
- **src/ui/dataset/ExamplesPanel.tsx** — колонки таблицы x1/x2/y/ŷ/✓ захардкожены под 2 входа; на уроке 1 колонка x2 пустая. Режимы «Примеров» (D-60..D-63) = план 04-05.
- **src/ui/numbers/hint.ts** — expandOutput не знает kinds identity/mse/mse-grad/identity-grad (default → null): тултипы tier-1 на новых опах показывают значение без формулы. Расширение switch = 04-04/04-05 (экспандеры и инвариант уже готовы и зелёные).
- **swapLesson/popstate/navigate не подключены к UI** — меню переключателя = план 04-04; шов доказан юнит-тестом run.test.ts.

## Issues Encountered

- Vitest перехватил console.log throwaway-замера NFR-01 — повторный прогон с --disableConsoleIntercept; замер и throwaway-файлы удалены (рабочее дерево чистое).
- Тривиальные правки на линтер в Task 3 commit A (no-shadow model → lesson1Model; импорт ScenarioModel из './scenario', не из '../tensor') — исправлены в том же коммите.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Готово для 04-02 (уроки 2/3: спеки по образцу lesson1.ts; слаги добавляются в LESSON_SLUGS вместе со спеками — round-trip инвариант подскажет), 04-03 (radix-пакеты — отдельный sanctioned-чекпойнт), 04-04 (<Router>-hook-подписки + navigate + popstate поверх готового контракта), 04-05 (datasetMeta уже в типах), 04-06 (удаление neuron/xor + переворот DEFAULT_LESSON → lesson-1-line).
- Блокеров нет. Замечание: 'affine-grad' — op-строка метаданных урока 1 (walk-kind остался 'affine-grad' и у neuron; meta.op у neuron = 'matvec-grad') — при миграции e2e в 04-06 учесть, что тултипы hint.ts переключаются по meta.op.

## Self-Check: PASSED

- Все key-files created найдены на диске; все 10 коммитов задачи — предки HEAD (сверено git merge-base).
- Гейты финального состояния: pnpm test (169 юнитов) / pnpm lint / pnpm build / pnpm e2e ×2 (21/21, бит-идентичен) — зелёные; маркеры TRACER-FILES / WOUTER-PINNED / GATES-UNTOUCHED / ETALON-BRIDGE выведены.

---
*Phase: 04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20*
*Completed: 2026-11-23*
