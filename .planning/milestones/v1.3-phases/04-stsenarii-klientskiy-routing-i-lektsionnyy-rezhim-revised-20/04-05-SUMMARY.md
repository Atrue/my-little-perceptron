---
phase: 04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20
plan: "05"
subsystem: ui
tags: [tabs, radix, svg, scatter, tooltip, dataset-modes, e2e, determinism]

# Dependency graph
requires:
  - phase: 04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20
    provides: "04-01/04-02: спеки 3 уроков с datasetMeta + движок mse/identity; 04-03: kit Tabs; 04-04: клавиатурный guard tablist в StepControls"
provides:
  - Режимы «Примеров» (D-60/D-61/D-63): kit Tabs «Формула»/«Таблица»/«График», дефолт «Таблица», сброс при смене урока
  - Режим «Формула» для линейных уроков из datasetMeta
  - Чистая раскладка scatterLayout + SVG ScatterView (D-62) с travel-гало и NumberHint-тултипами
  - Вердикт correct per-loss в TrainingRun (mse |ŷ−y| ≤ 0.5; bce без изменений)
  - e2e-блок режимов (проверки 26–29)
affects: [04-06, 04-07]

# Actuals (#2632) — pairs with the plan's `estimate` (60000 tokens, low confidence)
actuals:
  tokens: 13629 # chars/4 over files actually changed (54516 chars / 8 файлов)
  tasks: 3
  commits: 4 # MEASURED: git rev-list --count 55700ce..HEAD

plan_head_before: 55700ce2cd24bd192500575a1c0b488a65a14396
plan_head_after: 5129582825c988ab20867069a46de7a59554d47c

# Tech tracking
tech-stack:
  added: [] # пакеты не ставились: kit Tabs 04-03 + NumberHint 03-03 потребляются как есть (T-04-SC)
  patterns:
    - "Чистая раскладка → SVG-рендер: scatterLayout(samples, viewBox) без DOM-измерений; одинаковый датасет → бит-идентичная картина (юнит-гейт)"
    - "Travel-гало в SVG — единый элемент с transform-transition 250 мс, ретаргет при смене sampleIndex (паттерн 03-05 .samples-row-halo)"
    - "Сброс режима сменой урока — state {lessonId, mode}: при несовпадении lessonId режим выводится из дефолта прямо в рендере, без эффекта"
    - "Один предикат вердикта на таблицу/тултипы/точность эпохи — TrainingRun.isCorrect ветвится по spec.loss.kind"

key-files:
  created:
    - src/ui/dataset/scatterLayout.ts
    - src/ui/dataset/scatterLayout.test.ts
    - src/ui/dataset/ScatterView.tsx
  modified:
    - src/ui/dataset/ExamplesPanel.tsx
    - src/run/trainingRun.ts
    - src/run/trainingRun.test.ts
    - src/index.css
    - e2e/smoke.spec.ts

key-decisions:
  - "Семантика осей per-урок (RESEARCH Pattern 4): урок 1 (1 вход) — ось Y = цель y, точки лежат на возрастающей прямой «формула видна глазами»; уроки с 2 входами — ось Y = вторая координата x₂; ось Y математическая (вверх)"
  - "scatterMap — единый маппинг данных → viewBox для раскладки и рендера тиков (один источник координат, детерминизм)"
  - "Панели режимов приезжают fade+rise (.sample-arrive) — Анимационный контракт UI-SPEC (смена режима ≤ 200 мс ease-out); класс в print-гейте"
  - "Гало-класс .sample-scatter-halo добавлен в print-блок явно; reduced-motion гасит его глобальным *-селектором гейта (список классов из плана 893-905 — устаревшая посылка: с финализации 03-05 гейт универсальный)"

patterns-established:
  - "TDD на чистой раскладке: RED-коммит с компилирующимся скелетом (падает на ассертах запланированного поведения) → GREEN-коммит (4fb6f87 → e58eab2)"
  - "e2e-доказательство scatter: счёт точек = размеру датасета, классы pos/neg через data-class, кадр scatter в baseline — детерминизм растеризации нового вида"

requirements-completed: [DOCS-03, DOCS-05, UX-03]

