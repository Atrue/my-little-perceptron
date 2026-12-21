---
phase: 04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20
plan: "02"
subsystem: scenario
tags: [lesson-spec, spiral, mulberry32, seed-generator, bce, tanh, determinism, nfr-01, nfr-02]

# Dependency graph
requires:
  - phase: 04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20
    provides: "трейсер 04-01: движок mse/identity (D-51), LESSON1_SCENARIO как образец, url.ts-контракт LESSON_SLUGS/round-trip, swapLesson; константы апрува Task 1 (а–ж)"
  - phase: 02-dvizhok-i-mvp-walkthrough-na-odnom-neyrone
    provides: "ScenarioModel (D-30), XOR как многослойный образец спека, параметризация gradcheck/invariants, bindings-фабрики"
provides:
  - спек LESSON2_SCENARIO «Урок 2 · Плоскость: z = 10·x₁ + x₂» (2-1 identity+MSE, сетка 3×3, учебные моменты) + путь /lesson-2-plane
  - спек SPIRAL_SCENARIO «Урок 3 · Спираль: два класса» (2-(3-3)-1 tanh×2+sigmoid+BCE, 50 точек TF-формулы) + путь /lesson-3-spiral
  - seed-генератор mulberry32 + spiralSamples() (сид 42, turns 0.75, radius 5, noise 0.1, интерливинг) — единственный источник датасета урока 3
  - буквальные стартовые веса спирали mulberry32(5)±0.25 полной точности (DOCS-05)
  - LESSON_SLUGS доведён до финальных 3 уроков; реестр — 5 интерим-записей (neuron/xor до 04-06)
  - гейты сходимости/детерминизма/NFR-01 спирали + многослойный gradcheck (25 параметров w1..b3) — параметризация без нового тест-слоя (D-51)
affects: [04-04, 04-05, 04-06, 04-07]

# Actuals (#2632) — pairs with the plan's `estimate` (60000 tokens, low confidence)
actuals:
  tokens: 18679 # chars/4 over files actually changed (74716 chars / 9 files)
  tasks: 2
  commits: 4 # MEASURED: git rev-list --count 0ea42bb..HEAD

plan_head_before: 0ea42bb5e488265e7ba6efcbacf7a82248d61969
plan_head_after: c974ad6

# Tech tracking
tech-stack:
  added: [] # 0 новых пакетов — только данные спеков (T-04-SC)
  patterns:
    - "RED-форма tdd для ещё не существующего модуля: тест резолвит спек через реестр (кламп к дефолту) и краснеет на утверждении id — компилируется до появления spiral.ts, RED_EVIDENCE_OK без INVALID_RED"
    - "Символы формулы-строки различают повторные активации: tanh1/tanh2 (SubscriptText рендерит ASCII-индекс) — каждый символ → ровно одно звено (клик по внутреннему/внешнему tanh выбирает a1/a2)"
    - "Seed-генератор в спеке = самодокументирующийся датасет: spiralSamples() — единственный источник (режим «описание генерации» 04-05 читает тот же код); константы генерации — буквальные const"

key-files:
  created:
    - src/run/scenario/spiral.ts
  modified:
    - src/run/scenario/lesson2.ts
    - src/run/scenario/registry.ts
    - src/run/scenario/index.ts
    - src/run/url.ts
    - src/run/url.test.ts
    - src/run/scenario/scenario.test.ts
    - src/run/gradcheck.test.ts
    - src/run/invariants.test.ts

key-decisions:
  - "Живая сходимость спирали быстрее эмпирики ресёрча (e60 0.093/98% → e100 0.0008/100% против «0.080–0.082/98%» ресёрча; e1/e10/e60 совпали до 3-го знака) — гейт НЕ ослаблен: пороги окна 50–150 / loss ≤ 0.19 / acc ≥ 95% выполнены с запасом, константы не правились"
  - "RED-гейты пишутся ДО спека через реестр-резолв (T-04-07): компилирующийся тест, падающий на утверждении id — честный RED для плана, где спек = сам поставляемый модуль"
  - "tanh1/tanh2 — символы звеньев a1/a2 в формуле-строке спирали: два tanh-токена различимы кликом (символ → ровно одно звено, контракт chain/symbols)"

