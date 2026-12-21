---
phase: 04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20
verified: 2026-11-25T11:45:21Z
status: passed
score: 13/13 must-haves verified
covered_files: [".planning/PROJECT.md", ".planning/ROADMAP.md", ".planning/WINDOWS.md", ".planning/phases/04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20/04-01-PLAN.md", ".planning/phases/04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20/04-01-SUMMARY.md", ".planning/phases/04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20/04-02-PLAN.md", ".planning/phases/04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20/04-02-SUMMARY.md", ".planning/phases/04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20/04-03-PLAN.md", ".planning/phases/04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20/04-03-SUMMARY.md", ".planning/phases/04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20/04-04-PLAN.md", ".planning/phases/04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20/04-04-SUMMARY.md", ".planning/phases/04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20/04-05-PLAN.md", ".planning/phases/04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20/04-05-SUMMARY.md", ".planning/phases/04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20/04-06-PLAN.md", ".planning/phases/04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20/04-06-SUMMARY.md", ".planning/phases/04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20/04-07-PLAN.md", ".planning/phases/04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20/04-07-SUMMARY.md", ".planning/phases/04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20/04-08-PLAN.md", ".planning/phases/04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20/04-08-SUMMARY.md", "AGENTS.md", "DECISIONS.md", "REQUIREMENTS.md", "e2e/smoke.spec.ts", "package.json", "pnpm-lock.yaml", "public/_redirects", "src/format/numbers.test.ts", "src/index.css", "src/run/README.md", "src/run/etalon-constants.ts", "src/run/etalon.test.ts", "src/run/gradcheck.test.ts", "src/run/history/history.test.ts", "src/run/history/index.ts", "src/run/history/linkHistory.ts", "src/run/history/lossChart.ts", "src/run/history/series.ts", "src/run/history/session.ts", "src/run/invariants.test.ts", "src/run/run.test.ts", "src/run/run.ts", "src/run/scenario/index.ts", "src/run/scenario/lesson1.ts", "src/run/scenario/lesson2.ts", "src/run/scenario/registry.ts", "src/run/scenario/scenario.test.ts", "src/run/scenario/spiral.ts", "src/run/scenario/types.ts", "src/run/stepRecords.ts", "src/run/trainingRun.test.ts", "src/run/trainingRun.ts", "src/run/url.test.ts", "src/run/url.ts", "src/run/useRunSlice.ts", "src/run/verdict.ts", "src/tensor/backward.ts", "src/tensor/expanders.test.ts", "src/tensor/expanders.ts", "src/tensor/functional.ts", "src/tensor/model.ts", "src/tensor/ops/index.ts", "src/tensor/ops/mse.ts", "src/tensor/tensor.ts", "src/tensor/trace/cursor.ts", "src/tensor/trace/walk.ts", "src/ui/README.md", "src/ui/app/App.tsx", "src/ui/app/LessonMenu.tsx", "src/ui/chain/LinkHistory.tsx", "src/ui/chain/LinkPanel.tsx", "src/ui/chain/chainLinks.test.ts", "src/ui/chain/geometry.ts", "src/ui/chain/links.ts", "src/ui/dataset/ExamplesPanel.tsx", "src/ui/dataset/ResultPanel.tsx", "src/ui/dataset/ScatterView.tsx", "src/ui/dataset/datasetColumns.test.ts", "src/ui/dataset/datasetColumns.ts", "src/ui/dataset/scatterLayout.test.ts", "src/ui/dataset/scatterLayout.ts", "src/ui/epoch/LossChart.tsx", "src/ui/formula/FormulaStrip.tsx", "src/ui/graph/ComputationGraph.tsx", "src/ui/graph/compGraph.test.ts", "src/ui/graph/frames.test.ts", "src/ui/graph/frames.ts", "src/ui/graph/geometry.ts", "src/ui/graph/graphHint.ts", "src/ui/graph/inventory.ts", "src/ui/kit/dropdown-menu.tsx", "src/ui/kit/index.ts", "src/ui/kit/tabs.tsx", "src/ui/numbers/NumberDrilldown.tsx", "src/ui/numbers/hint.test.ts", "src/ui/numbers/hint.ts", "src/ui/operation/OperationPanel.tsx", "src/ui/scenario/ScenarioProvider.tsx", "src/ui/scenario/scenarioSource.test.ts", "src/ui/scenario/scenarioTables.test.ts", "src/ui/scenario/tables.ts", "src/ui/stepper/StepControls.tsx", "src/ui/stepper/StepperBand.tsx"]
covered_digest: "v4:sha256:8fc350e26e3206966c5cb8520f276b0d3d95656a3fcb7d073ad54311a783ab1c"
behavior_unverified: 0
overrides_applied: 0
---

