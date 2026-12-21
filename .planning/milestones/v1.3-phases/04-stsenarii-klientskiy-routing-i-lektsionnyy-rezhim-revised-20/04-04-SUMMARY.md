---
phase: 04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20
plan: "04"
subsystem: ui
tags: [dropdown-menu, radix, wouter, popstate, routing, lesson-switcher, e2e]

# Dependency graph
requires:
  - phase: 04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20
    provides: "04-01: url.ts-контракт путей + swapLesson-шов + <Router> wouter@3.13.0; 04-02: реестр 3 уроков; 04-03: kit DropdownMenu"
provides:
  - Переключатель уроков LessonMenu в шапке (D-57/D-58) — меню, popstate, честный сброс D-59
  - Единый кодовый путь URL→swapLesson (меню navigate + подписка useLocation в App)
  - document.title = «имя урока — Backprop без магии»
  - Клавиатурный приоритет виджетов (guard в глобальном keydown-слушателе шага)
  - LESSON_CATALOG в реестре + shapeLabel («1-1-1»/«2-2-1»/«2-3-3-1») в данных спеков
  - e2e-блок переключения (проверки 22–25)
affects: [04-05, 04-06, 04-07]

# Actuals (#2632) — pairs with the plan's `estimate` (50000 tokens, low confidence)
actuals:
  tokens: 7768 # chars/4 over files actually changed (31075 chars / 12 files)
  tasks: 2
  commits: 3 # MEASURED: git rev-list --count e70a6c2..HEAD

plan_head_before: e70a6c253fd3924eb88c2354c5d8fcaae84c5cb4
plan_head_after: 2bce01d0714652c936450f5ca0f37231a77f4faf

# Tech tracking
tech-stack:
  added: [] # пакеты не ставились: кит 04-03 + wouter 04-01 потребляются как есть
  patterns:
    - "Единый кодовый путь URL→swapLesson: меню = navigate(toPath) + swapLesson; popstate = useLocation → parsePath → swapLesson при рассинхроне id (guard предотвращает двойной swap после выбора в меню)"
    - "Клавиатурный приоритет виджетов — early-return в глобальном keydown-слушателе шага по event.target.closest('[role=menu], [role=tablist]')"
    - "Канонические метки архитектуры урока — данные спека (shapeLabel), не механическая производная net"

key-files:
  created:
    - src/ui/app/LessonMenu.tsx
  modified:
    - src/ui/app/App.tsx
    - src/ui/stepper/StepControls.tsx
    - src/run/scenario/registry.ts
    - src/run/scenario/index.ts
    - src/run/scenario/types.ts
    - src/run/scenario/lesson1.ts
    - src/run/scenario/lesson2.ts
    - src/run/scenario/spiral.ts
    - src/run/url.test.ts
    - src/index.css
    - e2e/smoke.spec.ts

key-decisions:
  - "Guard рассинхрона в App-подписке (activeScenario().id !== lesson): выбор в меню делает swap синхронно, подписка на ту же локацию — no-op; popstate — единственный оставшийся путь к swap; двойной TrainingRun не создаётся"
  - "shapeLabel в ScenarioModel: must_have-строки «1-1-1»/«2-2-1»/«2-3-3-1» (D-53) не выводятся из net линейных уроков ([1→1], [2→1]) — метка живёт в данных спека (D-30), fallback netShapeOf"
  - "Точка-лидер текущего урока — CSS в index.css: глиф radio_button_checked кита скрыт, маркер = ::after 8px primary в индикатор-боксе radix (data-state=checked); aria-checked несёт radix"
  - "Меню ищется в e2e по роли: radix жёстко вешает aria-labelledby триггера на контент (имя = «Выбор урока»), aria-label=«Уроки» остаётся фолбэком разметки"

patterns-established:
  - "Потребление kit-примитива с асимметрией radix: DropdownMenuTrigger asChild + kit Button (прецедент Collapsible 03-03)"
  - "e2e-доказательство «без перезагрузки»: window-маркер в page.evaluate, переживает pushState, но не reload"

