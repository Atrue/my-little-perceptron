# Phase 4 — UI Review

**Audited:** 2026-11-25
**Baseline:** 04-UI-SPEC.md (approved, gsd-ui-checker 2026-11-20) + DESIGN.md §2/§3/§4/§8/§9a/§10
**Screenshots:** not captured (no dev server on localhost:3000/5173/8080 — code-only audit)
**Interaction captures:** off (workflow.ui_interaction_capture is false)

> Метод: статический код-ревью реализованного фронтенда (`src/ui/**`, `src/index.css`, `src/run/url.ts`, спеки уроков) против контракта UI-SPEC. Все выводы о рендере — код-derivед; скрин-бэктопы фазы (картинка спирали «как у TF», плотность графа 62 узла, мобильный тир UX-03, D9 04-05 / D9 04-06) остаются на визуальном решении владельца.

---

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 3/4 | Все CTA/титулы/слаги контракта — точно; мета-строки датасетов расходятся с предложениями спека (спираль: сырая формула генератора + «сид 42» вместо «2 рукава × 25 точек · 0.75 оборота · шум 0.1»), в тултипе точки — жаргон «класс pos» |
| 2. Visuals | 3/4 | Иерархия и новый кит точны (единственный Display-h1, underline 2px primary, точка-лидер, запрет линии модели соблюдён); сырые 17-значные числа спирали и перекрытие подписей рамок рёбрами ломают читаемость плотного урока 3 |
| 3. Color | 3/4 | 0 хардкодов, акцент ровно по закрытому списку, Okabe-Ito — вне 60-30-10; два НОВЫХ кит-файла (tabs, dropdown-menu) притащили shadcn `dark:`-варианты — при светлой теме ОС неактивная вкладка fallбэчится на `text-foreground/60` вместо on-surface-variant (D-44-прецедент фазы 03 — 0 `dark:`) |
| 4. Typography | 3/4 | Все ролевые привязки спека реализованы (16/400 имя урока, 12/600 вкладки, 12/400 моно-мета, 10px×`--diag-scale` тики, лекция только через переменные); в одном тултипе — два формата чисел (deferred №11), datasetLabel в CardAction — 600 вместо декларированных 400 |
| 5. Spacing | 3/4 | Все новые элементы на шкале 4/8/16 (пункт меню 8×16, TabsList p-1/gap-1/min-h-10, шапка gap-1); отступ тика scatter — 12/6px вместо зафиксированных в спеке 4px (xs) |
| 6. Experience Design | 3/4 | Полное покрытие состояний по контракту (кламп URL + канонизация query/hash, «н/д», клавиатурный приоритет, гейты reduced-motion/print, фокус на триггер, краш смены урока 04-06 закрыт RED-e2e в 04-08); открытый стаб WINDOWS #10 (тултипы градиентов активаций спирали) |

**Overall: 18/24**

---

## Top 3 Priority Fixes

1. **Сырые 17-значные числа спирали в «Результате» и таблице «Примеров»** (deferred №5) — `sample.x[i]`/`sample.y` рендерятся без форматирования: `0.02022075038403273` в фокус-карточке и в ячейках таблицы; ломает числовую иерархию и дон't «стена цифр» (DESIGN.md §10) на флагманском уроке 3 — завернуть в `formatKey`/точность урока: `src/ui/dataset/ResultPanel.tsx:63,69`, `src/ui/dataset/ExamplesPanel.tsx:167,169`.
2. **Мета-строка спирали показывает сырую формулу генератора и сид** — «спираль TF: r = i/n·5 · t = 0.75·i/n·2π + ΔT · шум U(−1,1)·0.1 · сид 42» (`src/run/scenario/spiral.ts:615`) против читаемого предложения спека «2 рукава × 25 точек · 0.75 оборота · шум 0.1»; строка вдобавок служит aria-label всего scatter (`ScatterView.tsx:90`) — заменить на утверждённую копию (заодно выровнять note урока 1, `lesson1.ts:203`, с «x ∈ {−4 … 5} · 10 примеров»).
3. **Вычистить `dark:`-варианты из двух новых кит-файлов** (`src/ui/kit/tabs.tsx:81-83`, `src/ui/kit/dropdown-menu.tsx:88`) — проект dark-only без механизма `.dark`/`@custom-variant` (D-25), поэтому `dark:text-muted-foreground` не срабатывает при светлой теме ОС и неактивная вкладка рендерится `text-foreground/60`, а не контрактным on-surface-variant; кит фазы 03 — 0 `dark:` (прецедент D-44-очистки). Каталог «каждый следующий `shadcn add` — diff-merge с этой пометкой» дополнить пунктом «снять `dark:`-варианты».