patterns-established:
  - "Многослойный спек = циклы по слоям из net (узлы/рёбра/рамки/серии): 2-(3-3)-1 собирается flatMap-циклами по BASE_ROWS, выходной нейрон — литералами по образцу XOR (таблиц координат вне циклов нет)"
  - "Многослойный gradcheck: specWithFlatWeight/analyticGrads обобщены на все слои (flat-раскладка W1,b1,…,Wk,bk) — однослойные спеки проходят 1:1, спираль пертурбирует все 25 параметров"

requirements-completed: [DOCS-03, DOCS-05]

coverage:
  - id: D1
    description: "Урок 2 «10x+y»: спек (сетка 3×3, w1=[[2,1]], lr 0.03) + числовые гейты первого шага (ŷ=−3, L=64), учебный момент (0,0) ∂L/∂W=0, сходимость MSE<0.01 к 12-й эпохе"
    requirement: DOCS-03
    verification:
      - kind: unit
        ref: "src/run/scenario/scenario.test.ts#LESSON2_SCENARIO: состав / правило первого шага и учебные моменты"
        status: pass
      - kind: unit
        ref: "src/run/gradcheck.test.ts#gradcheck: численная vs аналитическая производная (урок 2 «10x+y» (mse + identity, 2 входа), сэмпл 1)"
        status: pass
      - kind: unit
        ref: "src/run/invariants.test.ts#инварианты урока 2 «10x+y» (D-51: identity + MSE, 2 входа)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Путь /lesson-2-plane резолвится реестром и белым списком (round-trip 04-01 на 4 записях)"
    requirement: DOCS-03
    verification:
      - kind: unit
        ref: "src/run/url.test.ts#'/lesson-2-plane' → резолвится (спек и слаг пришли вместе, 04-02)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Спиральные гейты написаны ДО спека (tdd, T-04-07): пороги сходимости из эмпирики ресёрча закоммичены в RED и не менялись"
    verification:
      - kind: unit
        ref: "logs/tdd-red-04-02-task2.json#RED_EVIDENCE_OK (tap-flat, 8 fail / 20 pass, цель — гейт сходимости) + коммит 9804a3a"
        status: pass
    human_judgment: false
  - id: D4
    description: "Спек спирали: датасет spiralSamples() (TF-формула, сид 42, turns 0.75, интерливинг 25+25, шум разводит дубликаты), стартовые веса — буквальные константы полной точности (бит-идентичны mulberry32(5)±0.25), 18 opMeta, граф 62 узла циклами, 7 рамок-нейронов"
    requirement: DOCS-03
    verification:
      - kind: unit
        ref: "src/run/scenario/scenario.test.ts#SPIRAL_SCENARIO: состав (генерация бит-идентична повторно; пин граничных весов полной точности)"
        status: pass
      - kind: unit
        ref: "src/run/scenario/scenario.test.ts#SPIRAL_SCENARIO: детерминизм и сходимость (ŷ₀=0.474; окно 50–150 loss ≤ 0.19 и acc ≥ 95%; FF 600 эпох бит-бит; NFR-01 FF-эпоха < 100 мс)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Путь /lesson-3-spiral резолвится; LESSON_SLUGS = финальные 3 урока; round-trip на 5 интерим-записях"
    requirement: DOCS-05
    verification:
      - kind: unit
        ref: "src/run/url.test.ts#'/lesson-3-spiral' → резолвится + инвариант-компаньон (5 записей)"
        status: pass
    human_judgment: false
  - id: D6
    description: "NFR-01/02 на спирали параметризацией: «пошагово = FF» (50×18=900 записей бит-бит), детерминизм прогона, многослойный gradcheck (25 параметров, знаки+допуски)"
    requirement: DOCS-05
    verification:
      - kind: unit
        ref: "src/run/invariants.test.ts#инварианты урока 3 «спираль» (D-52: tanh×2 + sigmoid + BCE)"
        status: pass
      - kind: unit
        ref: "src/run/gradcheck.test.ts#gradcheck: спираль — bce-путь, многослойность (пертурбация каждого веса w1..b3, D-52)"
        status: pass
    human_judgment: false
  - id: D7
    description: "Визуальная достаточность графа спирали (62 узла / 19 колонок / 7 рамок) на экране — раскладка машинно верна (геометрия рамок проверена: без пересечений, не-члены вне коробок), но визуальное качество плотной сети — ревью владельца в 04-04+"
    verification:
      - kind: unit
        ref: "src/run/scenario/scenario.test.ts#SPIRAL_SCENARIO: граф циклами по слоям (структурные гейты связности/членства/dangling)"
        status: pass
    human_judgment: true
    rationale: "Пиксельная геометрия (рамки в канве, без пересечений, не-члены не накрыты) проверена throwaway-прогоном frameGeometry/buildGraph и зелёными структурными гейтами; но «читаема ли раскладка 2-(3-3)-1 глазами» — визуальное суждение, e2e-скрины урока 3 появятся в 04-04/04-06"