requirements-completed: [DOCS-03, DOCS-04]

coverage:
  - id: D1
    description: "Переключатель уроков (D-57/D-58): kit DropdownMenu из шапки — 3 пункта с именами и мета-формами, текущий aria-checked, галочек «завершён»/disabled/подтверждений нет"
    requirement: DOCS-03
    verification:
      - kind: e2e
        ref: "e2e/smoke.spec.ts#22) переключатель уроков: 3 пункта, aria-checked, pushState без перезагрузки"
        status: pass
    human_judgment: false
  - id: D2
    description: "Единый кодовый путь URL→swapLesson: выбор в меню (navigate+swapLesson) и popstate (назад/вперёд) дают согласованные URL/h1/прогон с нуля; document.title обновляется"
    requirement: DOCS-04
    verification:
      - kind: e2e
        ref: "e2e/smoke.spec.ts#24) popstate: назад/вперёд браузером переключают уроки тем же кодовым путём"
        status: pass
      - kind: unit
        ref: "src/run/url.test.ts#url: round-trip полного реестра (04-04, D-55)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Честный сброс D-59: история сессии/звена старого урока умирает при смене (график лосса пуст, история звена = стартовые константы)"
    requirement: DOCS-03
    verification:
      - kind: e2e
        ref: "e2e/smoke.spec.ts#23) смена урока = честный сброс (D-59)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Клавиатурный приоритет: открытое меню глотает → (индикатор шага не двигается), после Esc → исполняет шаг; существующие проверки 7–10 зелёные"
    verification:
      - kind: e2e
        ref: "e2e/smoke.spec.ts#25) клавиатурный приоритет: открытое меню глотает →"
        status: pass
      - kind: e2e
        ref: "e2e/smoke.spec.ts#7–10 (UX-02 клавиатура, без правок селекторов)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Визуальная достаточность меню: мятная точка-лидер, поверхность popover/radius 4/shadow-panel, max-width 320 + truncate, моно-мета JBM 12"
    verification: []
    human_judgment: true
    rationale: "Автоматические ассерты покрывают семантику (aria/тексты/URL), но не эстетику surfaces/типографику — визуальная приёмка владельцем в UAT фазы (прецедент 04-03 D2)"

# Metrics
duration: 45min
completed: 2026-11-24
status: complete
---

# Phase 04 Plan 04: Переключатель уроков Summary

**Переключатель уроков в шапке (kit DropdownMenu, D-57/D-58/D-59): выбор в меню и кнопки браузера идут одним кодовым путём URL→swapLesson (wouter navigate + useLocation-подписка), смена урока — честный сброс без подтверждений, клавиатурный приоритет виджета над глобальным шагом; e2e 25/25 двойным прогоном бит-идентичны.**

## Performance

- **Duration:** ~45 min (2026-11-24, чтение контекста + исполнение; ledger 06:38Z → 06:48Z)
- **Tasks:** 2 of 2
- **Files modified:** 12 (1 создан, 11 правлены; +348/−6 строк)
- **Гейты:** pnpm test 197/197 · pnpm lint 0 errors (warnings — baseline) · pnpm build ✓ · pnpm e2e 25/25 ×2 бит-идентичны (baseline hash 24ea7c06ec13efa4…)

## Accomplishments