---

## Detailed Findings

### Pillar 1: Copywriting (3/4)

**Контракт выполнен точно:**
- CTA без изменений: «Шаг» / «Следующая эпоха» / «Сброс» / «Запустить эпоху» — `src/ui/stepper/StepControls.tsx:63,73,84,94`; «Лекционный режим» — `App.tsx:150`; статус-бар «Эпоха N · пример N · шаг N» — `App.tsx:245-251`.
- Имена уроков и datasetLabel — байт-в-байт утверждённые: «Урок 1 · Прямая: y = 2x + 10» / «Урок 2 · Плоскость: z = 10·x₁ + x₂» / «Урок 3 · Спираль: два класса» (`lesson1.ts:200`, `lesson2.ts:209`, `spiral.ts:612`); «10 точек: y = 2x + 10» / «9 точек сетки 3×3» / «50 точек · 2 рукава» (`lesson1.ts:201`, `lesson2.ts:210`, `spiral.ts:613`).
- `document.title` = «\<имя урока\> — Backprop без магии», обновляется при смене — `App.tsx:116-118`. Вкладки «Формула/Таблица/График» — `ExamplesPanel.tsx:100-109`; у спирали «Формула» скрыта (D-60) — `hasFormula` по `datasetMeta.formula` (`ExamplesPanel.tsx:52`).
- Вердикт ✓/✗ per-loss согласован во всех трёх потребителях (таблица/тултип/«Результат» — один предикат `isCorrect`): `ExamplesPanel.tsx:180-184`, `ScatterView.tsx:71`, `ResultPanel.tsx:42-47`. RU-first соблюдён (единственные латинские строки — клавиши `Space`/`Esc` и символы формул — легитимны).
- Смена урока без подтверждения, галочек «завершён» и disabled — нет (D-58/D-59): `LessonMenu.tsx` — только RadioGroup с `aria-checked`.

**Отклонения (WARNING):**
- **Мета-строки датасетов расходятся с предложениями UI-SPEC** (графа «Режим Формула»/«Описание генерации»): урок 1 — «10 точек: x от −4 до 5, ответ по формуле без шума» (`lesson1.ts:203`) вместо «x ∈ {−4 … 5} · 10 примеров»; спираль — техническая формула генератора + «сид 42» (`spiral.ts:615`) вместо «2 рукава × 25 точек · 0.75 оборота · шум 0.1» (см. Top Fix 2). Урок 2 — точно: «сетка {−1, 0, 1}² · 9 примеров» (`lesson2.ts:212`).
- **Внутренние токены классов в RU-копии тултипа**: «· класс pos» / «· класс neg» (`ScatterView.tsx:62`) — для студента это жаргон; спек требует дублировать класс текстом, но не именем внутренней константы. Варианты: «класс 1»/«класс 0» (совпадает с колонкой y таблицы) или «+»/«−».
- **Доступное имя меню** — radix перезаписывает `aria-label="Уроки"` через `aria-labelledby` триггера: скринридер объявит меню «Выбор урока», не «Уроки» (`LessonMenu.tsx:49,56`; отклонение задокументировано в 04-04 как осознанное, остаётся расхождением с графой Copywriting).

### Pillar 2: Visuals (3/4)