# Metrics
duration: 45min
completed: 2026-11-24
status: complete
---

# Phase 04 Plan 02: Уроки 2 «Плоскость» и 3 «Спираль» — библиотека «ровно три» наполнена данными Summary

**Два спека-урока по образцу neuron/xor: «Урок 2 · Плоскость: z = 10·x₁ + x₂» (2-1 identity+MSE, читаемые числа первого шага) и «Урок 3 · Спираль: два класса» (2-(3-3)-1 tanh×2+sigmoid+BCE, seed-генератор TF-формулы mulberry32(42) + буквальные веса mulberry32(5)±0.25); LESSON_SLUGS доведён до финальных 3 уроков, гейты NFR-01/02 — параметризацией без нового тест-слоя.**

## Performance

- **Duration:** ~45 min активной работы суммарно (2 сессии — см. Continuation)
- **Tasks:** 2 of 2
- **Files modified:** 9 (+18.7K tokens по diff, оценка плана 60K)
- **Commits:** 4 производственных (план-хед 0ea42bb → c974ad6)
- **Тесты:** 195 юнитов зелёные (было 169), lint 0 ошибок, build OK
- **NFR-01 (замеры спирали, живой движок, vitest):** FF-эпоха (50 сэмплов × 18 оп = 900 шагов) ≈ **0.25 мс** — порог 100 мс с запасом ~2.5 порядка (юнит-гейт с порогом); FF 600 эпох ≈ **110 мс** (эмпирика ресёрча ≈ 113 мс — воспроизведена).
- **Сходимость спирали (lr 0.3, живой прогон):** e1 loss 0.398/70% → e10 0.530/62% (честное плато «сеть борется») → e60 **0.093/98%** (прорыв) → e100 **0.0008/100%**; гейт окна 50–150 (loss ≤ 0.19, acc ≥ 95%) выполнен; ŷ₀ = 0.4739 ∈ [0.3, 0.7] (эмпирика 0.474 — воспроизведена).
## Continuation

План исполнен двумя сессиями: предшественник (2026-11-23) закоммитил Task 1 целиком (6f36562 спек+гейты, 98ae4d1 реестр+URL) и умер на infrastructure timeout; continuation-агент (2026-11-24) сверил таблицу завершённого с git-историей (коммиты-предки HEAD, дерево зелёное на HEAD) и исполнил Task 2 с чистого состояния. Продуктовых изменений предшественника вне Task 1 нет; отклонений, вызванных обрывом сессии, не обнаружено (неоконченных правок в дереве не было).

## Accomplishments

- **Урок 2 (Task 1, предшественник):** LESSON2_SCENARIO — сетка {−1,0,1}² (9 примеров, симметричная обусловленность Pitfall 2), w1=[[2.0,1.0]], b1=[0.0], lr 0.03; первый сэмпл (−1,−1): ŷ=−3, L=64, ∂L/∂w₁=∂L/∂w₂=−16, ∂L/∂b=16 (гейт чисел); сэмпл (0,0) — учебный момент «нулевой вход → веса не двигаются»; сходимость MSE < 0.01 к 12-й эпохе; 8 opMeta с RU-нарративами.
- **Спиральные гейты ДО спека (Task 2, RED):** пороги сходимости из эмпирики ресёрча закоммичены до появления spiral.ts (T-04-07) — тесты компилируются (спек резолвится через реестр, кламп к neuron → гейт id краснеет), RED_EVIDENCE_OK классификатора (tap-flat, цель — гейт сходимости).
- **Урок 3 (Task 2, GREEN):** spiral.ts — mulberry32 (стандартная реализация) + spiralSamples() (TF-формула classifySpiralData дословно в док-комментарии, замены апрува: turns 0.75, noise 0.1, сид 42; интерливинг (pos₀, neg₀, …); шум разводит начало рукавов — Pitfall 3 закрыт, дубликатов нет); SPIRAL_START_WEIGHTS — буквальные константы полной точности (сверены бит-идентично генератору mulberry32(5)±0.25 — T-04-06); SPIRAL_SCENARIO 2-(3-3)-1 tanh/tanh/sigmoid+BCE, lr 0.3, 18 opMeta (3K+2+2K+1, K=3), граф 62 узла циклами по BASE_ROWS, 7 рамок-нейронов, 9 звеньев x→z1→a1→z2→a2→z3→ŷ→L→W, tanh1/tanh2 в формуле-строке.
- **Реестр и URL:** 5 интерим-записей (neuron/xor до 04-06 + 3 урока); LESSON_SLUGS = ['lesson-1-line','lesson-2-plane','lesson-3-spiral'] — финальные 3 урока; round-trip инвариант зелёный на 5 записях; barrel-экспорт SPIRAL_SCENARIO/SPIRAL_START_WEIGHTS/spiralSamples.
- **Гейты NFR-01/02 параметризацией (без нового слоя, D-51):** сходимость (окно 50–150, loss ≤ 0.19, acc ≥ 95%, прогресс доказан числом), детерминизм (генерация дважды бит-идентична; FF 600 эпох дважды бит-идентичен), NFR-01 (FF-эпоха 900 оп < 100 мс), gradcheck многослойный (25 параметров w1..b3, helpers обобщены на все слои — однослойные 1:1), «пошагово = FF» на спирали (900 записей), NO-ENTROPY (запрет недетерминированных источников в спеках).

