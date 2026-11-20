---
gsd_state_version: "1.0"
milestone: v1.3
current_phase: 4
current_phase_name: Сценарии, клиентский роутинг и лекционный режим (REVISED 2026-11-16; порядок — D-37, 2026-11-17)
status: executing
stopped_at: Phase 4 UI-SPEC approved
last_updated: "2026-11-20T13:45:17.315Z"
last_activity: 2026-11-19
last_activity_desc: Phase 03 complete, transitioned to Phase 4
state_head: a229b52419d8b0ecdd8ef82693d0b0722dda17a2
progress:
  total_phases: 7
  completed_phases: 6
  total_plans: 43
  completed_plans: 36
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-11-19)

**Core value:** Пользователь сам пошагово исполняет forward/backward-pass готового сценария и видит каждый градиент числом — в браузере, без регистрации, по одной ссылке (первый шаг < 1 мин).
**Current focus:** Phase 04 — Сценарии, клиентский роутинг и лекционный режим (на готовой UI-платформе фазы 03)

## Current Position

Phase: 4 (Сценарии, клиентский роутинг и лекционный режим (REVISED 2026-11-16; порядок — D-37, 2026-11-17)) — READY TO EXECUTE
Plan: Not started
Status: Ready to execute
Last activity: 2026-11-19 — Phase 03 complete, transitioned to Phase 4

Progress: [█████████░] 86%

## Performance Metrics

**Velocity:**
- Total plans completed: 36
- Average duration: -
- Total execution time: -

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 01.2 | 7 | - | - |
| 01.1 | 5 | - | - |
| 01 | 4 | - | - |
| 02 | 12 | - | - |
| 2.1 | 3 | - | - |
| 03 | 5 | - | - |

**Recent Trend:**
- Last 5 plans: -
- Trend: -

*Updated after each plan completion*
**Per-Plan Metrics:**