**Контракт выполнен:**
- Заголовок — единственный Display-элемент, `truncate` сохранён, триггер меню сразу справа на gap-1 (`App.tsx:129-131`); иконка триггера `unfold_more` 20px color outline (`index.css:194-209`), Material Symbols — единственный источник иконок, lucide отсутствует (D-41).
- Иконки карточек парные с `aria-hidden` + текстовый CardTitle; иконно-текстовый триггер меню имеет `aria-label="Выбор урока"` (`LessonMenu.tsx:49`).
- Активная вкладка — on-surface + мятное подчёркивание 2px (`after:h-0.5` + `after:bg-primary`, `ExamplesPanel.tsx:100-108` + `tabs.tsx:84`); пункт меню — мятная точка-лидер 8px только у текущего, глиф-радио кита скрыт (`index.css:246-258`); никаких галочек/«рекомендуемого» (D-58) — подтверждено кодом.
- Scatter: квадратная канва container-lowest, hairline-оси `outline-variant`, без сетки, r=4, гало r=8 stroke 2 + тинт 10% (`ScatterView.tsx`, `index.css:1157-1195`); линия модели/граница/лосс-поверхность не рисуются (запрет соблюдён — в компоненте нет ни одной линии модели).
- Режим «Формула»: контент по центру, моно ×1.25 `tabular-nums`, nowrap (`ExamplesPanel.tsx:121-129`).

**Отклонения (WARNING):**
- **Сырые 17-значные входы/цель спирали** (deferred №5) — визуальный шум в двух карточках (см. Top Fix 1).
- **Подписи рамок спирали местами перекрыты рёбрами** (находка 04-06, открыто) — читаемость плотной сети 62 узла / 7 рамок без скриншота не верифицируется; бэктоп D9 04-06 остаётся на скрин-ревью владельца.
- Неактивная вкладка при светлой теме ОС — `text-foreground/60` вместо on-surface-variant (детали в Pillar 3; визуально чуть светлее и холоднее остальной «приборной» шкалы вторичного текста).

### Pillar 3: Color (3/4)

**Контракт выполнен:**
- 0 хардкод-цветов в `.tsx` (grep `#[0-9a-f…]|rgb(` по src — пусто, кроме тестов); все новые поверхности/тексты — токены: канва scatter `--color-surface-container-lowest`, оси `--color-outline-variant`, тики и нейтральные точки `--color-on-surface-variant` (`index.css:1157-1184`).
- Акцент ровно по закрытому списку спека: кольцо гало (stroke primary 2 + 10% tint — `index.css:1191-1195`), индикатор вкладки (`after:bg-primary`), точка-лидер меню (`index.css:257`); вердикт ✓ `text-primary` / ✗ `text-error` — прежняя семантика. Линейные точки — нейтральные (данные, не акцент ✓), спираль — Okabe-Ito `--color-pos`/`--color-neg` вне 60-30-10 (`index.css:70-73`), класс дублирован текстом тултипа. Меню — `popover`→container-high, hover `accent`→container-high (токен-мост `index.css:109-133`; контракт `token-bridge.test.ts` на месте).
- Menu marker / underline / halo — единственные новые мятные точки; 6 вхождений `*-primary` в product-tsx, все семантические.

**Отклонение (WARNING):**
- **`dark:`-варианты в новых генерациях кита**: `tabs.tsx:81-83` (`dark:text-muted-foreground`, `dark:data-[state=active]:bg-input/30`…), `dropdown-menu.tsx:88` (`dark:data-[variant=destructive]:…`). В проекте нет ни `.dark`-класса, ни `@custom-variant dark` (`index.css` — grep пуст) → в Tailwind 4 `dark:` = media `prefers-color-scheme`. При светлой теме ОС неактивная вкладка рендерится `text-foreground/60`, а не декларированным on-surface-variant; кит фазы 03 (button/card/tooltip/collapsible/kbd) — **0** вхождений `dark:` (прецедент очистки нарушен). Для текущего использования (variant=line, без destructive-пунктов) падения читаемости нет (≈5.5:1), но токен-мост формально обойдён. Fix — Top Fix 3.

### Pillar 4: Typography (3/4)

**Контракт выполнен:**
- Все ролевые привязки из UI-SPEC Typography в коде: имя урока в меню — Geist 16/400 (`index.css:259-266`), моно-мета формы — JBM 12/400 on-surface-variant (`index.css:267-276`, `calc(var(--num-size)*0.75)` — масштабируется в лекции), вкладки — 12/600 (`.ui-label` 12/600 перекрывает kit-овские `text-sm font-medium`: невложенный CSS бьёт `@layer utilities`), h1 — Display 20/600 (`index.css:182-187`), формула режима — `calc(var(--num-size)*1.25)` (`ExamplesPanel.tsx:126`), тики — JBM `10px × --diag-scale` (`index.css:1168-1172`).
- Лекционный режим масштабирует только переменные `--num-size/--ui-size/--diag-scale` (`index.css:80-90`) — новые элементы наследуют, дублирования CSS нет. `tabular-nums` на таблице и scatter — на месте.
- Дистрибутив: 4 кегля UI-текста (12/14/16/20) + 10px SVG-подписи + 32px лекция — в пределах шкалы DESIGN.md; веса 400/600 (+500 только внутри кит-генераций под перекрытием).