coverage:
  - id: D1
    description: "Переключатель режимов (D-60/D-61/D-63): kit Tabs samples-modes, состав per-урок (спираль без «Формулы» + мета-строка генерации), дефолт «Таблица», сброс к дефолту при смене урока"
    requirement: DOCS-03
    verification:
      - kind: e2e
        ref: "e2e/smoke.spec.ts#26) режимы «Примеров»: дефолт «Таблица», состав per-урок, «Формула» из datasetMeta (D-60/D-61/D-63)"
        status: pass
      - kind: e2e
        ref: "e2e/smoke.spec.ts#29) сброс режима при смене урока (D-59) + клавиатурный приоритет tablist"
        status: pass
    human_judgment: false
  - id: D2
    description: "Режим «Формула» (линейные уроки): формула datasetMeta крупным моно + мета-строка диапазона, статичная справка"
    requirement: DOCS-03
    verification:
      - kind: e2e
        ref: "e2e/smoke.spec.ts#26) режимы «Примеров» — «Формула» из datasetMeta + aria-selected"
        status: pass
    human_judgment: false
  - id: D3
    description: "Чистая раскладка scatterLayout: бит-идентичность при повторе, границы данных ± 1, вырожденные датасеты не бросают, целочисленные тики, классы точек по y"
    requirement: DOCS-03
    verification:
      - kind: unit
        ref: "src/ui/dataset/scatterLayout.test.ts#scatterLayout: детерминизм / границы и семантика осей per-урок / тики / классы точек (11 тестов)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Режим «График»: SVG scatter (samples-scatter) — квадратная канва, перекрестие нулей, тики, точки r=4 (нейтральные / pos/neg Okabe-Ito); линия модели, граница и лосс-поверхность НЕ рисуются"
    requirement: DOCS-03
    verification:
      - kind: e2e
        ref: "e2e/smoke.spec.ts#27) «График»: scatter рендерит датасет (9/50), оси с целыми тиками, классы pos/neg спирали"
        status: pass
    human_judgment: false
  - id: D5
    description: "Гало текущего примера (D-62): мятное кольцо на точке текущего сэмпла, переезд по «Шаг», согласованность со строкой таблицы; клик по точке не выбирает пример"
    requirement: DOCS-03
    verification:
      - kind: e2e
        ref: "e2e/smoke.spec.ts#28) гало scatter: переезд по «Шаг», согласованность с таблицей; тултип точки; клик не выбирает (D-62)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Тултипы NumberHint tier-1 на точках: «пример N», координаты моно, цель y, живое ŷ + вердикт"
    verification:
      - kind: e2e
        ref: "e2e/smoke.spec.ts#28) гало scatter — тултип точки"
        status: pass
    human_judgment: false
  - id: D7
    description: "Вердикт correct per-loss: MSE |ŷ−y| ≤ 0.5 (апрув 04-01 «ж»), BCE — прежний порог 0.5; один предикат на таблицу/тултипы/точность эпохи"
    requirement: DOCS-03
    verification:
      - kind: unit
        ref: "src/run/trainingRun.test.ts#TrainingRun: вердикт correct per-loss (04-05) — mse вне порога / mse в пороге / bce не тронут"
        status: pass
    human_judgment: false
  - id: D8
    description: "Анимационные гейты (DOCS-05): scatter-гало и приезд панелей гасятся reduced-motion/print; лекционный --diag-scale применяется к подписям scatter"
    requirement: DOCS-05
    verification:
      - kind: other
        ref: "src/index.css — .sample-scatter-halo и .sample-arrive в print-блоке (916+), reduced-motion — универсальный *-селектор (908); e2e идёт под emulateMedia reducedMotion, двойной прогон бит-идентичен"
        status: pass
    human_judgment: false
  - id: D9
    description: "Визуальная достаточность режимов: картинка спирали «как у TF» (0.75 оборота — решение план-ревью «г»), читаемость Okabe-Ito классов и мятного гало, мобильный тир (скролл таблицы, квадрат scatter, hit-зоны) — UX-03"
    requirement: UX-03
    verification: []
    human_judgment: true
    rationale: "Автоматика доказывает счёт точек/классы/детерминизм растеризации, но не эстетику картинки датасета и мобильную читаемость — решение план-ревью «г» прямо назначает скрин-ревью картинки датасета в UI-REVIEW фазы"

# Metrics
duration: 40min
completed: 2026-11-24
status: complete
---

# Phase 04 Plan 05: Режимы «Примеров» Summary