## Task Commits

Each task was committed atomically (gates green per commit):

1. **Task 1: Урок 2** (предшественник, 2026-11-23) — 2 коммита:
   - `6f36562` feat: спек урока 2 «10x+y» — сетка 3×3, MSE-учебные моменты, гейты
   - `98ae4d1` feat: реестр + lesson-2-plane — путь /lesson-2-plane резолвится
2. **Task 2: Спираль (tdd)** (continuation, 2026-11-24) — 2 коммита:
   - `9804a3a` test: спиральные гейты — ДО спека (tdd, T-04-07) — RED
   - `c974ad6` feat: спек урока 3 «спираль» + lesson-3-spiral — путь открывает урок (GREEN)

**TDD-порядок доказан историей:** RED-коммит гейтов `9804a3a` идёт ДО коммита спека `c974ad6`; RED_EVIDENCE_OK (logs/tdd-red-04-02-task2.json). REFACTOR не потребовался (код зеркалит образцы xor.ts/neuron.ts, поведение не менялось).

## Files Created/Modified

- `src/run/scenario/spiral.ts` — спек урока 3: mulberry32 + spiralSamples + буквальные веса + 18 opMeta + граф циклами (создан)
- `src/run/scenario/lesson2.ts` — спек урока 2 (Task 1, предшественник)
- `src/run/scenario/registry.ts` — 5 интерим-записей
- `src/run/scenario/index.ts` — экспорт SPIRAL_SCENARIO/SPIRAL_START_WEIGHTS/spiralSamples
- `src/run/url.ts` — LESSON_SLUGS → 3 урока
- `src/run/url.test.ts` — кортеж 3 уроков + резолв /lesson-3-spiral (строка '/lesson-2-plane' перевёрнута предшественником)
- `src/run/scenario/scenario.test.ts` — гейты уроков 2/3: состав, числа, сходимость, детерминизм, NFR-01, генерация, граф
- `src/run/gradcheck.test.ts` — параметризация lesson2 + многослойный блок спирали (helpers обобщены на все слои)
- `src/run/invariants.test.ts` — «пошагово = FF» + детерминизм на уроках 2/3

## Decisions Made

- См. key-decisions выше; константы обоих уроков — из апрува 04-01 Task 1 (а–ж), новых архитектурных решений нет.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Живая сходимость спирали глубже эмпирики ресёрча на e100+**
- **Found during:** Task 2 (сверка эмпирики до написания спека)
- **Issue:** Ресёрч: «e100–600 стабильно 0.080–0.082/98%»; живой прогон утверждённых констант: e100 loss **0.0008/100%** (e1 0.398/70%, e10 0.530/62%, e60 0.093/98% — совпадают с ресёрчем до 3-го знака, та же траектория до прорыва).
- **Fix:** Не потребовался — гейт односторонний и выполнен с запасом (окно 50–150 / loss ≤ 0.19 / acc ≥ 95%; впервые на e28, стабильно с ~e70); пороги и константы НЕ правились (T-04-07: ослабление/подгонка — только через разбор; здесь усиление, не ослабление). Наиболее вероятная причина расхождения: строка ресёрча про e100 описывала усреднение по сетке сидов/шума, а не утверждённую конфигурацию (сид 42, noise 0.1).
- **Files modified:** —
- **Verification:** scenario.test сходимость зелёная; числа траектории — в Performance
- **Committed in:** — (наблюдение, без правок)