**Отклонения (WARNING):**
- **Два формата чисел в одном тултипе** (deferred №11): строка значения — `formatKey` («z = −4.000»), числа формулы подстановки — 4 значащих («… = −4») — `NumberHint.tsx:43,55` vs приватный `fmt` экспандеров. Заметно на целых уроках 1/2; унификация — решение владельца (`fmt` в freeze-зоне src/tensor).
- **datasetLabel в CardAction — вес 600, спек декларирует 400**: `ExamplesPanel.tsx:95` `<CardAction className="ui-label">` без `font-normal`; соседняя мета-строка в той же карточке сделана правильно — `ui-label font-normal` (`ExamplesPanel.tsx:115`). Fix — одна строка.
- **Стаб WINDOWS #10**: тултипы шагов 12/14/16 спирали (sigmoid-grad/tanh-grad) без формулы подстановки — в записи `activate-grad` нет снапшота выхода активации (`hint.ts:116-123`, `stepRecords.ts`); открыто с решением владельца (вне рамок этой фазы, фиксируется как известный пробел).

### Pillar 5: Spacing (3/4)

**Контракт выполнен:**
- Пункт меню 8×16 (`px-4 py-2`, `dropdown-menu.tsx:88`), индикатор-бокс 16 (`size-4`), TabsList min-h-10 (40) / p-1 / gap-1 = 4 (`tabs.tsx:43,48` + правки 04-03), триггер меню — size default min-h-10 (40, touch UX-03; icon-sm 34 не использован — `button.tsx:38`, `LessonMenu.tsx:47`), шапка: заголовок↔меню gap-1 = 4 (контракт «gap 4», `App.tsx:129`), панель «Формула» px-4 py-6 / gap-2 (`ExamplesPanel.tsx:121`).
- Произвольные величины: `min-h-[220px]`/`min-h-[320px]` — layout-минимумы истории фазы 01.2 (не spacing), `max-w-[320px]` меню — прямо предписан спеком (long-text). Новых произвольных spacing-значений фаза не добавила; исключения фазы 03 (зум 34, tooltip offset 6, статус-бар 48) не расширялись.

**Отклонение (WARNING):**
- **Отступ тика от оси scatter — 12px/6px вместо 4px**: `ScatterView.tsx:76-77` — `xTickY = y0 + 12`, `yTickX = x0 - 6`; UI-SPEC Spacing Scale фиксирует «отступ тика от оси — xs 4px». Это якорная подгонка подписей (text-anchor), не гэп, но величина зафиксирована в контракте — выровнять на 4 (или перефиксировать спек).
- Не penalized (унаследовано): ячейки таблицы 6×10px (`index.css:1215-1220`) — исключение фазы 01.2, фаза 4 новых исключений не вводит ✓.

### Pillar 6: Experience Design (3/4)