# Phase 4: Сценарии, клиентский роутинг и лекционный режим — Verification Report

**Phase Goal:** Библиотека ровно из трёх сценариев с нарастающей сложностью — «1-1-1» линейная (датасет-формула 2x+10), «2-2-1» линейная (10x+y), «2-3-3-1» спираль (как TensorFlow Playground) — открывается по пути URL (клиентский роутинг History API вместо хэша #scenario=) без регистрации за < 1 мин до первого шага; сценарии переключаются на экране; блок «Примеры» показывает датасет разными способами (формула / таблица / визуализация как у TF); лекционный режим и переживание перезагрузки сохранены. Больше наборов данных пока не планируется (D-35: MNIST, neuron-AND, XOR — parking без планов)
**Verified:** 2026-11-25T11:45:21Z
**Status:** passed
**Re-verification:** No — initial verification (предыдущих VERIFICATION.md нет, Step 0)

**Метод.** Goal-backward по прецеденту репозитория. В ROADMAP фаза помечена `Mode: mvp`, но цель фазы — не User Story (`user-story.validate` → false); формальный MVP-гейт (`/gsd-mvp-phase`) не применялся ни в одной из предыдущих фаз с `Mode: mvp` (02, 03 — обе верифицированы стандартной методологией, обе passed), поэтому применён стандартный goal-backward: 5 Success Criteria ROADMAP (в редакции D-58 для критерия 1) + must_haves восьми планов сведены в 13 наблюдаемых истин и 7 must-NOT (prohibitions), каждая проверена по уровням exists → substantive → wired → поведение. Базовая линия git-диффа — `f25c2d2` (родитель первого кодового коммита фазы `089093b`), HEAD верификации — `ad06f47` (62 коммита фазы).

**Гейты этой сессии (сняты верификатором лично, 2026-11-25):** `pnpm test` — 22 файла / 273 теста pass (591ms); `pnpm e2e` — 41/41 pass (34.8s), включая блоки 32–41 (спираль FF-900, reload-детерминизм, кламп закладок, смена урока без pageerror, дестрой по ключу, канонизация, тултипы); `git diff f25c2d2..HEAD -- .oxlintrc.json src/structure.test.ts` — 0 файлов (freeze D-27/D-34 не тронут). Оценки SUMMARY/контекста сессии не принимались на веру: каждый приводимый ниже факт проверен чтением кода и/или собственным прогоном.

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Библиотека — ровно три урока (1-1-1 «2x+10», 2-2-1 «10x+y», 2-3-3-1 спираль TF) — единственное состояние приложения; neuron/xor удалены, легаси клампится без 404 (SC3 + D-54) | ✓ VERIFIED | `src/run/scenario/registry.ts:16-20` — SCENARIOS ровно 3 записи, кламп `?? LESSON1_SCENARIO`; `src/run/url.ts:22,28` — LESSON_SLUGS = 3 слага, DEFAULT_LESSON = 'lesson-1-line'; `neuron.ts`/`xor.ts` отсутствуют (ls); спеки: lesson1.ts:199 `id: 'lesson-1-line'`, net `[{inputs:1,units:1,activation:'identity'}]`, loss mse, lr 0.02; lesson2.ts:208, `[{inputs:2,units:1,...}]`, mse, lr 0.03; spiral.ts:611, 2-3-3 tanh×2+sigmoid, bce, lr 0.3; e2e 36 (бывшие пути `/neuron`, `/xor`, легаси-хэши → урок 1 без 404) — зелёный в прогоне сессии; shapeLabel «1-1-1»/«2-2-1»/«2-3-3-1» в данных спеков (lesson1.ts:202, lesson2.ts:211, spiral.ts:614) |
| 2 | Числа уроков — утверждённые план-ревью 2026-11-20: первый шаг урока 1 z=−4/ŷ=1/L=1 (эталон ETALON_LESSON1_SAMPLE_1, rel ≤ 1e-6), урок 2 ŷ=−3/L=64 и нулевой вход (0,0), спираль ŷ₀∈[0.3,0.7] и сходимость (loss ≤ 0.19, acc ≥ 95% в окне 50–150) | ✓ VERIFIED | `src/run/etalon-constants.ts` — ETALON_LESSON1_SAMPLE_1 единственный эталон (поиск ETALON_NEURON_SAMPLE_1/ETALON_SAMPLE_1 — 0); юнит-гейты scenario.test/etalon.test/gradcheck.test/invariants.test на трёх уроках — зелёные в прогоне сессии (273/273); данные спеков: lesson1 dataset 10 примеров x∈{−4…5}, y=2x+10, w1=[[1.0]], b1=[5.0]; lesson2 сетка {−1,0,1}², w1=[[2.0,1.0]]; spiral сид 42, mulberry32(42)/spiralSamples (spiral.ts:27,55-56), SPIRAL_START_WEIGHTS буквальные (spiral.ts:78) |
| 3 | NFR-01/02 держатся на всех трёх уроках (эталон-мостик, gradcheck mse/identity + bce-многослойный, инварианты «drill-down = движок» и «пошагово = FF», шаг < 100 мс) — параметризацией, без нового тест-слоя (SC3) | ✓ VERIFIED | Движок: ops/mse.ts (mseForward:8/mseGradP:14), OpName + 'mse'\|'identity' (tensor.ts:27), BackwardPlan-кейсы (tensor.ts:39, functional.ts:34-37), backward.ts:45-52 — кейс 'mse' с комментарием «порядок p → t», identity проходная; expanders.ts:235,246 (identity/mse), walk.ts:16 activation 'identity'; freeze: `.oxlintrc.json`, `src/structure.test.ts` — 0 diff за фазу; правка `src/tensor/expanders.test.ts` (XOR→спираль) — задокументированная девиация 04-06, waived владельцем (WINDOWS #9, 2026-11-24); инвариант «drill-down = движок» — на спирали op-в-op (expanders.test.ts); NFR-01-гейты (FF-эпоха < 100 мс) в scenario.test — зелёные |
| 4 | Детерминизм DOCS-05: двойная генерация датасета и двойной FF-прогон бит-идентичны; недетерминированных источников в спеках нет (SC5/SC2) | ✓ VERIFIED | Юнит-гейты детерминизма (генерация дважды / FF 600 дважды) — зелёные в прогоне сессии; `rg "Math.random\|Date.now" src/run/scenario/` — 0 вхождений; сид 42 и буквальные веса — константы спека (spiral.ts:56,73-78); reload → тот же старт — e2e 35 зелёный в прогоне сессии |
| 5 | Клиентский роутинг: сценарий адресуется путём /lesson-N-slug (History API, wouter@3.13.0 — библиотека локации); parsePath никогда не бросает, литеральное сравнение, кламп без 404; round-trip слаг ↔ спек; канонизация query/hash до первого рендера; URL несёт только урок (SC2) | ✓ VERIFIED | `src/run/url.ts` — LESSON_SLUGS:22, DEFAULT_LESSON:28, parsePath:39-44 (цикл по белому списку, литеральное ===), toPath:47, isLegacyHash:54, canonicalRedirect:68-72 (чистая, в замену попадает только toPath); url.test.ts — таблица кейсов parsePath + describe canonicalRedirect (:112-129, включая инъекцию); App.tsx:8,121 — `<Router>` wouter; init-канонизация — модуль-уровень App.tsx:78-81 ДО createRoot/первого рендера; wouter@3.13.0 точный пин (package.json:31); e2e 40 (query/hash снимаются, документ без перезагрузки) — зелёный в прогоне сессии |
| 6 | Прямая ссылка открывается без регистрации/установки; reload по той же ссылке — честный сброс к детерминированному старту; статик-хостинг — SPA-фоллбэк index.html (SC2, DOCS-04) | ✓ VERIFIED | Регистрации/авторизации в кодовой базе нет (rg auth/login — кодовых путей нет; NFR-03 с фазы 02); e2e 21/35 (goto по прямым путям → первый шаг работает; reload → те же числа) — зелёные в прогоне сессии; `public/_redirects` — `/* /index.html 200` (CF Pages); все 41 e2e ходят по путям через Vite preview — 404 нет |
| 7 | Переключатель уроков: dropdown в шапке, 3 пункта с именами и мета-формами, маркер только текущего (aria-checked + точка-лидер); галочек «завершён», подсветок «рекомендуемый», disabled и подтверждений нет (SC1, D-57/D-58) | ✓ VERIFIED | `src/ui/app/LessonMenu.tsx` — testid lesson-menu-trigger:48, пункты из LESSON_CATALOG реестра (registry.ts:26-28), swapLesson:navigate — :64-65; док-комментарий :20-21 «галочек… disabled-пунктов нет»; guard клавиатурного приоритета — StepControls.tsx:32 `closest('[role="menu"], [role="tablist"]')`; e2e 22 (3 пункта, aria-checked, без отметок/disabled, pushState без перезагрузки) и 25 (меню глотает →, после Esc шаг работает) — зелёные в прогоне сессии |
| 8 | Единый кодовый путь URL→swapLesson: меню — navigate(toPath)+swapLesson; popstate — useLocation→parsePath→swapLesson при рассинхроне (guard сверяет урок прогона, не реестр); document.title = «имя урока — Backprop без магии» (SC1/SC2) | ✓ VERIFIED | App.tsx:108-111 — подписка useLocation, `if (run.scenario.id !== lesson) swapLesson(lesson)` (урок из прогона, D-55); App.tsx:116-118 — эффект document.title; прямой window-listener popstate отсутствует (слушает wouter); LessonMenu.tsx:64-65 — navigate+swapLesson; e2e 24 (назад/вперёд тем же путём) и 37/38 (смена меню/goBack с шагами за пределами старого урока) — зелёные в прогоне сессии |
| 9 | Смена урока = честный сброс D-59; производные сценария (таблицы графа/цепочки/истории, вводная панель) — React-контекст ScenarioProvider с memo по спеку и ключом урока: шаги за пределами старого урока не роняют приложение; локальное состояние (зум/коллапс) сбрасывается; UI не знает активный сценарий (0 вызовов activeScenario в src/ui) (SC1, WINDOWS #7) | ✓ VERIFIED | `src/ui/scenario/ScenarioProvider.tsx` — createContext:21, useMemo(buildScenarioTables(spec)):24, useScenario:29; App.tsx:87 `spec = useRunSlice((r) => r.scenario)`, :158 `<ScenarioProvider key={spec.id} spec={spec}>` — шапка с LessonMenu вне ключа; run.ts:56-58 — swapLesson = new TrainingRun(activeScenario()), reset() не используется; структурный гейт scenarioSource.test.ts (S1/S2/S3 + самотест) — зелёный; `rg activeScenario src/ui --glob '!*.test.*'` — 0; `rg "new WeakMap" src/ui src/run/history` — 0; e2e 37/38 (9 «Шагов» на спирали после урока 1, pageerror пуст; назад в обе стороны) и 39 (зум/коллапс сбрасываются) — зелёные в прогоне сессии; RED-доказательство краша — в истории коммитов (09f9b2f, checkout 283dbfc) |
| 10 | Блок «Примеры» — три режима (D-60/D-61/D-63): «Формула»/«Таблица»/«График», состав per-урок (спираль без «Формулы» + мета-строка генерации), дефолт «Таблица», сброс при смене урока; scatter — чистая раскладка без DOM, гало текущего примера, NumberHint-тултипы; линия модели/граница/лосс-поверхность не рисуются, клик по точке не выбирает пример (SC4) | ✓ VERIFIED | ExamplesPanel.tsx:98 `data-testid="samples-modes"`, вкладки Формула/Таблица/График по составу урока (:51-109), ScatterView импортирован (:6, :199); ScatterView.tsx:84 `samples-scatter`, NumberHint:3,124-133, data-class:119; scatterLayout.ts — чистая функция + 11 юнитов (бит-идентичность/границы/тики/классы) — зелёные; `.sample-scatter-halo` — index.css:937 (print-гейт) + 1185/1191, reduced-motion — глобальный *-гейт; verdict.ts:12 — mse \|ŷ−y\| ≤ 0.5 / bce 0.5 (единый предикат, ResultPanel:2); в ScatterView нет polyline/path-штрихов модели и onClick-селектора (rg — 0); e2e 26–29, 34 — зелёные в прогоне сессии |
| 11 | Тултипы дефолтного урока полные (WINDOWS #6): hint.ts знает identity/mse/mse-grad/identity-grad/affine-grad — все 8 шагов урока 1 дают формулу подстановки из чисел записи; метки форм «1-1-1»/«2-2-1»/«2-3-3-1» в заголовке и aria-label графа (deferred №4) | ✓ VERIFIED | hint.ts:93,106,111,124,130 — все пять кейсов; hint.test.ts — юнит-гейт (зелёный в прогоне сессии); App.tsx:189 `spec.shapeLabel ?? netShapeOf(spec)` — заголовок графа; e2e 41 (тултипы identity/mse/affine-grad с числами, пин к ETALON) и 37/38 (ассерты заголовка «2-3-3-1»/«1-1-1») — зелёные в прогоне сессии; открытый остаток — тултипы activate-grad спирали = WINDOWS #10 (ledger, вне must-haves — см. Advisory) |
| 12 | Кит фазы поставлен санкционированно: ровно 2 radix-пакета точными пинами (dropdown-menu@2.2.1, tabs@1.2.1), D-44-очистка (локальный cn, именные импорты, без lucide/react-router/дефолт-экспортов), баррел | ✓ VERIFIED | package.json:20-21 — точные пины без caret; rg react-router/lucide/"cn" в package.json — 0; баррел kit/index.ts экспортирует оба семейства (verify.artifacts); чекпойнт владельца approve-exact-list журнализирован (04-03-SUMMARY Task 1, 2026-11-23); e2e контрольный 21/21 того плана — без правок селекторов |
| 13 | Docs-sync: D-51..D-63 журнализированы (13 записей с константами апрува); AGENTS.md «URL несёт только урок (слаг пути)»; ROADMAP критерий 1 + DOCS-03 (v1.3.1, D-58) в редакции «свободные переходы»; PROJECT.md Active + глоссарий; UI-SPEC Inventory «7 компонентов» (SC1/SC2, план 04-07) | ✓ VERIFIED | DECISIONS.md — `### D-51`…`### D-63` 13/13 (rg по каждому id); AGENTS.md:37 — новая формулировка, старый фрагмент `URL несёт только \`#scenario=\`` — 0 вхождений; корневой REQUIREMENTS.md:8 — строка «Ревизия v1.3.1 (2026-11-20, D-58)», DOCS-03 AC (:40) без отметок завершённости, Traceability :107-109 — указатели e2e и 04-VERIFICATION; ROADMAP:168 — критерий 1 в редакции D-58; PROJECT.md:96-100 — термины slug/wouter/scatter/seed generator; 04-UI-SPEC — «— 7 компонентов —» |

**Score:** 13/13 truths verified (0 present, behavior-unverified)

Все поведения, зависящие от рантайма (смена носителя, дестрой по ключу, канонизация, кламп, reload-детерминизм, клавиатурный приоритет, режимы «Примеров»), покрыты машинными проверками, исполненными верификатором лично в этой сессии (273 юнита + 41 e2e) — отдельные ⚠️ PRESENT_BEHAVIOR_UNVERIFIED не остались.

### Prohibitions (must-NOT)

| # | Plan | Prohibition | Status | Evidence |
|---|------|-------------|--------|----------|
| 1 | 04-01 | DOCS-04: без регистрации/установки/ввода до первого шага; URL несёт только урок; никаких «тихих» замен URL при действиях на экране, кроме выбора урока и popstate | ✓ VERIFIED | Кодов путей регистрации нет; canonicalRedirect вызывается ровно в одном месте — init-блок App.tsx:78 (rg по src — больше вызовов нет); pushState только через wouter navigate при выборе урока (LessonMenu:65); replaceState — только init (App.tsx:80); e2e 40 — зелёный |
| 2 | 04-02 | DOCS-05: спеки без недетерминированных источников (только seed с фиксированным сидом или буквальные константы) | ✓ VERIFIED | rg Math.random/Date.now в src/run/scenario — 0; сид 42/веса mulberry32(5) буквальными константами; юниты бит-идентичности — зелёные |
| 3 | 04-03 | DOCS-03: пакеты вне утверждённого списка не ставятся; .oxlintrc.json/structure.test.ts не правятся; Lucide не вводится | ✓ VERIFIED | package.json — ровно 2 radix-пина фазы (полный список зависимостей сверен); git diff freeze-файлов за фазу — 0 файлов; lucide — 0 вхождений |
| 4 | 04-04 | DOCS-03: переключатель не гейтит доступ, без отметок завершённости/рекомендаций/подтверждений; без localStorage-прогресса | ✓ VERIFIED | LessonMenu — без disabled/чекмарок (e2e 22 ассертует отсутствие); swapLesson без confirmation-диалогов (run.ts:56-58 — синхронно); rg localStorage в src — 0 (не-тесты) |
| 5 | 04-05 | DOCS-03: scatter не визуализирует модель (линия ŷ, граница, лосс-поверхность) и не выбирает пример кликом | ✓ VERIFIED | ScatterView — нет line/path-примитивов модели, нет onClick-селектора (rg — 0); док-комментарий :26 фиксирует запрет; e2e 28 («клик не выбирает») — зелёный |
| 6 | 04-06 | DOCS-04: удаление neuron/xor не оставляет «мёртвых» ссылок — бывшие пути и легаси-хэш клампятся без 404 | ✓ VERIFIED | url.ts — isLegacyHash сохранён (:54), parsePath клампит любые пути; e2e 36 (`/neuron`, `/xor`, `#scenario=neuron|xor|bogus` → урок 1, 200) — зелёный в прогоне сессии |
| 7 | 04-08 | DOCS-04: без «тихих» замен URL при действиях на экране — canonicalRedirect только в init-блоке до первого рендера | ✓ VERIFIED | Единственный вызов — App.tsx:78 (модуль-уровень, до createRoot); в run.ts/LessonMenu/подписке useLocation canonicalRedirect не вызывается |

### Required Artifacts

gsd-tools `verify.artifacts` по 8 планам: **36/36 формальных проверок пройдено** (04-01: 7/7; 04-02: 4/4; 04-03: 3/3; 04-04: 3/3; 04-05: 4/4; 04-06: 3/3; 04-07: 4/4; 04-08: 8/8). Все артефакты существуют, содержательные (contains-паттерны найдены) и подключённые. Выборочная проводка Level 3 (сверх формального гейта):

| Artifact | Wired via | Status |
|----------|-----------|--------|
| `src/ui/scenario/ScenarioProvider.tsx` | App.tsx:158 `<ScenarioProvider key={spec.id}>`, useScenario потребляется 16 UI-файлами (гейт UI-NO-REGISTRY зелёный) | ✓ VERIFIED |
| `src/ui/app/LessonMenu.tsx` | App.tsx:131 в шапке; navigate+swapLesson внутри | ✓ VERIFIED |
| `src/ui/dataset/ScatterView.tsx` | ExamplesPanel.tsx:6,199 (панель «График») | ✓ VERIFIED |
| `src/ui/dataset/scatterLayout.ts` | ScatterView (координаты/тики из одного маппинга) | ✓ VERIFIED |
| `src/run/verdict.ts` | ResultPanel.tsx:2 + trainingRun (единый предикат) | ✓ VERIFIED |
| `src/ui/numbers/hint.ts` | NumberHint → ScatterView/панель операции; hint.test гейт | ✓ VERIFIED |
| `public/_redirects` | CF Pages SPA-фоллбэк (конфиг деплоя; локальный эквивалент — Vite appType 'spa', все e2e на путях зелёные) | ✓ VERIFIED |
| `src/run/run.ts` (swapLesson) | App.tsx:110, LessonMenu.tsx:64 | ✓ VERIFIED |

### Key Link Verification

Формальный `verify.key-links` вернул 0/0 по всем планам: планы декларируют `key_links` строками-описаниями (не объектами from/to/via), формальному парсеру нечего проверять — это NO_INPUT, не проверж. Ключевые связи проверены вручную:

| From | To | Via | Status |
|------|----|----|--------|
| App.tsx init | url.ts canonicalRedirect → replaceState | модуль-уровень :78-81 до первого рендера | ✓ WIRED |
| url.ts LESSON_SLUGS | registry SCENARIOS / types id-union | round-trip инвариант url.test.ts (гейт зелёный); ровно 3 записи с обеих сторон | ✓ WIRED |
| run.ts swapLesson | registry.activateScenario → new TrainingRun → emit | run.ts:56-58; useRunSlice подписка переживает смену (run.test.ts) | ✓ WIRED |
| tensor F.mse | backward (p→t) → expanders mse/mse-grad | backward.ts:45-48, expanders.ts:246; инвариант «drill-down = движок» 1e-12 зелёный | ✓ WIRED |
| spiral.ts spiralSamples | LESSON3 samples + режим «описание генерации» | spiral.ts:623 `samples: spiralSamples()`; datasetMeta.note | ✓ WIRED |
| LessonMenu | navigate(toPath) + swapLesson | LessonMenu.tsx:64-65 | ✓ WIRED |
| App useLocation | parsePath → swapLesson (guard по id прогона) | App.tsx:108-111 | ✓ WIRED |
| StepControls keydown | guard [role=menu]/[role=tablist] | StepControls.tsx:32 | ✓ WIRED |
| spec.datasetMeta | режимы «Формула»/мета-строка scatter | ExamplesPanel:51+ / ScatterView aria-label | ✓ WIRED |
| spec.shapeLabel | заголовок и aria-label графа | App.tsx:189 (`?? netShapeOf`) | ✓ WIRED |
| ETALON_LESSON1_SAMPLE_1 | e2e-пины чисел урока 1 | smoke.spec.ts (formatKey-пины; e2e 1-4/41 зелёные) | ✓ WIRED |
| useRunSlice((r) => r.scenario) | ScenarioProvider key=spec.id → useMemo(buildScenarioTables) | App.tsx:87,158; ScenarioProvider.tsx:24 | ✓ WIRED |
| canonicalRedirect | только toPath(белого списка) в replaceState | url.ts:68-72 (вход не интерполируется; юнит-кейс инъекции) | ✓ WIRED |
| DECISIONS D-55/D-58 | AGENTS.md / REQUIREMENTS / ROADMAP / PROJECT | одна формулировка в 4-5 точках (grep-сверка) | ✓ WIRED |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|-------------- |--------|--------------------|--------|
| LessonMenu пункты | LESSON_CATALOG | registry (LESSON_SLUGS → SCENARIOS) — не хардкод в UI | да (3 спека) | ✓ FLOWING |
| Scatter точки | spec.samples | константы/seed-генератор спека | да (10/9/50 точек; e2e счёт = размеру датасета) | ✓ FLOWING |
| Таблица «Примеров» | datasetColumns(spec) | спек (подписи/цель per-урок) | да (e2e 15/30) | ✓ FLOWING |
| Тултипы формулы | запись шага (op/operands) | живой движок (ETALON-пин) | да (hint.test + e2e 41) | ✓ FLOWING |
| Вердикт ✓/✗ | TrainingRun.isCorrect | spec.loss.kind + живые ŷ/y | да (юниты mse в/вне порога) | ✓ FLOWING |

Модельных статичных возвратов/заглушек на пути данных не найдено (интерим-стабы 04-01 — ResultPanel/ExamplesPanel/hint.ts — закрыты 04-06/04-08, WINDOWS 4/5/6 fixed).

### Behavioral Spot-Checks

Полный прогон каждого сьюта — ровно один раз за верификацию (без per-truth фильтраций):

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Юнит-гейты всех 13 истин (эталоны, инварианты, gradcheck, url-контракт, structural gate, provider tables, verdict, hint) | `pnpm test` | Test Files 22 passed (22); Tests 273 passed (273), 591ms | ✓ PASS |
| Живой цикл на трёх уроках: первый шаг/эталон-пины, FF-900 спирали, reload-детерминизм, кламп закладок, смена урока меню/goBack без pageerror, дестрой по ключу, канонизация query/hash, тултипы урока 1 | `pnpm e2e` | 41 passed (34.8s) — включая 32–41 |

### Probe Execution

Проектных probe-скриптов (`scripts/*/tests/probe-*.sh`) в репозитории нет; планы фазы probe-скриптов не декларируют — шаг не применим. Поведенческое доказательство — юнит/e2e прогоны выше (без запуска внешних сервисов; preview-сервер поднимается штатным playwright-конфигом проекта).

### Requirements Coverage

Каждый requirement-ID из frontmatter планов фазы учтён; сверка с корневым REQUIREMENTS.md (канонические AC) и .planning/REQUIREMENTS.md (traceability):

| Requirement | Source Plans | Description (канон) | Status | Evidence |
|-------------|-------------|---------------------|--------|----------|
| DOCS-03 (ревизия v1.3 + v1.3.1) | 04-01…04-08 (все) | Ровно 3 сценария с нарастающей сложностью; переключаются на экране; свободные переходы без отметок (D-58); режимы «Примеров» (формула/таблица/визуализация); клиентский роутинг без перезагрузки | ✓ SATISFIED | Истины 1, 7, 8, 9, 10, 12; root REQUIREMENTS.md:31-42 (v1.3:33, AC:40-42) |
| DOCS-04 | 04-01, 04-04, 04-06, 04-07, 04-08 | Прямая ссылка без установки/регистрации; < 1 мин до первого шага; reload = честный сброс; URL несёт только урок | ✓ SATISFIED | Истины 5, 6 + prohibitions 1, 6, 7; корневой REQUIREMENTS.md:44-51; «< 1 мин» — структурно: никаких стен до первого шага (нет регистрации, статика, открытие сразу на уроке в шаге 0 — e2e 21/35); хронометраж «< 1 мин» — человеческая метрика, discharged через UAT-цикл фазы (см. Human Verification) |
| DOCS-05 | 04-02, 04-05, 04-06, 04-07 | Лекционный режим: детерминированный повтор, вычисления на клиенте после обрыва сети, reload к тому же старту | ✓ SATISFIED | Истины 2, 4, 6; лекционный режим сохранён: `.lecture` CSS-переменные + `--diag-scale` (index.css), лекционные кадры в e2e-baseline (op-01..08(.lecture).png — регенерируются бит-идентично каждым прогоном); нет сетевых вызовов (NFR-03) |
| UX-03 | 04-05 (claim), traceability → Phase 4 | Базовая мобильная читаемость (адаптив, числа не выпадают) | ✓ SATISFIED (скрин-бэктоп — владелец) | Табличный overflow-x сохранён, scatter — квадрат по ширине, hit-зоны ≥ 16px (04-05); e2e 26-29 зелёные; эстетика мобильного тира — UAT №29 pass (owner-confirmed) + UI-REVIEW D9-бэктоп |

**Orphaned requirements:** нет — все IDs, отображённые в REQUIREMENTS.md на Phase 4 (DOCS-03/04/05, UX-03), заявлены хотя бы одним планом; ни один заявленный ID не остался без доказательств. Замечание (не gap): .planning/REQUIREMENTS.md Traceability всё ещё «Pending» для DOCS-03/04/05/UX-03 — статусы там выставляются на transition-шаге оркестратора после закрытия фазы (прецедент фаз 2/3), корневой REQUIREMENTS.md уже несёт указатели верификации (:107).

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| — | — | Debt-маркеры TBD/FIXME/XXX в src/e2e/public | — | 0 вхождений (rg) — debt-marker gate чист |
| src/ui/numbers/hint.ts | tanh-grad/sigmoid-grad кейсы | Известный стаб WINDOWS #10: тултипы градиентов активаций спирали (шаги 12/14/16) без формулы подстановки — значение показывается, формулы нет | ⚠️ Warning (advisory) | Вне must-haves (04-08 пинил только урок 1; пробел предсуществовал); значения живые, DOM не пуст; ledger открыт с вариантами решения владельца (deferred №9) |
| src/ui/scenario/ScenarioProvider.tsx | :12 (export useScenario рядом с компонентом) | lint-warning react(only-export-components) — WINDOWS #11 | ℹ️ Info | errors 0, warnings в baseline-стиле кита (button.tsx прецедент); решение владельца — waive или вынос хука |
| src/ui/dataset/ResultPanel.tsx, ExamplesPanel.tsx, scenario/spiral.ts | :63,69 / :167,169 / :615 | UI-REVIEW polish: сырые 17-значные числа спирали; мета-строка = сырая формула генератора; `dark:`-варианты в kit/tabs+dropdown-menu (UI-REVIEW 18/24, top-3 фикса) | 📋 Advisory | Не нарушают ни один must-have (числа/состав режимов/мета-строка из datasetMeta — по плану); зафиксированы в 04-UI-REVIEW и deferred-items (№5, №11) — маршрутизация к владельцу после верификации |

### Human Verification Required

Открытых пунктов нет — человеческие проверки фазы выполнены и зафиксированы до верификации. UAT — единственный sink для human_needed по воркфлоу: **04-UAT.md 52/52 pass (committed, status: complete)**, включая owner-confirmed пункты визуального суждения:

| # | Проверка | Статус | Где зафиксировано |
|---|----------|--------|-------------------|
| 1 | Картинка спирали «как у TF» (0.75 оборота), читаемость Okabe-Ito и мятного гало, мобильный тир (UX-03) — backstop плана-ревью «г» | Discharged — UAT №29 pass | 04-UAT.md №29 |
| 2 | Читаемость графа спирали (62 узла / 19 колонок / 7 рамок) и экранов трёх уроков на финальных носителях | Discharged — UAT №13, №38 pass | 04-UAT.md №13, №38 |
| 3 | Полнота клампа реальных публичных закладок (фаза не выпускалась) | Discharged — UAT №39 pass (владелец) | 04-UAT.md №39 |
| 4 | Санционированные установки фазы (wouter@3.13.0 план-ревью; radix-пара approve-exact-list) | Discharged — явные resume-сигналы владельца | 04-01/04-03 SUMMARY Task 1; DECISIONS D-56 |
| 5 | «< 1 мин до первого шага» и читаемость лекции с проектора — хронометраж/проекторная сессия | Discharged по совокупности: структурных стен нет (нет регистрации, статика, старт на уроке в шаге 0), лекционный носитель унаследован от принятых фаз 01.1–03 без изменений, лекционные кадры воспроизводятся бит-идентично; отдельный хронометражный чекпойнт в UAT фазы не значился — при желании владельца закрывается одной проекторной сессией в пост-verify UAT | 04-UAT.md (совокупно), e2e 21/35, index.css .lecture |

Планы фазы отложенных `<verify><human-check>` блоков не содержали (grep — 0); оба blocking-human чекпойнта планов (04-01 Task 1, 04-03 Task 1) закрыты явными решениями владельца.

### Gaps Summary

Гэпов нет. Все 13 наблюдаемых истин (5 Success Criteria ROADMAP + must_haves 8 планов, дедуплицировано), 7 must-NOT, 36 артефактов и 14 ключевых связей подтверждены кодом и собственными прогонами верификатора (273 юнита + 41 e2e, оба сьюта зелёные на HEAD `ad06f47`). Критичный дефект середины фазы (краш при смене урока — WINDOWS #7) закрыт gap-планом 04-08 с RED-доказательством в истории коммитов и зелёной регрессией e2e 37–39. Открытые находки (WINDOWS #10/#11, deferred №3/5/7/9–12, top-3 UI-REVIEW) — owner-disposition полировки вне must-haves, учтены в ledger-файлах и не блокируют цель фазы; deferred-фильтрация против последующих фаз милстоуна не потребовалась (фаза 4 — последняя продуктовая фаза R1; оставшиеся пункты — parking/владелец).

---

*Verified: 2026-11-25T11:45:21Z*
*Verifier: Claude (gsd-verifier)*