**Карточка «Примеры» показывает датасет тремя способами — «Формула» (линейные уроки), «Таблица» (прежний контракт) и «График» (SVG-scatter с чистой раскладкой, travel-гало текущего примера и NumberHint-тултипами), вердикт ✓ стал per-loss; e2e 29/29 двойным прогоном бит-идентичны.**

## Performance

- **Duration:** ~25 min исполнитель (коммиты 10:03–10:21 +03:00, 2026-11-24); close-out оркестратором — 15:03Z → 17:02Z wall-clock (с паузами на квоту провайдера)
- **Started:** 2026-11-24T07:03:54Z (первый коммит `4132bf3`; чтение контекста — ранее)
- **Completed:** 2026-11-24T17:02Z (close-out оркестратора)
- **Tasks:** 3 of 3
- **Files modified:** 8 (3 созданы, 5 правлены; +832/−80 строк) — строго `files_modified` плана
- **Гейты (независимо перепроверены оркестратором на HEAD `5129582`):** pnpm test 211/211 (+14: 11 scatterLayout, 3 trainingRun) · pnpm lint 0 errors (warnings — baseline) · pnpm build ✓ · pnpm e2e 29/29 ×2 бит-идентичны (19 скриншотов, hash каталога `3b53c9c779206991` — совпадает с hash в теле коммита `5129582`); маркеры MODES-WIRED / SCATTER-WIRED / HALO-GATED / E2E-MODES / GATES-UNTOUCHED выведены

## Accomplishments

- **Tabs-обёртка режимов (D-60/D-61/D-63):** kit Tabs (`samples-modes`) под шапкой карточки; триггеры «Формула»/«Таблица»/«График» по составу урока — у спирали вкладки «Формула» нет, мета-строка генерации из `datasetMeta.note` видима постоянно; дефолт — «Таблица» у всех; смена урока возвращает дефолт (reload-семантика D-59).
- **Режим «Формула» (`samples-formula`):** поверхность container-lowest, формула `datasetMeta.formula` крупным моно ×1.25 (tabular-nums) + мета-строка диапазона; статичная справка без интерактивных привязок.
- **Режим «Таблица» (`samples-table-view`):** прежний контракт без изменений — testid, гало строки, ŷ/вердикты, overflow-x (проверка 15 осталась зелёной на своём носителе).
- **scatterLayout — чистая функция** (без DOM/окна): samples → точки/оси/тики; границы данных min/max ± 1, вырожденные датасеты не бросают; семантика осей per-урок; 11 юнитов, включая бит-идентичность двойного вызова.
- **ScatterView (`samples-scatter`):** квадратная SVG-канва (role img, aria-label из `datasetMeta.note`), перекрестие нулей hairline, тики JBM 10px × `--diag-scale`, точки r=4 (линейные — нейтральные; спираль — pos `#009E73` / neg `#D55E00` Okabe-Ito, класс продублирован текстом тултипа), focusable-якоря ≥ 16px. Линия модели, разделяющая граница и лосс-поверхность не рисуются (prohibition).
- **Гало текущего примера (D-62):** `.sample-scatter-halo` — кольцо r=8 stroke primary 2px + тинт 10%, transform-transition 250 мс cubic-bezier(0,0,.2,1), ретаргет по «Шаг»; таблица и scatter подсвечивают один и тот же пример.
- **Тултипы точек:** NumberHint tier-1 — «пример N», координаты моно, цель y, живое ŷ + вердикт per-loss; клик/тап по точке пример не выбирает (forward-only).
- **Вердикт per-loss:** `TrainingRun.isCorrect` — mse `|ŷ−y| ≤ 0.5` (апрув 04-01 «ж»), bce без изменений; тот же предикат кормит `epochCorrect`/точность и историю сэмплов.
- **Анимационные гейты (DOCS-05):** гало-класс и приезд панелей — в print-блоке; reduced-motion гасит глобально; e2e под emulateMedia reducedMotion + DPR 2 — двойной прогон бит-идентичен, кадр scatter в baseline.
- **e2e 26–29:** дефолт/состав per-урок/«Формула»; scatter 9 и 50 точек, оси/тики, классы pos/neg 25/25; гало-переезд + согласованность с таблицей + тултип + «клик не выбирает»; сброс режима при смене урока + клавиатурный приоритет tablist (guard 04-04 сработал без правок слушателя).

## Task Commits

Each task was committed atomically (gates green per commit):