**Контракт выполнен (покрытие состояний):**
- **Loading** — отсутствует by design (синхронные вычисления NFR-01, спиннеры запрещены §10): grep `isLoading|skeleton|Spinner` по src/ui — пусто ✓.
- **Empty** — «н/д» до вычисления (11 вхождений; `ResultPanel.tsx:73,78`), scatter/таблица показывают статичный датасет с первого кадра; плейсхолдер `·` в ячейках таблицы — унаследованный контракт (существует в базе 04-05, «без изменений» соблюдено).
- **Error** — технических ошибок нет; невалидный путь, легаси-хэш, query/hash и open-redirect `?next=//evil.example` молча клампятся `canonicalRedirect` до первого рендера (`App.tsx:78-81`, `url.ts:39-47`, e2e 40). Краш смены урока из 04-06 закрыт в 04-08: ScenarioProvider с `key=spec.id`, RED-e2e + `pageerror`-детектор (e2e 37-39) — верифицировано по SUMMARY и отсутствию `activeScenario()` в src/ui (гейт S1/S2).
- **Keyboard/a11y** — приоритет виджетов: guard `[role=menu],[role=tablist]` в глобальном слушателе шага (`StepControls.tsx:32`); фокус после выбора возвращается на триггер (меню вне key-поддерева, `App.tsx:158`); глобальный `:focus-visible` outline 2px primary (`index.css:281-284`); radix-семантика (aria-checked/aria-selected/aria-expanded), `aria-current` на строке таблицы, focusable-якоря точек ≥16px с aria-label.
- **Motion-гейты** — `prefers-reduced-motion` гасит всё глобально (`index.css:911-919`); print-блок покрывает `.sample-scatter-halo`/`.sample-arrive`/вердикты (`index.css:929-941`); travel-гало 250ms `cubic-bezier(0,0,.2,1)` с ретаргетом; таблица и scatter подсвечивают один и тот же пример (единый `sampleIndex`).
- **Клик по точке не выбирает пример** (D-62) — якорь без обработчика выбора (`ScatterView.tsx:124-133`) ✓; смена режима не меняет выделение ✓; сброс режима при смене урока — первым кадром, без эффекта (`ExamplesPanel.tsx:53-59`) ✓.

**Отклонения (WARNING):**
- WINDOWS #10 (см. Pillar 4) — деградация тултипа на 3 из 18 шагов спирали.
- Без скриншотов не верифицированы: мобильный тир UX-03 (код-уровень: `flex-wrap` шапка `App.tsx:124`, `overflow-x` таблицы `index.css:1150`, квадратный scatter, хит-зоны 40px контролов — всё на месте) и бэктоп «спираль как у TF» (решение план-ревью «г» прямо назначает скрин-ревью этому документу — требуется захват `e2e/screenshots/spiral-step-01.png` через `pnpm e2e`).
- `isLegacyHash` — мёртвый экспорт после canonicalRedirect (deferred №10) — не UX-дефект, отмечен для verify-work.

---

## Registry Safety

Registry audit: shadcn инициализирован (`components.json`), но UI-SPEC заявляет **0 сторонних реестров** (только shadcn official: `dropdown-menu`, `tabs`; строка «Сторонние реестры | none») — секция флагов не требуется, 0 third-party blocks checked, no flags.

---

## Files Audited

- `src/ui/app/App.tsx` — шапка/h1/LessonMenu/канонизация URL/document.title/статус-бар
- `src/ui/app/LessonMenu.tsx` — переключатель уроков (D-57/D-58)
- `src/ui/dataset/ExamplesPanel.tsx` — вкладки режимов, «Формула», таблица, гало строки
- `src/ui/dataset/ScatterView.tsx` — SVG-scatter, гало, тултипы, тики
- `src/ui/dataset/ResultPanel.tsx` — карточка «Результат»
- `src/ui/dataset/datasetColumns.ts` — колонки датасета из спека
- `src/ui/dataset/scatterLayout.ts` — чистая раскладка (viewBox 320, bounds ±1, тики 1/2/5×10ᵏ)
- `src/ui/kit/tabs.tsx`, `src/ui/kit/dropdown-menu.tsx` — новые кит-примитивы (D-44-зоны)
- `src/ui/kit/button.tsx`, `src/ui/kit/card.tsx` — варианты/размеры (quiet/default min-h-10)
- `src/ui/numbers/NumberHint.tsx`, `src/ui/numbers/hint.ts` — tier-1 тултипы (WINDOWS #10)
- `src/ui/scenario/ScenarioProvider.tsx` + `tables.ts` — дестрой по ключу урока (04-08)
- `src/ui/stepper/StepControls.tsx` — CTA + клавиатурный guard
- `src/index.css` — токены, `.lesson-menu-*`, `.sample-scatter-halo`, `.sample-arrive`, scatter-семейство, гейты reduced-motion/print, `:focus-visible`
- `src/run/url.ts` — LESSON_SLUGS/parsePath/canonicalRedirect/DEFAULT_LESSON
- `src/run/scenario/{lesson1,lesson2,spiral}.ts` — title/datasetLabel/datasetMeta (копия контракта)
- Спецификации: 04-UI-SPEC.md, 04-CONTEXT.md, 04-01…04-08-SUMMARY.md, deferred-items.md, DESIGN.md