- **LessonMenu (D-57):** kit DropdownMenu + RadioGroup — пункты из LESSON_CATALOG реестра (имя Body 16/400 + моно-мета формы JBM 12), маркер ТОЛЬКО текущего урока — мятная точка-лидер (::after в индикатор-боксе radix, глиф кита скрыт) + aria-checked; галочек «завершён», подсветок «рекомендуемый», disabled и подтверждений нет (D-58/D-59); триггер — kit Button quiet/default, глиф unfold_more 20px color outline, aria-label «Выбор урока», testid lesson-menu-trigger; контент — popover/radius 4 (rounded-md = --radius)/shadow-panel/max-width 320 + truncate.
- **Единый кодовый путь URL→swapLesson:** выбор пункта = navigate(toPath(slug)) из wouter (pushState + внутренняя синхронизация роутера; прямой history.pushState в UI не используется) + run.swapLesson(slug) — экран мгновенно в шаг 0; popstate = useLocation-подписка App → parsePath (кламп, никогда не бросает) → swapLesson при рассинхроне id — URL источник истины (D-55), двойной swap не создаётся.
- **document.title:** эффект на титуле живого прогона — «имя урока — Backprop без магии» (RU-first из данных спека); h1 — тот же реактивный срез (r.scenario.title): перерисовка гарантирована даже при совпадающих срезах шага.
- **Клавиатурный приоритет (UI-SPEC):** guard в глобальном keydown-слушателе шага (StepControls) — event.target внутри [role=menu]/[role=tablist] → шаг не исполняется (T-04-12); вне виджетов — как сегодня (проверки 7–10 зелёные без правок).
- **Шов 04-01 потреблён без правок:** run.ts/useRunSlice.ts не менялись — фасад swapLesson/getRun/subscribeRun использован как есть.
- **url.test.ts:** round-trip инвариант полного реестра — toPath(parsePath(/slug)) === /slug для всех слагов уроков + интерим-дефолт замыкает легаси-путь (компаньон-инвариант 04-01 уже покрывал 5 записей слаг↔спек).
- **e2e 22–25:** меню (3 пункта, мета, aria-checked, без галочек/disabled, pushState-без-reload window-маркером, title/«н/д»), честный сброс D-59 (лосс-точки/история звена умирают), popstate назад/вперёд, клавиатура; существующие 21 проверка без правок селекторов; двойной прогон бит-идентичен.

## Task Commits

Each task was committed atomically (gates green per commit):

1. **Task 1: LessonMenu + хедер App + document.title + popstate + клавиатурный guard** — `51486e4` (feat), поправка меты форм — `8a7b833` (fix)
2. **Task 2: e2e переключения** — `2bce01d` (test)

## Decisions Made

- **Guard рассинхрона в подписке App** (activeScenario().id !== lesson): план предписывал и «navigate+swapLesson» в меню, и «useLocation→parsePath→swapLesson» для popstate — без guard каждый выбор в меню создавал бы второй TrainingRun; с guard подписка — no-op после меню и единственный путь при popstate. Кодовых путей по-прежнему один: URL→parsePath→swapLesson.
- **shapeLabel в данных спека:** must_haves требуют «1-1-1»/«2-2-1»/«2-3-3-1» (D-53: вход-скрытый-выход), но линейные уроки однослойны ([1→1], [2→1]) — netShapeOf даёт «1-1»/«2-1» и метка не выводится механически; каноническая метка = данные спека (D-30), fallback netShapeOf для спеков без метки.
- **Меню в e2e по роли, не по имени:** radix жёстко вешает aria-labelledby триггера на контент меню — доступное имя = «Выбор урока»; aria-label=«Уроки» оставлен в разметке как фолбэк.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] LESSON_CATALOG в реестре**
- **Found during:** Task 1 (пункты меню)
- **Issue:** план требует «пункты = реестр уроков», но у реестра нет read-only API каталога (scenarioById внутренняя с 02-11; activateScenario мутирует глобальное состояние — в рендере нельзя)
- **Fix:** LESSON_CATALOG в registry.ts (LESSON_SLUGS.map → SCENARIOS) + баррел-экспорт; интерим neuron/xor в меню не попадают
- **Files modified:** src/run/scenario/registry.ts, src/run/scenario/index.ts
- **Verification:** pnpm test 197/197
- **Committed in:** 51486e4