1. **Task 1: correct-предикат per-loss + Tabs-обёртка + режим «Формула»** — `4132bf3` (feat)
2. **Task 2 (tdd): scatterLayout + ScatterView + гейты анимаций** — `4fb6f87` (test, RED: компилирующийся скелет, 8 целевых тестов падают на ассертах) → `e58eab2` (feat, GREEN: 11/11)
3. **Task 3: e2e режимов** — `5129582` (test)

## Decisions Made

- **Семантика осей per-урок (RESEARCH Pattern 4):** урок 1 (1 вход) — ось Y = цель y: точки лежат на возрастающей прямой, «датасет-формула видна глазами»; уроки с 2 входами — ось Y = вторая координата x₂. Ось Y математическая (вверх), перекрестие нулей — только когда 0 в границах.
- **scatterMap — единый маппинг** данных → viewBox для раскладки и рендера тиков: один источник координат (T-04-15 — раскладка без DOM-измерений).
- **Сброс режима без эффекта:** state карточки `{lessonId, mode}` — при несовпадении `lessonId` режим выводится из дефолта прямо в рендере (план формулировал «эффект»; результат тот же — reload-семантика D-59, без лишнего кадра).
- **Приезд панелей fade+rise (`.sample-arrive`)** — Анимационный контракт UI-SPEC («смена режима ≤ 200 мс ease-out»); класс в print-гейте.
- **Гало-класс в гейтах:** в print-блок добавлен явно; reduced-motion гасит его универсальным `*`-селектором гейта (посылка плана про «список классов 893-905» устарела — с финализации 03-05 гейт глобальный; прецедент `.samples-row-halo` стоит так же).

## Deviations from Plan

**Неисполненных пунктов плана не обнаружено.** Состав изменений строго соответствует `files_modified` (8 файлов), маркерные гейты TASK 1–3 выведены, все acceptance-критерии покрыты юнитами/e2e.

_Регистрация происхождения:_ исполнитель завершил и закоммитил все 3 задачи (тело последнего коммита фиксирует e2e 29/29 ×2, hash `3b53c9c7`), но его сессия оборвалась по квоте провайдера до записи SUMMARY. Сводка составлена оркестратором по телам коммитов и коду; разделы Decisions/Deviations восстановлены, а не написаны исполнителем — верификатору сверять их с кодом.

---

**Total deviations:** 0 auto-fixed
**Impact on plan:** нет — план исполнен как написано (с точностью до двух реализационных трактовок, перечисленных в Decisions).

## Issues Encountered

- **Обрыв сессии исполнителя (usage limit 5h)** после коммита `5129582`: SUMMARY/tracking не были записаны агентом. Оркестратор выполнил close-out вручную (safe-resume «close out manually»): все гейты перезапущены независимо на HEAD, результат совпал с записанным в коммите (e2e hash `3b53c9c779206991`).
- Первый замер «бит-идентичности» оркестратора был недействительным (неверный путь к baseline — 0 файлов); повторён по реальному каталогу `e2e/screenshots` (19 файлов), совпал с hash исполнителя.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Готово для 04-06 (замена носителя: удаление neuron/xor, дефолт → lesson-1-line, e2e-распределение по апруву «е»): режимы «Примеров» не зависят от интерим-спеков; вкладка «Таблица» — преемник проверки 15.
- Готово для 04-07 (docs-sync: D-60/D-61/D-62/D-63 — журнализация).
- Блокеров нет. Кандидат в UI-REVIEW фазы: картинка спирали (решение «г» — скрин-ревью backstop) и мобильный тир режимов (D9).

## Self-Check: PASSED

- Файлы: scatterLayout.ts / scatterLayout.test.ts / ScatterView.tsx существуют; все key-files modified на диске (git diff 55700ce..HEAD — 8 файлов)
- Коммиты 4132bf3/4fb6f87/e58eab2/5129582 — предки HEAD (ledger 55700ce, 4 коммита)
- Гейты финального состояния (оркестратор, 2026-11-24): pnpm test 211/211 · pnpm lint 0 errors · pnpm build ✓ · pnpm e2e 29/29 ×2 бит-идентичны; маркеры MODES-WIRED / SCATTER-WIRED / HALO-GATED / E2E-MODES / GATES-UNTOUCHED выведены
- Freeze-файлы (.oxlintrc.json, src/structure.test.ts) и src/tensor — без изменений с 55700ce

---
*Phase: 04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20*
*Completed: 2026-11-24*
