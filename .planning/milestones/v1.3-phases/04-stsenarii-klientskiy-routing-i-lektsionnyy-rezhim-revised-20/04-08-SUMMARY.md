---
phase: 04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20
plan: "08"
subsystem: scenario
tags: [gap-closure, windows, react-context, module-state, routing, canonical-url, tooltips, pageerror, e2e-regression]

# Dependency graph
requires:
  - phase: 04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20
    provides: "04-04: LessonMenu + popstate (D-59); 04-06: три урока, DEFAULT_LESSON, ETALON_LESSON1_SAMPLE_1; 04-05: scatter/режимы; 03-05: зум графа; 2.1: рамки-нейроны (D-36)"
  - phase: 02
    provides: "D-30 ScenarioModel (таблицы собираются из spec.render); прецедент структурного гейта src/structure.test.ts (R1/R2/R4)"
provides:
  - Производные урока (таблицы графа/рамок/цепочки/подсказок/вводная панель) — React-контекст ScenarioProvider с useMemo по спеку прогона, смонтированный с key=spec.id; смена урока = стандартный реактовский дестрой (решение владельца 2026-11-24; WINDOWS #7 fixed)
  - UI читает урок только из прогона/контекста: 0 вызовов activeScenario() в src/ui (было 25 в 16 файлах), 0 модульных таблиц/мемо по спеку; src/run/history тоже без реестра (гейт S1)
  - canonicalRedirect(pathname, search, hash) — чистая функция url.ts; query/hash снимаются replaceState до первого рендера, URL несёт только урок (WINDOWS #8 fixed; DOCS-04)
  - Метки форм D-53 «1-1-1»/«2-2-1»/«2-3-3-1» в заголовке и aria-label графа (spec.shapeLabel ?? netShapeOf; deferred №4)
  - Тултипы урока 1 с формулой подстановки для identity/mse/mse-grad/identity-grad/affine-grad (WINDOWS #6 fixed)
  - e2e 37–41: смена урока меню/«назад» под слушателем pageerror с шагами за пределами старого урока; дестрой локального состояния (зум/коллапс); канонизация без перезагрузки; тултип урока 1; 41/41 ×2 бит-идентичны (hash 3cd45baf413a3eb6)
  - Структурный гейт src/ui/scenario/scenarioSource.test.ts (S1/S2 + самотест сканера); buildScenarioTables + юнит-инварианты таблиц на трёх уроках (scenarioTables.test.ts)
affects: [04-07, verify-work]

# Actuals (#2632) — pairs with the plan's `estimate` (45000 tokens, medium confidence)
actuals:
  tokens: 60141 # chars/4 по diff (240563 символа / 42 файла / 12 коммитов)
  tasks: 3
  commits: 12 # MEASURED: git rev-list --count 283dbfc..HEAD (до коммита SUMMARY)

plan_head_before: 283dbfc5edff2a4e4a714c35bbc0047c5431e7c1
plan_head_after: c6fd48f7bd8ee48c755934a3e6f2f6101c645bce

# Tech tracking
tech-stack:
  added: [] # 0 новых пакетов (T-04-SC): createContext/useMemo/useContext — встроенный React
  patterns:
    - "Время жизни производных = время жизни урока: провайдер с key=spec.id — смена урока размонтирует поддерево (таблицы и локальное состояние уничтожаются реактом), модульных кэшей по спеку нет"
    - "UI-слой не знает активный сценарий (машинное правило): урок — только из прогона useRunSlice((r) => r.scenario) или из контекста useScenario(); реестр вызывает только swapLesson"
    - "Канонизация URL — чистая функция без DOM (canonicalRedirect → toPath whitelist) + replaceState только в init-блоке до первого рендера (T-04-16: вход URL не отражается)"
    - "e2e-краш-детектор: trackPageErrors — слушатель page.on('pageerror') с ассертом пустоты в конце сценария (краш размонтирует корень React — без слушателя тест падал бы таймаутом без причины)"
    - "Канонизация доказывается без перезагрузки: framenavigated + performance.getEntriesByType('navigation').length === 1 (replaceState тем же документом, не redirect)"

key-files:
  created:
    - src/ui/scenario/ScenarioProvider.tsx
    - src/ui/scenario/tables.ts
    - src/ui/scenario/scenarioTables.test.ts
    - src/ui/scenario/scenarioSource.test.ts
    - src/ui/numbers/hint.test.ts
  modified:
    - src/ui/app/App.tsx
    - src/ui/graph/ComputationGraph.tsx
    - src/ui/graph/inventory.ts
    - src/ui/graph/frames.ts
    - src/ui/graph/graphHint.ts
    - src/ui/chain/geometry.ts
    - src/ui/chain/links.ts
    - src/ui/chain/LinkPanel.tsx
    - src/ui/chain/LinkHistory.tsx
    - src/ui/formula/FormulaStrip.tsx
    - src/ui/numbers/hint.ts
    - src/ui/numbers/NumberDrilldown.tsx
    - src/ui/operation/OperationPanel.tsx
    - src/ui/stepper/StepperBand.tsx
    - src/ui/epoch/LossChart.tsx
    - src/ui/dataset/ExamplesPanel.tsx
    - src/ui/dataset/ResultPanel.tsx
    - src/ui/dataset/ScatterView.tsx
    - src/ui/app/LessonMenu.tsx
    - src/run/trainingRun.ts
    - src/run/history/series.ts
    - src/run/history/session.ts
    - src/run/history/linkHistory.ts
    - src/run/history/lossChart.ts
    - src/run/history/index.ts
    - src/run/url.ts
    - src/run/url.test.ts
    - src/run/run.ts
    - src/run/README.md
    - src/ui/README.md
    - e2e/smoke.spec.ts
  deleted:
    - src/ui/chain/symbols.ts

key-decisions:
  - "Механизм производных — контекст/стейт React с мемоизацией и дестроем по ключу урока (решение владельца 2026-11-24, развилка «а» чекпойнта плана): рекомендация планировщика (модульный WeakMap-мемо по спеку) отклонена"
  - "Гейт «UI без реестра» — отдельный src/ui/scenario/scenarioSource.test.ts (развилка «б»); замороженный src/structure.test.ts не редактировался; после ревизии гейт усилен слоем src/run/history (S1) — закрыта брешь S2 «явный вызов с activeScenario() внутри модульной таблицы»"
  - "src/ui/chain/symbols.ts удалён целиком: оба экспорта (symbolToSegment, SEGMENT_NUMBER_SYMS) — модульные таблицы урока (аменд плана, коммит 65b550a → files_deleted)"
  - "Клавиатурный выбор урока детерминирован: radix при открытии с клавиатуры сам фокусирует первый пункт — навигация стартует с автофокуса (каждый ↓ с ассертом фокуса), мышь уводится из зоны меню"
  - "Тултипы — формулы только из чисел записи шага (AGENTS №5): hint.ts знает kinds identity/mse/mse-grad/identity-grad/affine-grad; литералы e2e 41 пинятся к ETALON_LESSON1_SAMPLE_1"
  - "Слой истории без реестра: SERIES удалена — производная серий живёт на инстансе TrainingRun (то же время жизни, что у прогона); построители истории получают спек/серии явным аргументом"

patterns-established:
  - "RED-доказательство регрессии: новые e2e-проверки прогоняются на коммите до Task 1 (временный checkout 283dbfc) — обе падают на ассерте pageerror с крашем STEP_GROUPS[stepIdx]! (ComputationGraph.tsx:182) — фактом в SUMMARY"
  - "Краш-детектор pageerror как обязательная обвязка e2e-проверок смены состояния приложения"
  - "Самотест структурного гейта: фикстура-нарушение + тест непустоты области сканирования — против вакуумного зелёного"

requirements-completed: [DOCS-03, DOCS-04]

# Coverage metadata (#1602)
coverage:
  - id: D1
    description: "Смена урока (меню и «назад» браузером) перестраивает ВСЕ производные сценария — таблицы графа, звенья, формулу, заголовок «2-3-3-1»/«1-1-1», фокус на триггере меню; шаги за пределами старого урока (9-й на спирали после урока 1) без pageerror (WINDOWS #7; RED-доказательство на 283dbfc — краш воспроизведён)"
    requirement: DOCS-03
    verification:
      - kind: e2e
        ref: "e2e/smoke.spec.ts#37), 38) (pnpm e2e ×2, 41/41, hash 3cd45baf413a3eb6)"
        status: pass
      - kind: other
        ref: "git show 09f9b2f — RED на HEAD 283dbfc: обе проверки падают на pageerror «Cannot read properties of undefined (reading 'nodes')»"
        status: pass
    human_judgment: false
  - id: D2
    description: "Дестрой по ключу урока: зум графа и коллапс рамки — локальное состояние поддерева, смена урока меню и «назад» сбрасывает (reload-семантика D-59)"
    requirement: DOCS-03
    verification:
      - kind: e2e
        ref: "e2e/smoke.spec.ts#39)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Канонизация URL: /lesson-N?query и /lesson-N#hash снимаются replaceState до первого рендера (в т.ч. open-redirect попытка ?next=//evil.example), документ загружается один раз, reload адрес не возвращает (WINDOWS #8)"
    requirement: DOCS-04
    verification:
      - kind: e2e
        ref: "e2e/smoke.spec.ts#40)"
        status: pass
      - kind: unit
        ref: "src/run/url.test.ts#canonicalRedirect (таблица кейсов, в т.ч. инъекция)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Тултипы урока 1 с формулой подстановки на всех 8 шагах: ŷ (identity), L (mse), ∂L/∂W (affine-grad через mse-grad/identity-grad) — литералы пинятся к ETALON_LESSON1_SAMPLE_1 (WINDOWS #6)"
    requirement: DOCS-03
    verification:
      - kind: e2e
        ref: "e2e/smoke.spec.ts#41)"
        status: pass
      - kind: unit
        ref: "src/ui/numbers/hint.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "Метки форм «1-1-1»/«2-2-1»/«2-3-3-1» в заголовке карточки графа и aria-label (spec.shapeLabel ?? netShapeOf — прецедент LessonMenu, deferred №4)"
    requirement: DOCS-03
    verification:
      - kind: e2e
        ref: "e2e/smoke.spec.ts#37), 38) — ассерты заголовка графа"
        status: pass
    human_judgment: false
  - id: D6
    description: "Класс «модульное состояние от реестра» закрыт машинно: 0 вызовов activeScenario() в src/ui (было 25 в 16 файлах) и src/run/history; 0 модульных таблиц/мемо; провайдер с key=spec.id; гейт со самотестом сканера"
    requirement: DOCS-03
    verification:
      - kind: unit
        ref: "src/ui/scenario/scenarioSource.test.ts (S1/S2 + самотест); гейты TABLES-OF-SPEC / UI-NO-REGISTRY / LIFETIME-REACT / GATES-UNTOUCHED — строка в SUMMARY верификатору"
        status: pass
    human_judgment: false
  - id: D7
    description: "Вычисления не тронуты: NFR-02 (эталон урока 1, инварианты «drill-down = движок», «пошагово = FF») и freeze-зона src/tensor/.oxlintrc.json/structure.test.ts без изменений; 273 юнита зелёные"
    requirement: DOCS-03
    verification:
      - kind: unit
        ref: "pnpm test (273/273); git diff --quiet HEAD -- src/tensor .oxlintrc.json src/structure.test.ts (GATES-UNTOUCHED)"
        status: pass
    human_judgment: false

# Metrics
duration: 2 сессии (обрыв по квоте 2026-11-24 ночью; ~1h 30m активного времени по истории коммитов)
completed: 2026-11-25
status: complete
---

# Plan 04-08: Производные сценария в React-контексте (gap) — Summary

**Таблицы урока переехали из модульных констант реестра в React-контекст с дестроем по ключу урока (WINDOWS #7 fixed), UI перестал знать активный сценарий (0 вызовов реестра, машинный гейт), query/hash канонизируются до первого рендера (WINDOWS #8 fixed), тултипы урока 1 получили формулы подстановки (WINDOWS #6 fixed) — e2e 41/41 ×2 бит-идентичны, RED-краш воспроизведён и закрыт**

## Performance

- **Duration:** 2 сессии (2026-11-24 21:41 → обрыв по квоте; 2026-11-25 09:13 → 10:06 финализация; ~1h 30m активного времени)
- **Started:** 2026-11-24T21:41 (RED e2e)
- **Completed:** 2026-11-25T10:06 (последний коммит c6fd48f; SUMMARY — оркестратор)
- **Tasks:** 3
- **Files modified:** 42 (5 создано, 1 удалено, 36 изменено)

## Accomplishments

- Производные сценария (таблицы графа/рамок/цепочки/подсказки/вводная панель) собираются чистой функцией buildScenarioTables(spec) и живут в контексте ScenarioProvider с useMemo по спеку прогона; провайдер смонтирован с key=spec.id — смена урока и уход со страницы уничтожают старые таблицы и локальное состояние стандартным реактовским дестроем (решение владельца; WINDOWS #7 fixed)
- UI-слой не вызывает activeScenario() ни в одном не-тестовом файле (было 25 вызовов в 16 файлах): урок читается из прогона useRunSlice((r) => r.scenario) или из контекста useScenario(); слой src/run/history тоже переведён на спек прогона (SERIES удалена, производная серий — на инстансе TrainingRun); машинный гейт scenarioSource.test.ts (S1/S2 + самотест сканера)
- Смена урока доказана e2e за пределами старого урока: 37 (меню → спираль → 9 «Шагов», pageerror пуст, фокус на триггере), 38 («назад» в обе стороны), 39 (дестрой локального состояния: зум/коллапс сбрасываются); RED-доказательство — обе проверки на коммите до Task 1 (283dbfc) падают на ассерте pageerror с крашем «Cannot read properties of undefined (reading 'nodes')» (STEP_GROUPS[stepIdx]!)
- Канонизация URL (WINDOWS #8 fixed): canonicalRedirect(pathname, search, hash) — чистая функция url.ts с таблицей юнит-кейсов (в т.ч. инъекция `?next=//evil.example`); init-блок App делает replaceState до первого рендера; e2e 40 доказывает канонизацию без перезагрузки (framenavigated + navigation-entries = 1)
- Метки форм «1-1-1»/«2-2-1»/«2-3-3-1» в заголовке и aria-label графа (spec.shapeLabel ?? netShapeOf — deferred №4)
- Тултипы урока 1 (WINDOWS #6 fixed): hint.ts знает identity/mse/mse-grad/identity-grad/affine-grad — все 8 шагов дефолтного урока дают формулу подстановки с числами записи (hint.test.ts + e2e 41, литералы пинятся к эталону)
- Реестры синхронизированы: WINDOWS #6/#7/#8 fixed с коммитами, #9 waived владельцем (ранее), новые #10 (stub — тултипы градиентов активаций спирали) и #11 (lint-warning only-export-components) — открыты как находки вне плана; deferred-items фазы — №1/2/4/6 закрыты, добавлены №9–12

## Task Commits

1. **Task 1: Провайдер таблиц урока + чистая сборка + UI из прогона** — `09f9b2f` (test RED e2e) → `1add956` (refactor settleFrames) → `8ab00ec` (test RED таблиц/гейта) → `a2de8cd` (feat — 32 файла, 545+/380−)
2. **Task 2: canonicalRedirect + метки форм + структурный гейт + тултипы** — `65b550a` (docs: аменды плана) → `0c3264a` (feat canonicalRedirect) → `2e63cb5` (feat shapeLabel) → `6045d50` (feat hint + hint.test) → `9f4e978` (test: гейт усилен S1)
3. **Task 3: e2e-регрессия + реестр WINDOWS** — `9fb21a0` (test e2e 39–41) → `bcf605a` (docs WINDOWS) → `c6fd48f` (docs deferred-items)

## Files Created/Modified

Ключевые (полный список — frontmatter):

- `src/ui/scenario/ScenarioProvider.tsx` — первый контекст в src: createContext + useMemo(buildScenarioTables) + useScenario(); монтируется в App с key=spec.id, шапка с LessonMenu вне ключа
- `src/ui/scenario/tables.ts` — buildScenarioTables(spec): чистая сборка производных урока (inventory → frames → chain → геометрия → renderNodeById) из строителей с явным спеком
- `src/ui/scenario/scenarioSource.test.ts` — структурный гейт S1/S2 (src/ui + src/run/history без activeScenario(), без модульных таблиц/WeakMap) + самотест сканера
- `src/run/url.ts` — canonicalRedirect(pathname, search, hash): канонический путь либо null
- `src/ui/numbers/hint.ts` + `hint.test.ts` — формулы подстановки identity/mse/mse-grad/identity-grad/affine-grad
- `src/ui/chain/symbols.ts` — удалён (оба экспорта — модульные таблицы)
- `e2e/smoke.spec.ts` — проверки 37–41 + trackPageErrors; заголовок док-блока обновлён

## Decisions Made

- Механизм — React-контекст с ключом урока (решение владельца, развилка «а»); WeakMap-мемо отклонено — время жизни производных = время жизни урока без модульного состояния
- Гейт — отдельный файл scenarioSource.test.ts (развилка «б»); structure.test.ts не редактировался; гейт усилен слоем истории (S1) после ревизии: проверено, что S2 пропускал «export const SERIES = seriesOf(activeScenario())»
- WINDOWS #6 включён в план (развилка «в») и закрыт: формулы только из чисел записи шага (AGENTS №5)
- symbols.ts удалён целиком вместо перевода на спек: оба экспорта были модульными таблицами (аменд плана задокументирован в 65b550a)
- Клавиатурный выбор урока: radix сам фокусирует первый пункт открытого меню — chooseLessonByKey стартует с автофокуса, каждый ArrowDown с ассертом фокуса (детерминизм проверки 37)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 — Blocking] Пути новых тестов — в подпапку src/ui/scenario/**
- **Found during:** Task 1 (RED-коммит 8ab00ec)
- **Issue:** план давал тесты в корне src/ui; гейт R2 structure.test.ts («в корне ui — только README») падал бы
- **Fix:** тесты колокированы в src/ui/scenario/scenarioTables.test.ts и scenarioSource.test.ts; files_modified/артефакт/GATE-AND-HINT плана поправлены (аменд 2026-11-25)
- **Committed in:** 8ab00ec, аменд задокументирован в 65b550a

**2. [Rule 4 — Architecture] src/ui/chain/symbols.ts удалён**
- **Found during:** Task 1 (GREEN a2de8cd)
- **Issue:** файл не был в files_modified, но оба его экспорта — модульные таблицы урока (класс дефекта плана); оставлять нельзя
- **Fix:** перенесён в files_deleted (аменд 2026-11-25)
- **Committed in:** a2de8cd

**3. [Rule 4 — Architecture] Гейт усилен: слой src/run/history без реестра (S1)**
- **Found during:** Task 2 (проверка must_have «модульных констант-производных в src/ui и src/run/history не остаётся»)
- **Issue:** S2 («нет вызова строителя без аргумента») пропускал модульную таблицу с ЯВНЫМ activeScenario() внутри — проверено на версии теста до усиления (4/4 зелёные против нарушения)
- **Fix:** S1 распространена на src/ui + src/run/history; + самотест сканера (фикстура-нарушение, тест непустоты области сканирования)
- **Committed in:** 9f4e978

---

**Total deviations:** 3 auto-fixed (1 blocking, 2 architecture)
**Impact on plan:** все три — исполнение буквального смысла must_haves против устаревших букв плана (пути по гейту R2, состав files_deleted, слой истории в гейте). No scope creep.

## Issues Encountered

- Обрыв сессии исполнителя по квоте между 2026-11-24 21:59 (a2de8cd) и 2026-11-25 09:13: продолжение оркестратором; все гейты независимого перепрогона — 273 юнита / lint 0 ошибок / build / e2e 41 ×2 (hash 3cd45baf413a3eb6) — совпали с телами коммитов
- Финальные e2e 37–41 впервые прогнаны на чистом HEAD в этой сессии — зелёные с первого прогона; RED-доказательство снято исполнителем до Task 1 и зафиксировано в теле коммита 09f9b2f

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

- Волна 7: 04-07-PLAN.md (docs-sync) — исполнять по фактическому состоянию фазы: D-51..D-63, строка AGENTS.md «URL несёт только #scenario=» (супрессия D-35), критерий 1 ROADMAP (D-58), DOCS-03, PROJECT.md, UI-SPEC inventory + док-слой deferred-items (№3: prose-комментарии с именами удалённых носителей — остаток по src/run/types.ts:49, scenario/bindings.ts:4, lesson1/lesson2/spiral.ts, App.tsx:198)
- Открытые находки фазы (не блокируют 04-07): WINDOWS #10 (stub — тултипы градиентов активаций спирали, решение владельца), #11 (lint-warning only-export-components — принять в baseline или вынести хук), deferred №5/№7/№9/№10/№11/№12 — кандидаты в verify-work/UI-REVIEW
- `.gitignore` имеет несвежую правку пользователя (.vercel, .env*) вне плана — не тронута исполнителем

---
*Phase: 04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20*
*Completed: 2026-11-25*