**2. [Rule 3 - Blocking] Guard клавиатурного приоритета в StepControls.tsx**
- **Found during:** Task 1 (action 4)
- **Issue:** план предписывает guard «в существующем глобальном keydown-слушателе шага», но слушатель живёт в StepControls.tsx (не в files_modified плана)
- **Fix:** early-return по event.target.closest('[role="menu"], [role="tablist"]') в StepControls; App.tsx слушателя не содержит
- **Files modified:** src/ui/stepper/StepControls.tsx
- **Verification:** e2e 25 + 7–10 зелёные
- **Committed in:** 51486e4

**3. [Rule 3 - Blocking] Стили меню в index.css**
- **Found during:** Task 1 (точка-лидер)
- **Issue:** мятная точка-лидер требует CSS-доступа к внутренностям kit RadioItem (data-state индикатор-бокса radix) — утилити-классами на компоненте недостижимо; index.css не в files_modified
- **Fix:** блок .lesson-menu-item/.lesson-menu-name/.lesson-menu-meta (скрытие глифа-радио, ::after 8px primary, JBM 12/400)
- **Files modified:** src/index.css
- **Verification:** e2e 22 (мета/пункты), визуальная приёмка — UAT
- **Committed in:** 51486e4

**4. [Rule 1 - Bug] Канонические метки форм «1-1-1»/«2-2-1» не выводились из net**
- **Found during:** Task 2 (e2e 22)
- **Issue:** netShapeOf(урок 1) = «1-1» (урок 2 = «2-1») — не совпадает с must_have/UI-SPEC/D-53 «1-1-1»/«2-2-1»: линейные уроки однослойны, нейрон совпадает с выходом
- **Fix:** shapeLabel?: string в ScenarioModel, проставлен всем 3 урокам; LessonMenu — spec.shapeLabel ?? netShapeOf(spec)
- **Files modified:** src/run/scenario/types.ts, lesson1.ts, lesson2.ts, spiral.ts, src/ui/app/LessonMenu.tsx
- **Verification:** e2e 22 (меты «1-1-1»/«2-2-1»/«2-3-3-1»)
- **Committed in:** 8a7b833

---

**Total deviations:** 4 auto-fixed (2 blocking-скоуп файлов, 1 blocking-API, 1 bug-метки)
**Impact on plan:** Скоуп расширен на 5 файлов вне files_modified (registry/index.css/StepControls/types+спеки) — все продиктованы action-пунктами плана; семантического creep нет.

## Issues Encountered

- e2e 22/25 первоначально падали на локаторе getByRole('menu', { name: 'Уроки' }): radix жёстко вешает aria-labelledby триггера на контент — доступное имя меню = «Выбор урока»; локатор заменён на роль без имени (сам Fix в 2bce01d).
- lint no-underscore-dangle на window-маркере `__e2eSamePage` (замороженный allow — только `__run`): маркер переименован в `e2eSamePage`.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Готово для 04-05 (режимы «Примеров»: LessonsMenu не мешает; datasetMeta уже в спеках; LESSON_CATALOG доступен), 04-06 (удаление neuron/xor: LESSON_CATALOG не зависит от легаси-слагов; интерим-дефолт '/' показывает меню без отмеченного пункта до переворота DEFAULT_LESSON — учесть в e2e), 04-07.
- Блокеров нет. Замечание: вкладка tablist в guard уже предусмотрена (04-05 Tabs не потребует правки слушателя).

## Self-Check: PASSED

- Файлы: src/ui/app/LessonMenu.tsx существует; все key-files modified на диске (git diff e70a6c2..HEAD — 12 файлов)
- Коммиты 51486e4/8a7b833/2bce01d — предки HEAD (ledger e70a6c2, 3 коммита)
- Гейты финального состояния: pnpm test 197/197 · pnpm lint 0 errors · pnpm build ✓ · pnpm e2e 25/25 ×2 бит-идентичны; маркеры MENU-WIRED / GATES-UNTOUCHED / E2E-MENU выведены

---
*Phase: 04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20*
*Completed: 2026-11-24*