**2. [Rule 3 - Blocking] RED-форма tdd для несуществующего модуля**
- **Found during:** Task 2 (tdd="true", а spiral.ts ещё не существует)
- **Issue:** Импорт несуществующего модуля в RED-тесте = ошибка компиляции = INVALID_RED по классификатору; план требует «гейт сходимости пишется ДО спека».
- **Fix:** Спиральные гейты резолвят спек через реестр (activateScenario('lesson-3-spiral') → кламп к neuron → первый же гейт id краснеет на утверждении) — тесты компилируются и падают планово; GREEN заменил резолв на прямой импорт SPIRAL_SCENARIO (утверждения не менялись) и добавил тест генерации spiralSamples (требует модуль). RED зафиксирован классификатором: RED_EVIDENCE_OK.
- **Files modified:** src/run/scenario/scenario.test.ts, src/run/gradcheck.test.ts, src/run/invariants.test.ts (RED-форма в 9804a3a, GREEN-форма в c974ad6)
- **Verification:** logs/tdd-red-04-02-task2.json (tap-flat: 8 fail / 20 pass, цель — гейт сходимости)
- **Committed in:** 9804a3a, c974ad6

---

**Total deviations:** 2 (1 наблюдение эмпирики с разбором без правок, 1 механика RED-формы).
**Impact on plan:** Скоуп не расширен; пороги гейтов из ресёрча не тронуты; TDD-порядок доказан.

## Issues Encountered

- Строгий TAP-парсер классификатора RED отклонил первый захват (многострочные YAML-диагностики toEqual-массивов у url-гейтов = Non-TAP data) — перезапуск целевого файла scenario.test.ts tap-flat (предписанный маршрут «rerun the planned target with a supported reporter»), второй захват чистый.
- Линтер no-shadow на локальных `model` в спиральных тестах (модульный `model` NEURON) — переименовано в ffModel/spiralModel внутри RED-коммита (прецедент lesson2Model у предшественника).
- Дословная цитата запрета («Math.random, Date.now») в док-комментарии mulberry32 красила маркер-гейт NO-ENTROPY (rg по тексту) — переформулирована без литеральных токенов.

## Known Stubs

- Новых стабов нет. Интерим-стабы трейсера 04-01 остаются открытыми в WINDOWS.md (ids 4–6: ResultPanel YHAT_OP/LOSS_OP на MSE-уроках, ExamplesPanel-колонки, hint.ts kinds identity/mse) — закрываются 04-04/04-05. Для спирали интерим-UI работает: ResultPanel находит sigmoid/bce (ŷ/L живые), ExamplesPanel 2 входа совпадают.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Готово для 04-04 (переключатель уроков: 3 слага в LESSON_SLUGS, swapLesson-шов 04-01; спираль/урок 2 открываются по прямым ссылкам), 04-05 (datasetMeta спирали — описание генерации; spiralSamples() — текст режима «описание генерации»), 04-06 (удаление neuron/xor, переворот DEFAULT_LESSON → lesson-1-line, пересъём эталонов/e2e-пинов на 3 урока).
- Блокеров нет. Замечания для следующих планов: (а) граф спирали 62 узла / 19 колонок — плотнее XOR (35/13): визуальное качество раскладки — на ревью 04-04+ (геометрия рамок машинно чиста); (б) hint.ts expandOutput знает tanh/sigmoid/bce — тултипы спирали полные из коробки; (в) e2e не запускался — план Task 2 его не требует (маркеры + unit-гейты); e2e-пины урока 3 — 04-06.

## Self-Check: PASSED

- key-files: spiral.ts создан, 8 модифицированных на диске; все 4 производственных коммита (6f36562, 98ae4d1, 9804a3a, c974ad6) — предки HEAD (git merge-base).
- Финальные гейты (2026-11-24): pnpm test **195/195** · pnpm lint **0 ошибок** · pnpm build **OK**; маркеры L3-SPEC / NO-ENTROPY / GATES-UNTOUCHED выведены; git diff по src/tensor, .oxlintrc.json, src/structure.test.ts пуст.

---
*Phase: 04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20*
*Completed: 2026-11-24*