| Plan | Duration | Tasks | Files |
|------|----------|-------|-------|
| Phase 01 P01 | 11 min | 2 tasks | 21 files |
| Phase 01 P02 | 19 min | 2 tasks | 13 files |
| Phase 01 P03 | 14 min | 2 tasks | 11 files |
| Phase 01.1 P01 | 35 min | 2 tasks | 30 files |
| Phase 01.1 P02 | 171 min | 2 tasks | 9 files |
| Phase 01.1 P03 | 13 min | 3 tasks | 11 files |
| Phase 01.1 P04 | 25 min | 2 tasks | 11 files |
| Phase 01.1 P05 | 4 min | 2 tasks | 7 files |
| Phase 02 P01 | 20 min | 1 tasks | 27 files |
| Phase 02 P02 | 7 min | 1 tasks | 15 files |
| Phase 02 P03 | 3 min | 2 tasks | 4 files |
| Phase 02 P07 | 6 min | 1 tasks | 23 files |
| Phase 02 P08 | 4 min | 1 tasks | 21 files |
| Phase 02 P04 | 42 min | 2 tasks | 15 files |
| Phase 02 P05 | 96 min | 2 tasks | 25 files |
| Phase 02 P09 | 20 min | 1 tasks | 5 files |
| Phase 02 P06 | 22 min | 2 tasks | 8 files |
| Phase 02 P10 | 12 min | 2 tasks | 15 files |
| Phase 02 P11 | 32 min | 3 tasks | 74 files |
| Phase 02 P12 | 18 min | 2 tasks | 7 files |
| Phase 03 P01 | 47 min | 3 tasks | 15 files |
| Phase 03 P02 | 18 min | 3 tasks | 13 files |
| Phase 03 P03 | 26 min | 3 tasks | 8 files |
| Phase 03 P04 | 22 min | 2 tasks | 7 files |
| Phase 03 P05 | 55 min | 3 tasks | 6 files |

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- D-18: H2/H3 валидация (5 интервью преподавателей + юзабилити кликабельного прототипа) ДО кода — это Phase 1; MVP R1 = DOCS-01+02 на XOR (Phase 2). Корневой STATE.md (стратегический пакет) это фиксирует.
- ~~Архитектурный курс (research/SUMMARY): deterministic replay — собственный float64-движок на TS, UI = чистый игрок над RunTrace; шаг назад, URL-состояние и лекционная детерминированность — следствия этого решения~~ → пересмотрен ревью фазы 01 (2026-11-02, `.planning/reviews/01/DECISIONS.md`): тензорная библиотека `src/tensor/` + живой прогон `src/run/`; forward-only (эпохи, fast-forward, сброс); «шаг назад» исключён; UI пересчитывает шаги движком, а не проигрывает JSON-трейс → **применено фазой 01.1** (планы 01.1-01…05)
- ~~NFR-02 (golden-фикстуры PyTorch float64, ≤ 1e-6, gradcheck) структурно с Phase 2 — не добавляется постфактум~~ → пересмотрен: юнит-тесты эталонных констант per-op (значения сняты с xor-trace до удаления) + инварианты «drill-down = движок», «пошагово = fast-forward»; Python-конвейер (gen_mock_trace.py, xor-trace.json) удалён полностью (01.1-05)
- [Phase 01.1 — применено]: R1–R5 в коде: движок src/tensor/ (Tensor op-уровня + ленивые экспандеры, публичный вход index.ts), forward-only прогон src/run/ (эпохи/FF/история), NFR-02 = юнит-константы tests/tensor/etalon-constants.ts + инварианты, Python-конвейер удалён; единственная добавленная зависимость — @floating-ui/react 0.27.20 (R5); решения зафиксированы как D-19..D-23 (корневой DECISIONS.md), глоссарий EN↔RU — в PROJECT.md
- Таблица-стейки распределены: UX-02 → Phase 2, UX-03 → Phase 3, UX-04 → Phase 4; UX-01 удалён ревью R3; UX-05/UX-06 (история обучения) → Phase 1.1
- [Ревью 01]: R4 — реактивность: один корень + селекторы (uSES), 0 deps; @reactive-декоратор — санкционированное расширение на будущее. R5 — Floating UI + CSS-анимации (бегущий пунктир потока), фреймворки анимации не добавляются
- [Phase 01]: Store плеера — встроенные средства React (useSyncExternalStore + чистая transition), zustand исключён решением пользователя на checkpoint 01-01
- [Phase 01]: d3-format без @types: локальная декларация src/d3-format.d.ts — пакеты вне утверждённого checkpoint-списка не ставятся
- Постоянное правило (пользователь, 2026-11-02, checkpoint 01-01): store-библиотеки не вводить без явного вопроса пользователю с обоснованием (перед добавлением любой store-библиотеки в любом плане/фазе — вопрос с детальным обоснованием «зачем»)
- [Phase 01]: [01-02] План Б §5.5: глифы ₁₂/⊙/←/→ отсутствуют в JetBrains Mono/Inter → генератор на ASCII-индексы + <sub>-рендер UI; ∂ оставлен Unicode (D-06) с системным фолбэком; числа трейса бит-идентичны
- [Phase 01]: [01-02] Accent-тинт изменившегося числа = 10% (must_haves плана; Color-секция UI-SPEC говорила 20%) — зафиксировать единое значение в 01-DESIGN-TOKENS.md (01-03)
- [Phase 01]: [01-02] Чистая модель вида шага (stepRows.ts: потолки ≤7/≤30, highlight) отделена от рендера и покрыта юнит-тестами по всем 14 шагам трейса
- [Phase 01]: Активная op на диаграмме: рёбра подсвечиваются оранжевым «кейсингом» (+3px) под знаковым цветом — UI-SPEC-подсветка без потери знакового кодирования (Pitfall 6); узлы — обводка #E69F00 3px + тинт 10%
- [Phase 01]: 01-DESIGN-TOKENS.md зафиксирован (D-06, критерий 4 ROADMAP): все текстовые пары PASS WCAG AA; #E69F00 как нетекстовый акцент 2.25:1 — принятое исключение (не единственный носитель информации), пересмотр по итогам 01-04; тинт изменившегося 10% — единое значение; мобильный тир — Phase 3 numbers-first
- [Phase 01]: ∂-фолбэк подтверждён измерением: ∂ в .num рендерится системным моно (15.81px ≠ advance JBM 19.20px ≠ notdef 38.41px); document.fonts.check даёт false-positive — не доверять
- [Phase 01.1]: [01.1-01] «Шаг» = исполнение операции живого движка: SampleCursor.advance() исполняет по одной оп (backward — через runBackward-замыкания в topo-порядке); пакетный режим = тот же код без рекордера, идентичность доказана инвариант-тестом
- [Phase 01.1]: [01.1-01] Индикатор «Эпоха N · пример K · шаг M»: шаг = номер следующей операции сэмпла (1..13); после 13-й оп курсор переходит к следующему сэмплу, после 4-го — к эпохе N+1 (бесконечно); панель до первого шага — вводная, без чисел
- [Phase 01.1]: [01.1-01] Эталон-мостик NFR-02: контрольные константы 13 оп сэмпла 1 захардкожены в tests/tensor/etalon-constants.ts (plain-TS без тест-раннеров, источник не упоминается — гейт NO-JSON-REFS 01.1-05); etalon-тест сверяет через buildStepRecord — тот же путь, что рендерит UI
- [Phase 01.1]: [01.1-01] Граница src/tensor/ в oxlint: regex-паттерны без lookahead (Rust regex их не поддерживает — проверено эмпирически) — deep-импорты закрыты group-глобами с negation '!./tensor/*' для тест-хелперов, внутренняя изоляция — парой '^[^.]' и '^\.\./'
- [Phase 01.1]: [01.1-01] zeroGrad на границе сэмплов (в конструкторе SampleCursor), а не в sgd-опе: градиенты остаются живыми после update-опы — запись шага sgd читает ∂L/∂W2[0,0] честно
- [Phase 01.1]: [01.1-02] Экспандеры drill-down — view-слой над снапшотами чисел: expandScalar((операция, операнды, индекс)) строит Value-цепочку только по требованию (getter-кэш); порядок суммирования зеркалит ops.ts, инвариант «drill-down = движок» per-op в CI (допуск 1e-12)
- [Phase 01.1]: [01.1-02] value.ts — порт gen_mock_trace.py (+div для bce-grad, op-метка '-' для рендера); строки формул drill-down — только из чисел сценария (T-01.1-03), 4 значащие цифры, display-минус
- [Phase 01.1]: [01.1-02] R2: testid «step-panel» не синхронизируется с именем компонента (селектор описывает содержимое экрана); UI-строки, e2e-спека, aria-label — 0 правок при переименовании OperationPanel/operationRows
- [Phase 01.1]: [01.1-03] «Следующая эпоха» (btn-epoch-next) — primary-кнопка StepControls на экране эпохи; EpochSummary — чистый экран без дубль-кнопки: все контролы прогона в одной группе, «Шаг» никогда не disabled
- [Phase 01.1]: [01.1-03] Лосс-точки, флаги верности и снапшоты весов — replace-массивы в TrainingRun (R4): снапшот эпохи 0 = стартовые константы, столбец на границу эпохи; история — чистые построители поверх стабильных ссылок
- [Phase 01.1]: [01.1-03] График лосса на единой оси сэмплов (точки эпох на k·4, линия текущей эпохи правее); цвета — только ссылки на существующие токены, зона истории без перекраски дизайн-токенов
- [Phase 01.1]: [01.1-03] oxlint negation '!**/etalon-constants': plain-TS эталон-модуль — не deep-импорт тензорной библиотеки; требуется планом для e2e, границы движка не сужаются
- [Phase 01.1]: [01.1-04] Поток вычислений R5 — CSS-only «бегущий пунктир» с направлением по фазе (data-flow корня svg + один селектор); @floating-ui/react 0.27.20: план требовал несуществующую «1.x», установлена фактическая актуальная (та же org/API R5, +14.58 KB gz) — эмпирическая сверка реестра показала dist-tags.latest=0.27.20 — цифра «1.x» в плане была ошибкой о реестре; легитимность по T-01.1-06 (maintainers fezvrasta/atomiks, MIT, 33.7M/нед) сверена до установки
- [Phase 01.1]: [01.1-04] e2e-детерминизм — два рычага: emulateMedia reducedMotion reduce (гасит анимации) + deviceScaleFactor 2 (полупиксельные скругления кнопок footer растеризуются недетерминированно между загрузками; DPR 2 делает полупиксели целыми) — двойные прогоны бит-идентичны — плановая ручная сверка «e2e дважды» поймала дрожание AA на y=744.5 (h-[72px] border-box с border-t → контент 71px); фикс в тест-инфраструктуре, layout приложения не тронут
- [Phase 01.1]: [01.1-05] Порядок «захват → удаление» соблюдён: precondition-гейт подтвердил зелёность эталон-теста (3/3) и 0 ссылок на JSON до git rm; повторная сверка с Python после удаления невозможна by design (R3) — самосогласованность держат инварианты
- [Phase 01.1]: [01.1-05] Док-комментарии живого кода (value.ts, expanders.test.ts) переформулированы без имени удалённого генератора — must_have «ни одной ссылки на конвейер в src/tests»; глоссарий PROJECT.md сверен с фактическими идентификаторами кода (TrainingRun/StepRecord/useRunSlice)
- [Phase 01 → закрытие]: D-24 (владелец, 2026-11-05): сбор данных H2/H3 (Task 3 плана 01-04) и фиксация вердикта (Task 4) отложены до завершения разработки; H2/H3-задачи НЕ включаются в планы фаз 2–4 без явного запроса владельца — todo deferred-h2-h3-validation; до вердикта закрыты прайс и масштабный аутрич/пилоты; критерий 4 фазы (токены/нотация) верифицирован, фаза закрыта с дескоупом (01-VERIFICATION.md)
- [Quick 2026-11-05]: D-25 — редизайн UI под DESIGN.md: тёмная «приборная» тема (суперсессия D-06), токен-контракт = DESIGN.md + index.css @theme; шрифты Space Grotesk/Geist/Material Symbols (fontsource, OFL), Inter удалён; знак числа Okabe-Ito сохранён ролью (§2.1, AA на тёмном §2.2); каркас workbench 4/5/3 + лента шагов (индикатор, forward-only) + статус-бар 48px; лекционный режим и reduced-motion гейты сохранены; e2e/юниты/линт зелёные, скрин-baseline 28 регенерирован, артефакт редизайна в artifacts/ (003)
- [2026-11-05, утверждено владельцем]: модель «формула-хребет» для 9 пунктов ТЗ — формула-строка с полной формулой сети сверху, клик по символу выбирает звено цепи (x→z1→a1→z2→ŷ→L→W): подсветка геометрии на диаграмме (primary, отличимо от амбера активной op) + панель звена; история звена per-sample (гранулярность утверждена) вместо таблицы весов UX-06; reset = перезапуск прогона (runId), история сессии живёт до reload; все примеры выборки — в блоке «Примеры и результат» (бывшая зона результата, переименована владельцем); лента шагов — горизонтально вверх, автоскролл к активной; реализация — вставленной фазой 01.2, планами 01.2-01…03 (журнализация D-26 — в 01.2-03); фаза 2 не смешивается с этими правками и стартует отдельно после 01.2
- [01.2-03]: D-26 зафиксирован в DECISIONS.md — формула-строка = навигационное ядро, звено цепи x→z1→a1→z2→ŷ→L→W, история звена per-sample, reset = перезапуск прогона (runId) с сохранением истории сессии до reload; супрессии: вертикальный рельс и полоса 2/6/4 (D-25), таблица весов UX-06 и weightSnapshots (01.1-03). UX-06 переписан в обоих REQUIREMENTS (Phase mapping → 01.2), DESIGN.md §4/§9 отражают каркас «формула-строка + горизонтальная лента + main 8/4» и linked-highlighting; глоссарий PROJECT.md дополнен (chain link, formula strip, link history, SampleRecord); e2e — 9 проверок, двойной прогон бит-идентичен (baseline 28)
- [01.2 → закрытие, 2026-11-09]: верификация цикла 2 — 39/39 must-haves, 101 юнит/11 e2e зелёные, движок не тронут (diff bc9fa0c..HEAD по src/tensor = 0); UAT 3/3 принят владельцем без визуального просмотра на основании автоматических контрактов — фаза 01.2 закрыта (01.2-UAT.md complete, 01.2-VERIFICATION.md passed)
- [Ревью планов фазы 2, 2026-11-09]: D-27 ревизован владельцем — строгий линтер = **только oxlint** (categories suspicious/pedantic/perf + frozen-список исключений в .oxlintrc.json; ESLint/airbnb НЕ вводится, 0 новых npm-пакетов); мотиваторы: отказ от 9 dev-пакетов и eslintrc-моста; type-aware в oxlint (tsgolint, 59/61 правил tseslint) требует TypeScript 7+ — проект на 5.9.3, пересмотр после стабилизации TS7. 02-01 переработан под oxlint-only; 02-06/02-CONTEXT/ROADMAP/PATTERNS точечно скорректированы. По итогам ревью подтверждены владельцем ВСЕ 9 планов; ключевые допущения закрыты: A4 — состав урока AND (2 входа, σ+BCE, lr≈0.5, 8 оп, дефолт #scenario=neuron), OQ2 — y-узел уходит с графа вместе с loss-узлом; A6 (гранулометрия D-28б «1 модуль (+типы) на файл», баррел/types.ts легальны) принят по умолчанию — журнализируется в 02-06
- [Phase 02]: [02-01] D-27 реализован в ревизии oxlint-only: категории correctness/suspicious=error + pedantic/perf=warn включены один раз; bring-up закрыт 89 стилевыми правками без изменения вычислений (101 юнит + 11 e2e дважды бит-идентичны); замороженный блок исключений с контрактом «изменения — только по апруву владельца»: react-in-jsx-scope/max-lines-per-function/max-lines/require-unicode-regexp off, no-underscore-dangle allow __run, no-await-in-loop off только для e2e/**; ignorePatterns .claude/** (вендорный GSD-тулинг); кандидат no-non-null-assertion не понадобился; oxlint 1.90→1.92 (~1.92.0), 0 новых пакетов; correctness нашёл реальную находку (exhaustive-effect-deps в StepperBand — эффект переписан на честные deps) — [02-01] D-27 реализован в ревизии oxlint-only: категории correctness/suspicious=error + pedantic/perf=warn включены один раз; bring-up закрыт 89 стилевыми правками без изменения вычислений (101 юнит + 11 e2e дважды бит-идентичны); замороженный блок исключений с контрактом «изменения — только по апруву владельца»: react-in-jsx-scope/max-lines-per-function/max-lines/require-unicode-regexp off, no-underscore-dangle allow __run, no-await-in-loop off только для e2e/**; ignorePatterns .claude/** (вендорный GSD-тулинг); кандидат no-non-null-assertion не понадобился; oxlint 1.90→1.92 (~1.92.0), 0 новых пакетов; correctness нашёл реальную находку (exhaustive-effect-deps в StepperBand — эффект переписан на честные deps)
- [Phase 02]: [Phase 02]: [02-02] D-28а колокация выполнена: 9 тест-файлов + etalon-константы в src/** (git mv, история 94-100%), папки tests/ нет; carve-out границ — boundaries правило (1) exempt'ит только *.test.ts (deep-imports сканируют тесты), oxlint-override src/tensor/**/*.test.ts: group ["*","!vitest","!node:*","!./**","!../**"] — эмпирика oxlint: glob * матчит относительные спецификаторы (негативный тест react→error подтверждает запрет внешних); rule (3) усилен assert'ом carve-out — План 02-02 авторизовал миграционный carve-out (D-27↔D-28, журнализация в 02-06); после активации правила правки .oxlintrc.json — только апрув владельца. Pitfall 4 закрыт types +node (@types/node уже devDep). Вычисления не менялись: 101 юнит + 11 e2e зелёные, bit-инварианты на месте.
- [Phase 02]: [02-03] D-29 реализован: Value и Tensor декомпозированы на класс-контейнер + чистые функции — обратный шаг = данные (BackwardPlan tagged union через TensorInit.plan, без post-hoc-сеттеров) + диспетчеры runBackwardPlan/value-grads; замыкания setBackward/defineBackward/backwardFn удалены (0 вхождений); числовые выражения один-в-один с замыканиями — бит-идентичность доказана инвариантами после каждого файлового хода — Стандарт владельца D-29 «большие файлы → маленькие чистые функции» применён к движку; чистые ядра ops.ts готовы к переиспользованию ScenarioModel (02-04); index.ts не менялся (defineBackward никогда не экспортировался)
- [Phase 02]: [02-07] Сплит runState.ts → types/stepRecords/trainingRun/run/useRunSlice (D-28б) + D-33: window.__run и declare global удалены, DevTools-замена — сниппет dynamic import в src/run/README.md; runState.test.ts → trainingRun.test.ts; 1 модуль на файл, поведение прогона бит-идентично — Структура «модуль = папка с кодом + тесты + README» — постоянный стандарт владельца; сплит готовит run-слой к ScenarioModel (02-04)
- [Phase 02]: [02-08] D-28б/в завершены: 16 UI-компонентов на именованных экспортах (ноль export default в src), README в src/{tensor,run,ui,format}; селекторы e2e и RU-строки не менялись — Стандарт владельца «модуль = папка с кодом + тесты + README» соблюдён на всей кодовой базе
- [Phase 02]: [02-04] D-30 реализован: ScenarioModel/render — единственный источник топологии/формул/нарративов/рендер-меток; buildModel(spec)+ScenarioNet (params() без входов) + walked-опы buildWalk; buildStepRecord генерическая из opMeta; UI (формула/граф/звенья/серии) читает spec.render, NodeBinding для живых чисел; XOR бит-идентичен (etalon без правки, e2e двойной прогон); MLP/OPS_PER_SAMPLE удалены — Трейсер-план фазы: смена носителя (02-05) становится добавлением данных, а не нового UI-слоя; XOR-MLP фазы 3 подключается без дублирования
- [Phase 02]: [02-05] D-31 носитель MVP R1 = «один нейрон»: NEURON_SCENARIO (AND 2 входа, σ+BCE, lr 0.5, веса W=(0.8,0.8) b=−0.8 руками под ŷ₀∈[0.3,0.7], 8 оп), дефолт #scenario=neuron (XOR выбираем — регрессия); активный спец фиксируется по URL до создания прогона (activateScenario), UI-слой не знает какой сценарий активен; e2e 16 проверок на neuron-носителе, DOCS-01/UX-02 верифицированы
- [Phase 02]: [02-09] NFR-02 на neuron тремя ногами: central-difference gradcheck (независимая численная верификация, зелёный ДО констант — порядок в коммитах) → ETALON_NEURON_SAMPLE_1 (self-capture 8 оп, shortest round-trip) → бит-бит инварианты; e2e-пины тестов 1/16 числами из констант (межраннеровый мостик); etalon/invariants параметризованы спеком — фаза 3 подключает XOR-MLP без нового тест-слоя
- [Phase 02]: [02-06] D-32 исполнен: лосс и y-узел ушли с графа обоих сценариев (правка только spec.render — UI не знает про loss-узел), звено L подсвечивает ŷ, dangling-id гейт T-2-10; D-27..D-33 журнализированы в DECISIONS.md, правило апрува линтера — постоянное в AGENTS.md, глоссарий PROJECT.md +7 терминов; DESIGN §9/§9a синхронизированы — Фаза 02 завершена по планам: 9/9, DOCS-01/02 + UX-02 закрыты, далее /gsd-verify-work 02
- [Phase 02 → верификация 1, 2026-11-13]: gaps_found — must-haves 9/9 планов подтверждены (121 юнит / lint 0 / tsc 0 / 16 e2e), но 4 стандарта владельца реализованы в суженной интерпретации: OQ-1 структура не ограничена линтером (max-lines выключены замороженным блоком D-27, правил гранулометрии в oxlint нет — задача не планировалась); OQ-2 папки/экспорты (scenario.ts 21 экспорт, compGraph.ts 18, ui плоская 23 файла — гранулометрия A6 «1 модуль (+типы) на файл» принята по умолчанию без апрува владельца); OQ-3 Value-декомпозиция наполовину (градиенты вынесены в value-grads.ts, forward 8 оп остался методами класса value.ts:50-80 — must_haves 02-03 сформулированы уже суженно); OQ-4 интерфейсы только сценарного слоя (ScenarioModel), у движка контрактов нет, Value = 4 роли в одном классе. Системная причина: сужение на этапе планирования (2026-11-09, пакетный апрув 9 планов) + must_haves писались после сужения + /gsd-verify-work не запускался до 2026-11-13. Фаза не закрывается до disposition владельца (02-VERIFICATION.md §Disposition)
- [Phase 02 → gap-цикл, 2026-11-13]: disposition владельца — OQ-1..4 ВСЕ маршрутом A (gap-планы сейчас); созданы: 02-10-PLAN (gap_ids OQ-3/OQ-4: value-ops/ — 8 per-op модулей forward+localGrad парой, контракт ValueOpContract + таблица CONTRACTS, value.ts = контейнер + генерический runBackward без switch, value-grads.ts удаляется, бит-идентичность инвариантами), 02-11-PLAN (gap_ids OQ-2: ui → 10 подпапок сущностей app/stepper/formula/graph/chain/operation/numbers/dataset/epoch/typography; scenario.ts(21)/history.ts(12)/ops.ts(10)/trace.ts(12)/compGraph.ts(18)/chainLinks.ts(11)/hintData.ts(5)/numbers.ts(4) → домен-папки с баррелами; чистые git mv, testid/RU-строки/тела не трогаются), 02-12-PLAN (gap_ids OQ-1: structure.test.ts — R1 no export default / R2 ui-корень только README / R3 ≤1 не-типового экспорта вне замороженных исключений / R4 дубль границы tensor; гейт тестом — oxlint гранулометрию не умеет, .oxlintrc.json не трогается; docs-sync D-34 ревизует A6-чтение D-28). Порядок 02-10 → 02-11 → 02-12; после SUMMARY — реверификация цикл 2
- [Phase 02 → ревью gap-планов, 2026-11-13]: ревью владельцем трёх планов с правкой по пунктам — 02-10: операции = СВОБОДНЫЕ функции (a: Value, b: Value): Value, из Value уходят ВСЕ методы; внутри op-функции объявлен backwardFn — замыкание чистых локальных производных (массив параллельно parents, БЕЗ incoming и мутаций); chain rule общий в свободной backward(root) (topo + parents[i].grad += partials[i]·v.grad, порядок A→B); CONTRACTS-таблица/интерфейс/switch исключены; op-функции внутренние для src/tensor (index.ts не меняется); принят ulp-дрейф div/log/sigmoid (ассоциация partial·incoming; 1e-12/1e-6); машинные структурные гейты убраны — приёмка ручным ревью владельца. 02-11: ops/ ПО ОПЕРАЦИЯМ (matvec/tanh/sigmoid/bce/add — зеркально value-ops, не по категориям); SegmentId поднимается в run/types.ts (закрыта слой-инверсия run→ui: run/types+trainingRun+history импортировали ui/chainLinks); format — чистый index.ts-баррел + правка 13 импортов; тесты колоцируются в папки сущностей; un-export аудит мёртвых символов (scenarioById, accumulate, LINK_HISTORY_CAP, CHAIN_GEOMETRY_IDS); гранулометрия — мягкая инструкция, НЕ машинный гейт; сплиты = новые файлы (git-история только у чистых mv). 02-12: гейт = бинарный минимум R1 (нет export default) / R2 (корень ui только README) / R4 (tensor './…', не-тесты, carve-out зеркалит oxlint) — без подсчёта экспортов/порогов/списков; D-34 пакетный: гранулометрия-инструкция + Value-замыкания (разрешены в view, запрещены в движке) + ulp-дрейф + ops по операциям + SegmentId + состав гейта; супрессии A6-чтения D-28 и «замыкания удалены» D-29 (только Value-слой); AGENTS.md №6 + новый пункт «Гранулометрия модулей»
- [Phase 02 → 02-10 исполнен, 2026-11-13]: OQ-3/OQ-4 закрыты — value-ops/ 8 операций свободными функциями с backwardFn чистых локальных производных внутри (mul→[b,a], div→[1/b,−a/b²], tanh→[1−out²], sigmoid→[out(1−out)], log→[1/a]); Value = контейнер без методов + свободная backward(root) с общим chain rule (порядок topo/вкладов A→B сохранён); value-grads.ts удалён; ulp-дрейф div/log/sigmoid эмпирически в допусках (121 unit + lint 0 + tsc 0 + 16 e2e). Rule 4-девиация с апрувом владельца: замороженный override oxlint regex '^\.\./' конфликтовал с подпапками ('../value' из value-ops) — заменён на '^(\.\./){2,}' (запрет выхода ЗА src/tensor), boundaries-тест зеркалит резолвом пути; изоляция библиотеки сохранена (ноль импортов из приложения/react, deep-импорт-граница не тронута); журнализация — D-34 в 02-12
- [Phase 02 → 02-11 исполнен, 2026-11-13]: OQ-2 закрыт — tensor: ops/ ПО ОПЕРАЦИЯМ (matvec/add/tanh/sigmoid/bce, зеркально value-ops/) + trace/ домен + backward.ts (accumulate внутренняя); run: scenario/ (types/bindings/xor/neuron/registry, scenarioById внутренняя) + history/ (types/series/session/lossChart/linkHistory, LINK_HISTORY_CAP внутренняя) с баррелами и колоцированными тестами; SegmentId в run/types.ts — слой-инверсия run→ui закрыта (NO-LAYER-INVERSION); format: minus/formatKey/exactRepr + index-баррел (13 импортов); ui: 10 подпапок сущностей, сплиты compGraph→graph/{geometry,inventory}, chainLinks→chain/{links,symbols,geometry} (CHAIN_GEOMETRY_IDS удалён — мёртвый), hintData→numbers/{resolve,hint}, liveValues→chain/liveValues.ts; новое: scenario/bindings.ts — общие фабрики биндингов/рёбер xor+neuron (связный субъект); тела/testid/RU-строки нетронуты (121 unit + lint 0 + tsc 0 + 16 e2e; UI-SUBFOLDERS/MULTI-EXPORT-SPLIT)
- [Phase 02 → 02-12 исполнен, gap-цикл ЗАКРЫТ, 2026-11-13]: OQ-1 закрыт гибридно — src/structure.test.ts (STRUCTURE-GATE): бинарный минимум R1 (нет export default, якорь начала строки — комментарии не матчатся) / R2 (файлы в корне ui — только README) / R4 (tensor не-тесты — только внутрь библиотеки, дубль границы oxlint с D-34-семантикой резолва); негативы R1/R2/R4 (+escape из trace/) подтверждены эмпирически; подсчёта экспортов/порогов НЕТ. D-34 журнализирован пакетно в DECISIONS.md: гранулометрия-инструкция, гейт R1/R2/R4 + апрувованная правка замороженного override ('^(\.\./){2,}' — подпапки tensor легально импортируют корень), Value-операции-функции с backwardFn (замыкания разрешены в view, запрещены в движке Tensor), ulp-дрейф div/log/sigmoid, ops/ по операциям, SegmentId в run; супрессии A6-чтения D-28 и «замыкания удалены» D-29 (только Value-слой). AGENTS.md №6 расширен на structure.test.ts + новый пункт 7 «Гранулометрия модулей»; глоссарий PROJECT.md +4 термина (value-ops/backwardFn, structure-gate, domain folder; value-grads убран). Все 4 OQ disposition A закрыты — фаза готова к реверификации цикл 2 (124 unit + lint 0 + 16 e2e)
- [2026-11-16, владелец — roadmap-ревизия, D-35]: (а) вставлена фаза 2.1 «Правки визуализации графа вычислений» (quick-insert после закрытия 02) — 5 UI-фиксов render-слоя: убрать с графа op:update «W ← W − η·∂L/∂W» (расширение D-32; SGD-шаг, звено W, drill-down не меняются); тултипы NumberHint поверх графа; промежуточный результат не порождает звено-узел (x·w[0,0] = Wx, ребро сразу к «+», b[0] под/над «*»); рамка-нейрон с названием и полупрозрачным фоном, двойной клик = коллапс в квадратный блок x→n→y; квадратные узлы, не влезающее значение — над блоком. Движок и NFR-02 не трогаются. (б) фаза 3 = библиотека ровно из 3 сценариев (1 вход–1 нейрон–1 выход «2x+10»; 2 входа–2 нейрона–1 выход «10x+y»; 2 входа–2 скрытых слоя по 3 нейрона–1 выход, спираль TF) + переключатель сценариев + клиентский роутинг (History API) вместо хэша #scenario= (супрессия строки AGENTS.md «URL несёт только #scenario=» — ревизия AGENTS.md в фазе 3) + блок «Примеры» с режимами отображения (формула/таблица/визуализация TF — состав утвердить на планировании). (в) фаза 4 = shadcn + ресёрч анимаций GSAP/motion/Spline (частичная супрессия D-23; решение по итогам ресёрча; новые пакеты — только sanctioned-чекпойнт AGENTS.md №2; reduced-motion-гейты сохраняются). (г) parking без планов: «Замер понимания и подготовка к пилоту» (бывш. фаза 4; DOCS-06, UX-04), MNIST, сценарии neuron(AND)/XOR («больше наборов данных пока не будет»). Закрытие фазы 02 — только через реверификацию цикл 2 + UAT (не пропускать)
- [Phase 02 → закрыта, 2026-11-16]: реверификация цикл 2 — PASSED (02-VERIFICATION.md, status passed, digest v4 цикла 2): все 4 OQ disposition A закрыты gap-планами (сверено верификатором по коду: value-ops/ 8 модулей, ui 10 подпапок + run-домены, STRUCTURE-GATE R1/R2/R4); авто-прогон 124 unit + lint 0 + tsc 0 + 16 e2e; UAT 3/3 принят владельцем без визуального просмотра по автоматическим контрактам (прецедент 01.2); transition исполнен — DOCS-01/02 → Validated в PROJECT.md, NFR-01..03 → Traceability в REQUIREMENTS.md; SECURITY.md не создавался (адвизори, не блокирует — #4972)
- [Phase 02 → закрыта]: Предупреждения phase.complete разобраны: ссылки SUMMARY на несуществующие пути — исторические (файлы git-mv/раздроблены позднее в 02-07/02-11), правка не требуется; LEARNINGS.md нет — graduation scan пуст
- [Phase 2.1 → UAT-ревью, 2026-11-17]: замечание владельца по фиксy 4 — рамка-нейрон охватывала z/ŷ, веса W/b висели снаружи; исправлено: члены рамок = параметры (w, b) + операции взвешенной суммы («·», «+»), последующие вычисления (z, a1/ô, ŷ), активации σ/tanh и входы — вне рамки (юнит-гейты членства по ролям + «коробки не накрывают не-членов»); коллапс-блок несёт живое z (zPost), drill z, цепь при коллапсе x → n → z → σ → ŷ; XOR: W2/b2/·2/+2 пересобраны правее колонки a1 (cols 7–9, хвост z2→σ→ŷ +1 колонка) — «Нейрон 4» не задевает a1[1]; 140 unit + lint 0 + tsc 0 + 17 e2e двойной прогон бит-идентичен; src/tensor diff 0; DESIGN §9a ревизия, UAT/STATE обновлены — ждёт повторной проверки владельцем
- [Phase 2.1 → закрыта, 2026-11-17]: фикс рамки-нейрона апрувлен владельцем (D-36 — аменд фикса 4 D-35, журнализирован в DECISIONS.md); UAT 3/3 complete (тесты 1–2 — без замечаний ревью + автоматические контракты; тест 3 — замечание → исправление → апрув); ROADMAP/STATE/state.json переведены на фазу 3 «Сценарии, клиентский роутинг и лекционный режим» (ревизия D-35: 3 сценария, History API вместо #scenario=, режимы «Примеров»; состав операций/лоссов/lr/стартовых весов — утверждаются на планировании с апрувом владельца)
- [2026-11-17, владелец — roadmap-ревизия, D-37]: фазы 3 и 4 поменяны местами (аменд порядка D-35; состав и критерии фаз не меняются): фаза 3 = «shadcn и анимация действий» (Depends on 2.1), фаза 4 = «Сценарии, клиентский роутинг и лекционный режим» (Depends on 3). Мотив: UI-платформа до сценарной библиотеки — 3 сценария, переключатель, режимы «Примеров» и роутинг строятся сразу на финальной компонентной базе (shadcn), без переделки свежепостроенных экранов при поздней миграции. Кандидаты точек анимаций на экранах сценариев (переключатель, режимы «Примеров») → переоценка на планировании фазы 4. Синхронизированы: ROADMAP/STATE/state.json, REQUIREMENTS обоих уровней (traceability: DOCS-03..05/UX-03 → Phase 4; DOCS-06/UX-04 → Parking D-35), PROJECT (Key Decisions + контекст), DESIGN («анимации — фаза 3»), DECISIONS.md (D-37)
- [Phase 03]: [03-01] Пакетный апрув исполнен: approve-exact-list — cva/clsx/tailwind-merge/tw-animate-css + radix tooltip/collapsible точными версиями, Q1-политика «а» (пакет cn не ставится). Поколение реестра CLI 4.23.0 импортирует пакет cn и монопакет radix-ui — оба сняты, cn локальный в kit/utils, Slot/asChild вычищен (D-44). pnpm dlx блокирован корп-зеркалом (electron-to-chromium карантин) — CLI через npx с публичным реестром, генерация каноническая. — AGENTS.md №2 sanctioned-чекпойнт; Q1-риск поколения реестра (RESEARCH §1.5) реализовался и отработан по апрув-политике владельца
- [Phase 03]: [03-02] Агрессивная замена D-38 исполнена: все пересобираемые примитивы на ките (Card+Header/Title=h2/Action, Kbd, Button toggle/icon-sm/quiet), мёртвый CSS удалён (.btn/.card/.kbd-семейства). Скрин-ревью владельцем — approved по D-49 (стилистика сохранена, не pixel-perfect). CardTitle=h2 — семантика заголовков сохранена; .link-close остался компакт-модификатором. — D-38+D-49 закрыты; e2e 17 ×2 бит-идентичен без правок селекторов
- [Phase 03]: [03-03] Пилоты D-40 закрыты: radix Tooltip покрыл контракт NumberHint (дождь/края/touch машинно, e2e 18), Collapsible воспроизвёл <details> c нативным open-зеркалом (атрибут+DOM-свойство, триггер summary через asChild). Вердикт владельца delay-200-remove-floating исполнен: @floating-ui/react удалён (бандл не изменился — tree-shaken; floating-ui-dom транзитивно у radix-popper). Pitfall 4 закрыт машинно (animation-name===none на kit enter/exit). — e2e :282/:295 работают без правок — риск-флаг PATTERNS снят конструкцией
- [Phase 03]: [03-04] D-50: движок анимаций = motion 14.14.0 (выбор владельца, отдельный пакетный апрув; css-only рекомендация отклонена, GSAP — лицензионно, Spline — D-45; частичная супрессия D-23). Точка 2 D-47: коллапс рамки-нейрона — AnimatePresence, интерполяция translate к центру блока (dx/dy из детерминированной геометрии, origin-агностично, без DOM-измерений) + opacity, 250 мс ease-in-out, interrupt-restart by design; MotionConfig reducedMotion=user на корне; print-гейт расширен; e2e 19 (per-point ассерты, Pitfall 5). gz +48.33 (172.02). — JS-анимации невидимы CSS-гейту — поверхность детерминизма закрыта per-point ассертами конечных состояний + конечностью анимаций
- [Phase 03]: [03-05] Моушн-язык фазы собран: travel-гало (лента/строка «Примеров»/якорное кольцо шага — единый паттерн «цель из структуры + CSS 250 мс»), волна backprop с delay-каскадом (--flow-i × 60 мс), fade+rise значений; print/reduced-motion гейты финализированы, DESIGN §8 + D-50. Ревью владельца — 4 живые итерации: зум (transition на svg-канвасе, кнопки 34×40), «Примеры» (гало строки), обводка (якорное кольцо переезжает, узловые stroke — как было); итог approved. Гало-переезд = универсальный паттерн подсветки-приезда. — Каждая итерация закрыта живой браузерной верификацией интерполяции + полными гейтами (20 e2e ×2 бит-идентичен)

- [Phase 03 → закрыта, 2026-11-19]: полный verify-цикл — UAT 22/22 (16 automated-coverage + 6 owner-confirmed: cold-start, авто-покрытие 03-01/03/04, стилистика D-49, градус D-48), SECURITY.md создан (threats_open 0, ASVS L1, 15 угроз закрыты), UI-REVIEW 21/24 (3 приоритетных фикса — tooltip-токены, print .graph-canvas, мёртвый .samples-*), code review 0 critical / 2 warning / 3 info (disposition 5/5 open — advisory), regression gate 144/144, VERIFICATION passed (8/8 must-haves, fingerprint 42 файла, 1 owner-override запрета 03-04 снят самим владельцем); transition — ROADMAP/STATE → фаза 4, NFR-01..03 добавлены в Traceability

### Pending Todos

- `.planning/todos/pending/deferred-h2-h3-validation.md` — отложенный этап H2/H3 (сбор данных + вердикт). **Активация: только явный запрос владельца, после завершения разработки; в планы фаз не включать** (D-24).

### Blockers/Concerns

None. Фаза 03 закрыта (2026-11-19: UAT 22/22, VERIFICATION passed 8/8, SECURITY threats_open 0, регрессий нет); advisory-находки 03-REVIEW (WR-01 halo-переизмерение при лекционном режиме, WR-02 landmark-семантика, IN-01..03) — кандидаты в фазу 4/backlog, не блокируют. Следующий шаг — обсуждение/планирование фазы 4.

### Roadmap Evolution

- Phase 1.1 inserted after Phase 1: Архитектурный рефакторинг R1–R5 (URGENT)
- Phase 01.2 inserted after Phase 01.1 (2026-11-05): Формула-хребет и история звена — UI-правки по ТЗ владельца (9 пунктов), чтобы не смешивать с фазой 2; фаза 2 стартует отдельно после закрытия 01.2
- Phase 2.1 inserted after Phase 2 (2026-11-16): Правки визуализации графа вычислений — 5 UI-фиксов владельца (D-35)
- Phase 3/4 перепрофилированы (2026-11-16, D-35): фаза 3 — «Сценарии, клиентский роутинг и лекционный режим» (библиотека из 3 сценариев, роутинг вместо хэша, режимы «Примеров»); фаза 4 — «shadcn и анимация действий»; «Замер понимания и подготовка к пилоту» → parking
- Phase 3/4 поменяны местами (2026-11-17, D-37): сначала «shadcn и анимация действий» (фаза 3), затем «Сценарии, клиентский роутинг и лекционный режим» (фаза 4) — UI-платформа до сценарной библиотеки; состав фаз не меняется

## Deferred Items

| Category | Item | Status | Deferred At | Milestone |
|----------|------|--------|-------------|-----------|
| validation | H2/H3: 5 проблем-интервью + 5–8 юзабилити-сессий, агрегаты EVIDENCE.md, go/no-go-вердикт (бывш. Tasks 3–4 плана 01-04), фиксация в STATE/DECISIONS | Отложено решением владельца (D-24); инструменты готовы, пороги зафиксированы; активация — только явный запрос, после фаз 2–4 | 2026-11-05 | post-development (до пилотов) |
| scope | Замер понимания и подготовка к пилоту (бывш. Phase 4): pre/post-тест (DOCS-06), анонимная аналитика North Star, доступность, харденинг/деплой | Parking по D-35 (2026-11-16) — без даты и планов; возврат по явному запросу владельца | 2026-11-16 | post-phase-4 |
| scope | Датасеты и сценарии за пределами библиотеки 3 сценариев: MNIST, neuron(AND), XOR | Parking по D-35 (2026-11-16): «больше наборов данных пока не будет»; конкретных планов нет; эталон-регрессии движка в тестах остаются | 2026-11-16 | future |

(v2-требования — CONSTR-01..03, GROWTH-01, B2B-01 — трекаются в REQUIREMENTS.md § v2, вне roadmap.)

## Session Continuity

Last session: 2026-11-20T12:23:16.228Z
Stopped at: Phase 4 UI-SPEC approved
Resume file: /Users/anton.trusov/extGit/opus-hw/.planning/phases/04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20/04-UI-SPEC.md
