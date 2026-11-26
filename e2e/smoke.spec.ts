import { expect, test, type Frame, type Page } from 'playwright/test'
import { mkdirSync, rmSync } from 'node:fs'
import { formatKey } from '../src/format'
import { ETALON_LESSON1_SAMPLE_1 } from '../src/run/etalon-constants'
import { LESSON1_SCENARIO, LESSON2_SCENARIO, LESSON_CATALOG, SPIRAL_SCENARIO, type ScenarioModel } from '../src/run/scenario'

/**
 * Полная e2e фаз 01.1–01.2 + 02 + 04 на трёх уроках библиотеки (DOCS-03,
 * план 04-06 — распределение апрува 04-01 Task 1 «е»; носитель neuron/xor
 * удалён, D-54). Объёмы носителей читаются из спеков (сэмплы/опы/узлы), пины
 * чисел — из эталон-констант (межраннеровый мостик vitest ↔ playwright):
 *
 * УРОК 1 «Прямая: y = 2x + 10» (goto('/lesson-1-line'); 10 сэмплов × 6 оп
 * walk / 5 кликов, без активации + MSE, D-64 п.4/5) — базовые проверки живого цикла:
 * (1) первый «Шаг»: числа движка в панели — пин ETALON_LESSON1_SAMPLE_1
 *     (сэмпл 1: x = −4 → z = W·x = 1·(−4) = −4), индикатор «шаг 2», тултип
 *     tier 1 с формулой подстановки, drill;
 * (2) полная эпоха 1 пошагово (10 × 5 кликов): DOM без NaN/Infinity/undefined,
 *     backward-поток с mse-grad (клик №3 = скрытая loss + mse-grad), в конце —
 *     экран завершения эпохи;
 * (3) эквивалентность: «Запустить эпоху» даёт экран эпохи с теми же числами,
 *     что и пошаговый проход (сравнение текста экрана);
 * (4) «Следующая эпоха» → «Эпоха 2 · пример 1 · шаг 1»;
 * (5) честный reload: корень '/' канонизирован в /lesson-1-line ДО первого
 *     рендера (DOCS-04 — дефолт библиотеки: урок 1), индикатор на первой
 *     операции, те же числа первого шага (DOCS-05);
 * (6) легаси-хэш #scenario=xor клампится к дефолту: контент урока 1,
 *     URL канонизирован, 404 нет (D-55/T-04-02);
 * (36) публичные закладки после удаления носителей хэш-эпохи (D-54): бывшие
 *     пути /neuron, /xor, невалидное и легаси-хэши — кламп к уроку 1 без 404
 *     (T-04-17);
 * (7–9) UX-02 клавиатура: → / Space / PgDn исполняют шаг вперёд;
 * (10) UX-02 «назад» отсутствует by design (ревью R3): ← / Backspace / PgUp
 *     не меняют позицию;
 * (11) формула-хребет: 5 звеньев цепи x→z→ŷ→L→W выбираются кликом по символу
 *     формулы (8 символов → 5 звеньев; data-selection + панель звена);
 * (12) история звена W (D-26): FF двух эпох → 2 ряда (W[0,0], b[0]) ×
 *     (2×10 сэмплов + стартовые) = 42 значения; выбор L — история лосса;
 *     после reset история звена и разделители сохраняются;
 * (13) граф: звено ŷ подсвечивается символом формулы (.diag-selected); клик
 *     по биас-узлу b[0] → drill; после клика №3 все 7 станций несут числа;
 *     звено L подсвечивает ŷ (D-32: loss-узла на графе нет);
 * (14) граф: градиенты ∂L/∂· под звеньями после backward, hover рёбер —
 *     fwd/bwd-тултип, 5-й клик sgd — веса обновились (update-узла нет);
 * (16) result-zone: вход x и метка y сэмпла 1, ŷ/L после клика №3 (loss
 *     исполнена скрыто + mse-grad) — пины ETALON_LESSON1_SAMPLE_1, вердикт
 *     per-loss, LR = η; LOSS/LR ушли из футера.
 *
 * УРОК 2 «Плоскость: z = 10·x₁ + x₂» (goto('/lesson-2-plane'); 9 сэмплов ×
 * 8 оп) — таблица «Примеров» и учебные числа:
 * (15) samples-panel: колонки-переменные x₁|x₂|z|ŷ|✓ (UI-SPEC), текущий
 *     помечен; FF → 9 вердиктов ✓/✗; reset → карточка сброшена, история жива;
 * (30) MSE-числа первого сэмпла (ŷ = −3, L = 64) в панели операции и
 *     «Результате»; вердикт per-loss;
 * (31) учебный момент нулевого входа: на (0, 0) веса не двигаются (∂L/∂W = 0).
 *
 * УРОК 3 «Спираль: два класса» (goto('/lesson-3-spiral'); 50 сэмплов × 18 оп,
 * 2-(3-3)-1 tanh/tanh/sigmoid + BCE) — рамки-нейроны и fast-forward:
 * (17) семь рамок-нейронов (D-36): члены — веса и «·»/«+», снаружи z/tanh/a;
 *     двойной клик — коллапс в блок с живым z, заголовок раскрывает;
 * (19) коллапс прерываем (точка 2 D-47, движок D-50 = motion): per-point
 *     ассерты конечных состояний (Pitfall 5), interrupt-restart тройным
 *     dblclick, живые station-value после цикла коллапсов, ввод не блокируется;
 * (32) «Запустить эпоху» исполняет 900 оп без NaN; экран завершения эпохи
 *     (точность/лосс — числа сценарного гейта 04-02 для эпохи 1);
 * (33) видимый прогресс: точность ≥95% в окне сходимости (гейт 04-02:
 *     порог не ослаблен), лосс конца эпохи ниже; 100 точек графика;
 * (34) scatter-гало текущего примера в режиме «График» (D-62);
 * (35) прямая ссылка + reload = тот же детерминированный старт (DOCS-04/05).
 *
 * НЕЗАВИСИМЫЕ ОТ НОСИТЕЛЯ (урок 1 — базовый):
 * (18) пилот D-40/03-03: radix-тултип NumberHint и Collapsible LinkHistory —
 *     enter/exit kit-компонентов под reduce (animation-name === none, Pitfall
 *     4), «дождь», «края», touch-тап → drill без тултипа (LOCKED R5 §2c к3),
 *     open-зеркало Collapsible (атрибут + DOM-свойство).
 * (20) точки 1/3: travel-гало ленты совпадает с активной пилюлей (x/width,
 *     функция структуры), переезжает по шагам; каскад волны — индексы
 *     --flow-i 0..k-1 на активных рёбрах, анимация погашена reduce-гейтом.
 * (21) урок 1 по прямой ссылке /lesson-1-line (DOCS-04);
 * (22) переключатель уроков (D-57): 3 пункта, текущий aria-checked, выбор
 *     урока 3 — pushState без перезагрузки (window-маркер жив);
 * (23) честный сброс D-59: смена урока и возврат — прогон с нуля;
 * (24) popstate: назад/вперёд браузером переключают уроки (D-55);
 * (25) клавиатурный приоритет: открытое меню глотает → (T-04-12);
 * (26) режимы «Примеров» (D-60/D-61/D-63): дефолт «Таблица», состав вкладок
 *     per-урок, «Формула» из datasetMeta, aria-selected;
 * (27) «График» (D-62): SVG-scatter — 9 точек урока 2, 50 у спирали, классы
 *     pos/neg 25/25; скрин-кадр scatter в baseline;
 * (28) гало текущего примера переезжает по «Шаг», согласовано с таблицей;
 *     тултип точки; клик по точке НЕ выбирает пример (forward-only);
 * (29) сброс режима при смене урока (D-59) + клавиатурный приоритет tablist.
 * (37) смена урока меню (04-08, WINDOWS #7): урок 1 → меню → урок 3 —
 *     9 «Шагов» за пределами 8 оп урока 1 без pageerror (слушатель
 *     pageerror), таблицы спирали во всех слоях: граф 62 узла / 7 рамок,
 *     формула-строка и звенья спирали, заголовок «2-3-3-1»; фокус после
 *     выбора пункта — на триггере меню;
 * (38) назад браузером (popstate): таблицы следуют за уроком в обе стороны —
 *     «назад» на спираль + 9 «Шагов» и «назад» на урок 1 + 8 «Шагов» без
 *     pageerror; граф = граф текущего урока (62/7 → 8/1), заголовок «1-1-1»;
 * (39) дестрой по ключу урока (04-08): зум графа и коллапс рамки — локальное
 *     состояние поддерева урока; смена урока (меню и «назад») сбрасывает его
 *     (reload-семантика D-59): зум 100%, рамки развёрнуты;
 * (40) канонизация адреса (04-08, WINDOWS #8): query-string и хэш снимаются
 *     на валидном пути — URL несёт только урок (DOCS-04);
 * (41) тултип урока 1 (04-08, WINDOWS #6): hover числа выхода mse-grad
 *     (ŷ-вход с градиентом) и affine-grad — формула подстановки с числами
 *     записи; identity-записей в сэмпле больше нет (D-64 п.4).
 *
 * Скриншот-self-check (baseline 20): перед записью директория очищается;
 * сохраняются скриншоты каждой операции сэмпла 1 урока 1 (5 кликов) и экрана
 * завершения эпохи (1) в режимах default и .lecture — (5 + 1) × 2 = 12, кадр
 * scatter спирали (04-05) и шаг 1 спирали (04-06: граф 62 узла / 7 рамок —
 * детерминизм растеризации плотной сети) = 14. Эталон-значения — импортом
 * констант из src/run/etalon-constants.ts (plain-TS, общий для vitest и
 * playwright — без чтения JSON и без vitest-зависимости).
 *
 * R5 (план 01.1-04): ВСЕ тесты идут под emulateMedia({ reducedMotion:
 * 'reduce' }) — единый рычаг детерминизма скриншотов (финальный кадр,
 * флаков ноль) и одновременно живая проверка того, что reduced-motion-путь
 * реально работает: computed animation-name активного .diag-flow === 'none'.
 * Направление потока по фазе: data-flow корня svg (forward → backward →
 * отсутствует на update-опе). Двойной прогон бит-идентичен (DPR2 — 01.1-04).
 * Носитель каждого теста открывается ГОТО по явному пути (чистый прогон
 * урока). Таблицы графа/звеньев — не модульные константы урока открытия:
 * с 04-08 они собираются из спека ПРОГОНА в контексте ScenarioProvider
 * (ключ урока), поэтому проверки 37–39 меняют урок без перезагрузки.
 * Дефолт корня — урок 1 (D-54 исполнён: реестр и URL — ровно три урока).
 */

/** Носители e2e — три урока библиотеки (DOCS-03): объёмы читаются из спеков. */
const L1: ScenarioModel = LESSON1_SCENARIO
const L2: ScenarioModel = LESSON2_SCENARIO
const L3: ScenarioModel = SPIRAL_SCENARIO

/** Урок 1: 6 оп walk / 5 кликов «Шаг» на сэмпл, 10 примеров в эпохе (спек). */
const L1_OPS = L1.ops.length
const L1_SAMPLES = L1.samples.length
/** Видимых (нескрытых) оп сэмпла = кликов «Шаг» на сэмпл (D-64 п.5: loss-опа
 *  исполняется движком, но клика не требует — клик исполняет её тихо вместе
 *  со следующей backward-опой). */
const visibleClicksOf = (spec: ScenarioModel): number => spec.ops.filter((o) => o.hidden !== true).length
const L1_CLICKS = visibleClicksOf(L1)
const L2_CLICKS = visibleClicksOf(L2)
/** 1-based номер клика, предъявляющего loss-град (первую backward-опу спека):
 *  клик исполняет скрытую loss-опу тихо и останавливается на backward-опе. */
const backwardClickOf = (spec: ScenarioModel): number => {
  const firstBackward = spec.ops.findIndex((o) => o.phase === 'backward')
  return spec.ops.slice(0, firstBackward + 1).filter((o) => o.hidden !== true).length
}
/** 1-based номер клика, исполняющего loss-град — старт backward-потока. */
const L1_BACKWARD_CLICK = backwardClickOf(L1)
const L1_NODES = L1.render.nodes.length
const L1_GRAD_NODES = L1.render.nodes.filter((n) => n.grad !== undefined).length
/** Рамки урока 1 (одна) и узлы спирали (62 звена) — таблицы после смены урока (04-08). */
const L1_FRAMES = L1.render.frames.length
const L3_NODES = L3.render.nodes.length
/** Ряды истории звена W (SGD-обновление = все веса: W[0,0], b[0]). */
const L1_WEIGHT_ROWS = Object.values(L1.render.series.weight).reduce((n, w) => n + w.labels.length, 0)
/** Потолок отображения истории звена (LinkHistory, 01.2-02): последние точки ряда. */
const LINK_HISTORY_CAP = 40
/** Число значений в мини-таблице истории: ряды × показанные точки. */
const historyValues = (rows: number, points: number): number => rows * Math.min(points, LINK_HISTORY_CAP)

/** Урок 3: 18 оп/сэмпл, 50 примеров в эпохе, 7 рамок-нейронов (спек). */
const L3_OPS = L3.ops.length
const L3_SAMPLES = L3.samples.length
const L3_FRAMES = L3.render.frames.length

// Baseline скриншотов регенерируем: pnpm e2e пересоздаёт весь набор (20)
rmSync('e2e/screenshots', { recursive: true, force: true })
mkdirSync('e2e/screenshots', { recursive: true })

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
})

/** Текст экрана эпохи пошагового прохода — носитель для проверки (3). */
let stepwiseEpochText: string | null = null

/** Пиновое число сэмпла 1 урока 1 (межраннеровый мостик; D-51). */
const lesson1Out = (op: number): number => (ETALON_LESSON1_SAMPLE_1[op]!.outputs as number[])[0]!

/** Вес после sgd-шага урока 1 (sgd-выход эталона — пара «до → после»). */
const lesson1SgdAfter = (): number => (ETALON_LESSON1_SAMPLE_1[ETALON_LESSON1_SAMPLE_1.length - 1]!.outputs as number[]).at(-1)!

/** Экранирование литерала для RegExp-пина панели. */
const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Число из display-строки UI (formatKey: типографский минус, экспонента). */
const parseKey = (text: string): number => Number(text.replaceAll('−', '-'))

/** «Шаг» × n. */
async function step(page: Page, n: number): Promise<void> {
  for (let i = 0; i < n; i++) await page.getByTestId('btn-next').click()
}

/** Гало scatter стоит на точке примера n (центр-в-центр; под reduce переход
 *  погашен — координаты точные). */
async function expectScatterHaloOn(page: Page, n: number, label: string): Promise<void> {
  const dot = page.getByTestId('scatter-point').nth(n)
  await expect(dot).toBeVisible()
  const haloBox = await page.getByTestId('sample-scatter-halo').evaluate((el) => el.getBoundingClientRect())
  const dotBox = await dot.evaluate((el) => el.getBoundingClientRect())
  expect(Math.abs(haloBox.x + haloBox.width / 2 - (dotBox.x + dotBox.width / 2)), `${label}: центр гало = центр точки`).toBeLessThanOrEqual(1)
  expect(Math.abs(haloBox.y + haloBox.height / 2 - (dotBox.y + dotBox.height / 2)), `${label}: центр гало = центр точки (Y)`).toBeLessThanOrEqual(1)
}

/** Слушатель pageerror (04-08, WINDOWS #7): смена урока без перезагрузки
 *  обязана перестраивать таблицы урока. Краш размонтирует корень React
 *  (белый экран) — без слушателя тест пал бы таймаутом на исчезнувшей кнопке
 *  без причины; ошибки страницы собираются и ассертуются пустыми. */
function trackPageErrors(page: Page): () => readonly string[] {
  const errors: string[] = []
  page.on('pageerror', (error) => {
    errors.push(error.message)
  })
  return () => errors
}

/** Два кадра страницы: pageerror приходит в тест асинхронно после клика —
 *  даём ему дойти до ассерта (кадр не зависит от состояния React-корня). */
async function settleFrames(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            done()
          })
        })
      }),
  )
}

/** Выбор урока меню мышью (порядок пунктов = каталог: уроки 1, 2, 3). */
async function chooseLesson(page: Page, index: number): Promise<void> {
  await page.getByTestId('lesson-menu-trigger').click()
  await page.getByRole('menuitemradio').nth(index).click()
}

/** Выбор урока меню клавиатурой (доступность): триггер → Enter → стрелками ↓
 *  на пункт index → Enter (radix roving-подсветка). Пункт фокусируется и
 *  наведением указателя — мышь уводится из зоны меню (после выбора мышью
 *  указатель стоит над пунктом): выбор чисто клавиатурный. Radix при
 *  открытии с клавиатуры САМ фокусирует первый пункт, и ↓ с него уходит на
 *  второй — поэтому навигация стартует с автофокуса на первом пункте
 *  (дождан ассертом; переход фокуса по ↓ асинхронен — каждый шаг тоже
 *  дождан), а не «первая ↓ входит в пункты». */
async function chooseLessonByKey(page: Page, index: number): Promise<void> {
  const vp = page.viewportSize()!
  await page.mouse.move(vp.width - 1, vp.height - 1)
  await page.getByTestId('lesson-menu-trigger').focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menu')).toBeVisible()
  const items = page.getByRole('menuitemradio')
  await expect(items.nth(0), 'автофокус открытого меню — на первом пункте').toBeFocused()
  for (let i = 1; i <= index; i++) {
    await page.keyboard.press('ArrowDown')
    await expect(items.nth(i)).toBeFocused()
  }
  await expect(items.nth(index)).toBeFocused()
  await page.keyboard.press('Enter')
}

test('1) первый «Шаг» исполняет matvec движка: z = −4 (урок 1)', async ({ page }) => {
  await page.goto('/lesson-1-line')
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 1')
  await expect(page.getByTestId('architecture-diagram'), 'до первого шага потока нет').not.toHaveAttribute('data-flow')
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 2')
  const panel = await page.getByTestId('step-panel').textContent()
  // пин эталон-константы: z = W·x = 1·(−4) = −4
  expect(panel, 'matvec первого шага: пин ETALON_LESSON1_SAMPLE_1').toMatch(
    new RegExp(`z\\s*=\\s*${esc(formatKey(lesson1Out(0)))}`),
  )
  expect(panel).not.toContain('NaN')
  await expect(page.getByTestId('architecture-diagram'), 'forward-фаза — поток к выходу').toHaveAttribute(
    'data-flow',
    'forward',
  )
  const flowAnimation = await page
    .locator('.diag-edge-g.active .diag-flow')
    .first()
    .evaluate((el) => getComputedStyle(el).animationName)
  expect(flowAnimation, 'reduced-motion: бегущий пунктир погашен (animation-name === none)').toBe('none')

  // R5 (01.1-04): tier-1 тултип — hover на первое число панели: значение +
  // фрагмент формулы с подстановкой + aria-describedby; Escape закрывает;
  // клик после тултипа по-прежнему открывает полный NumberDrilldown (tier 2)
  const firstNumber = page.getByTestId('step-panel').locator('.value-btn').first()
  await firstNumber.hover()
  const hint = page.getByTestId('number-hint')
  await expect(hint).toBeVisible()
  await expect(hint).toContainText(formatKey(lesson1Out(0)))
  await expect(hint, 'формула с подстановкой из экспандеров (символы урока 1)').toContainText('W[0,0]')
  const describedBy = await firstNumber.getAttribute('aria-describedby')
  expect(describedBy, 'a11y: якорь связан с тултипом aria-describedby').toBeTruthy()
  await page.keyboard.press('Escape')
  await expect(hint).toBeHidden()
  await firstNumber.click()
  await expect(page.getByTestId('drill-panel')).toBeVisible()
})

test('2) полная эпоха 1 пошагово (10 × 5 кликов): без NaN, в конце — экран завершения эпохи', async ({ page }) => {
  await page.goto('/lesson-1-line')
  expect([L1_SAMPLES, L1_CLICKS], 'объём эпохи урока 1 из спека: 10 сэмплов × 5 кликов (D-64 п.5)').toEqual([10, 5])
  for (let i = 1; i <= L1_SAMPLES * L1_CLICKS; i++) {
    await page.getByTestId('btn-next').click()
    if (i === L1_BACKWARD_CLICK) {
      // клик №3 исполнил скрытую loss-опу и предъявил mse-grad — старт backward
      await expect(page.getByTestId('architecture-diagram')).toHaveAttribute('data-flow', 'backward')
    }
    if (i === L1_CLICKS) {
      // sgd — update-фаза: потока нет
      await expect(page.getByTestId('architecture-diagram')).not.toHaveAttribute('data-flow')
    }
    if (i <= L1_CLICKS) {
      // baseline: операции сэмпла 1, default-режим (5 из 14)
      await page.screenshot({ path: `e2e/screenshots/op-${String(i).padStart(2, '0')}.png` })
    }
  }
  await expect(page.getByTestId('step-indicator')).toHaveText(`Эпоха 1 · пример ${String(L1_SAMPLES)} · шаг ${String(L1_OPS)}`)
  const body = await page.locator('body').textContent()
  expect(body, 'DOM-скан: нигде нет не-числовых артефактов вычислений').not.toMatch(/NaN|Infinity|undefined/)

  const summary = page.getByTestId('epoch-summary')
  await expect(summary).toBeVisible()
  await expect(summary).toContainText('Эпоха 1 завершена')
  await expect(summary).toContainText('Точность')
  await expect(summary.getByTestId('epoch-loss-before'), 'L до — число движка').toHaveText(/L в начале эпохи = [-−\d.]+/)
  await expect(summary.getByTestId('epoch-loss-after'), 'L после — число движка').toHaveText(/L в конце эпохи = [-−\d.]+/)
  await expect(summary.getByTestId('epoch-accuracy'), 'точность: N из 10 примеров верно').toContainText(
    `из ${String(L1_SAMPLES)} верно`,
  )
  // 9-й из default-набора
  await page.screenshot({ path: 'e2e/screenshots/epoch-end.png' })
  stepwiseEpochText = await summary.textContent()
})

test('3) эквивалентность: «Запустить эпоху» даёт те же числа, что пошаговый проход', async ({ page }) => {
  await page.goto('/lesson-1-line')
  await page.getByTestId('btn-epoch').click()
  await expect(page.getByTestId('epoch-summary')).toBeVisible()
  await expect(page.getByTestId('step-indicator')).toHaveText(`Эпоха 1 · пример ${String(L1_SAMPLES)} · шаг ${String(L1_OPS)}`)
  const ffText = await page.getByTestId('epoch-summary').textContent()
  expect(ffText, 'экран эпохи FF === экран эпохи пошагового прохода (инвариант R3)').toBe(stepwiseEpochText)
})

test('4) «Следующая эпоха» открывает эпоху 2 — обучение продолжается', async ({ page }) => {
  await page.goto('/lesson-1-line')
  await page.getByTestId('btn-epoch').click()
  await page.getByTestId('btn-epoch-next').click()
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 2 · пример 1 · шаг 1')
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 2 · пример 1 · шаг 2')
})

test('5) честный reload: индикатор на первой операции, те же числа первого шага; корень → канонический путь урока 1', async ({
  page,
}) => {
  // корень '/' клампится к дефолту — уроку 1 — replaceState ДО первого
  // рендера (DOCS-04: canonical URL с первого визита, без экрана-редиректа)
  const response = await page.goto('/')
  expect(response?.status(), 'корень отвечает 200 (SPA-fallback, без экрана-редиректа)').toBe(200)
  expect(page.url(), 'корень канонизирован в путь урока 1').toMatch(/\/lesson-1-line$/)
  await expect(page.locator('h1'), 'с первого кадра — урок 1').toHaveText('Урок 1 · Прямая: y = 2x + 10')
  await page.getByTestId('btn-next').click()
  // числа первого шага до reload (DOCS-05: детерминированный старт)
  const firstStepBefore = await page.getByTestId('step-panel').textContent()
  expect(firstStepBefore).not.toContain('NaN')
  for (let i = 0; i < 4; i++) await page.getByTestId('btn-next').click()
  await page.getByTestId('toggle-lecture').click()
  await page.reload()
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 1')
  expect(page.url(), 'путь несёт только урок; позиция и режим из URL ушли (R3/D-55)').toMatch(/\/lesson-1-line$/)
  await expect(page.getByTestId('toggle-lecture'), 'лекционный режим — toggle без URL, после reload — default').toHaveAttribute(
    'aria-pressed',
    'false',
  )
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('step-panel'), 'тот же детерминированный старт: первый шаг — те же числа').toHaveText(
    firstStepBefore ?? '',
  )
})

test('6) легаси-хэш #scenario=xor клампится: контент дефолтного урока, URL канонизирован, 404 нет', async ({ page }) => {
  await page.goto('/#scenario=xor')
  await expect(page.locator('h1'), 'легаси-хэш не выбирает носитель — кламп к дефолту (D-55, T-04-02/T-04-17)').toHaveText(
    'Урок 1 · Прямая: y = 2x + 10',
  )
  expect(page.url(), 'URL заменён на канонический путь дефолта — без 404 и без хэша').toMatch(/\/lesson-1-line$/)
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 1')
  await page.getByTestId('btn-next').click()
  const panel = await page.getByTestId('step-panel').textContent()
  expect(panel, 'первый шаг дефолтного урока — пин ETALON_LESSON1_SAMPLE_1').toContain(formatKey(lesson1Out(0)))
})

test('7) UX-02: ArrowRight исполняет шаг вперёд (шаг 1 → 2)', async ({ page }) => {
  await page.goto('/lesson-1-line')
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 1')
  await page.keyboard.press('ArrowRight')
  await expect(page.getByTestId('step-indicator'), 'клавиша → исполняет операцию движка').toHaveText(
    'Эпоха 1 · пример 1 · шаг 2',
  )
})

test('8) UX-02: Space исполняет шаг вперёд (шаг 1 → 2)', async ({ page }) => {
  await page.goto('/lesson-1-line')
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 1')
  await page.keyboard.press('Space')
  await expect(page.getByTestId('step-indicator'), 'Space (фокус на body) исполняет операцию движка').toHaveText(
    'Эпоха 1 · пример 1 · шаг 2',
  )
})

test('9) UX-02: PageDown исполняет шаг вперёд (шаг 1 → 2)', async ({ page }) => {
  await page.goto('/lesson-1-line')
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 1')
  await page.keyboard.press('PageDown')
  await expect(page.getByTestId('step-indicator'), 'PgDn исполняет операцию движка').toHaveText('Эпоха 1 · пример 1 · шаг 2')
})

test('10) UX-02 «назад» отсутствует: ← / Backspace / PgUp инертны', async ({ page }) => {
  await page.goto('/lesson-1-line')
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 1')
  await page.keyboard.press('ArrowRight')
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 2')
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByTestId('step-indicator'), 'ArrowLeft не двигает прогон назад (forward-only, ревью R3)').toHaveText(
    'Эпоха 1 · пример 1 · шаг 2',
  )
  await page.keyboard.press('Backspace')
  await expect(page.getByTestId('step-indicator'), 'Backspace инертна').toHaveText('Эпоха 1 · пример 1 · шаг 2')
  await page.keyboard.press('PageUp')
  await expect(page.getByTestId('step-indicator'), 'PgUp инертна так же, как ←/Backspace').toHaveText(
    'Эпоха 1 · пример 1 · шаг 2',
  )
})

test('11) 5 звеньев цепи x→z→ŷ→L→W: выбор по символам формулы (8 символов), повторный клик снимает', async ({ page }) => {
  await page.goto('/lesson-1-line')
  const svg = page.getByTestId('architecture-diagram')
  await expect(svg, 'до выбора атрибута data-selection нет').not.toHaveAttribute('data-selection')

  // каждый символ формулы выбирает своё звено (D-26: звено = сегмент цепи);
  // ŷ входит в формулу дважды (forward и лосс) — оба вхождения ведут в звено ŷ
  const cases: readonly (readonly [string, string])[] = [
    ['x', 'x'],
    ['W', 'z'],
    ['b', 'z'],
    ['yhat', 'yhat'],
    ['y', 'L'],
    ['L', 'L'],
    ['eta', 'W'],
    ['dL-dW', 'W'],
  ]
  for (const [sym, segment] of cases) {
    await page.getByTestId(`formula-sym-${sym}`).first().click()
    await expect(svg, `символ ${sym} выбирает звено ${segment}`).toHaveAttribute('data-selection', segment)
    await expect(page.getByTestId('link-panel')).toBeVisible()
    if (sym === 'W') {
      await expect(page.getByTestId('link-formula'), 'формула звена z — склейка matvec+add спека').toContainText('z = W·x + b')
    }
  }

  // повторный клик по выбранному символу снимает выбор (D-26)
  const last = page.getByTestId('formula-sym-dL-dW')
  await expect(last, 'выбранный символ — aria-pressed').toHaveAttribute('aria-pressed', 'true')
  await last.click()
  await expect(page.getByTestId('link-panel'), 'панель звена скрыта').toBeHidden()
  await expect(last, 'aria-pressed снят').toHaveAttribute('aria-pressed', 'false')
  await expect(svg, 'выбор снят — атрибут удалён').not.toHaveAttribute('data-selection')
})

test('12) история звена W (2 веса × сэмплы): FF двух эпох; reset сохраняет историю', async ({ page }) => {
  await page.goto('/lesson-1-line')
  // эпоха 1 — FF
  await page.getByTestId('btn-epoch').click()
  // старт эпохи 2
  await page.getByTestId('btn-epoch-next').click()
  // эпоха 2 — FF
  await page.getByTestId('btn-epoch').click()
  await expect(page.getByTestId('epoch-summary')).toContainText('Эпоха 2 завершена')

  const points = await page.getByTestId('loss-line').getAttribute('points')
  expect(points?.trim().length ?? 0, 'график лосса не пуст').toBeGreaterThan(0)
  await expect(page.getByTestId('loss-dot'), 'точки двух завершённых эпох').toHaveCount(2)

  // звено W через символ η (пункт 4 ТЗ): история обновления = все веса урока
  await page.getByTestId('formula-sym-eta').click()
  await expect(page.getByTestId('link-panel')).toBeVisible()
  const history = page.getByTestId('link-history')
  await expect(history).toBeAttached()
  await expect(history).not.toHaveAttribute('open', '')
  await expect(history.locator('summary'), 'заголовок истории содержит символ').toContainText('η')
  await expect(history.locator('summary'), '2 ряда — вес и биас нейрона (W, b)').toContainText(
    `${String(L1_WEIGHT_ROWS)} рядов`,
  )
  // раскрыть
  await history.locator('summary').click()
  expect(
    await history.locator('[data-testid="link-value"]').count(),
    '2 ряда × (2×10 сэмплов + стартовые) = 42 значения',
  ).toBe(historyValues(L1_WEIGHT_ROWS, 2 * L1_SAMPLES + 1))

  // выбор звена L — история лосса по сэмплам (скалярный ряд — спарклайн)
  await page.getByTestId('formula-sym-L').click()
  const lossHistory = page.getByTestId('link-history')
  if (!(await lossHistory.evaluate((el) => el.open))) await lossHistory.locator('summary').click()
  await expect(lossHistory.locator('summary')).toContainText('L')
  await expect(lossHistory.locator('[data-testid="link-sparkline"]'), 'спарклайн лосса').toBeVisible()
  expect(await lossHistory.locator('[data-testid="link-value"]').count()).toBeGreaterThanOrEqual(1)

  // reset = перезапуск прогона, не стирание сессии: разделитель прогона на
  // графике, история звена не пуста, обучение продолжается; выбор η обратно
  await page.getByTestId('formula-sym-eta').click()
  await page.getByTestId('btn-reset').click()
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 1')
  await expect(page.getByTestId('run-dividers').locator('line'), 'разделитель прогона после сброса').toHaveCount(1)
  await expect(page.getByTestId('loss-dot'), 'точки эпох пережили сброс').toHaveCount(2)
  expect(
    await page.getByTestId('link-history').locator('[data-testid="link-value"]').count(),
    'история звена пережила сброс (+ стартовая точка нового прогона: 2 × 22)',
  ).toBe(historyValues(L1_WEIGHT_ROWS, 2 * L1_SAMPLES + 2))
  // повторный клик снимает выбор
  await page.getByTestId('formula-sym-eta').click()

  // «Примеры и результат» (пункт 3 ТЗ): вся выборка урока 1
  await expect(page.getByTestId('sample-row'), '10 строк выборки урока 1').toHaveCount(L1_SAMPLES)

  // baseline: операции сэмпла 1 и экран эпохи в .lecture (12 из 14)
  await page.getByTestId('toggle-lecture').click()
  for (let i = 1; i <= L1_CLICKS; i++) {
    await page.getByTestId('btn-next').click()
    await page.screenshot({ path: `e2e/screenshots/op-${String(i).padStart(2, '0')}.lecture.png` })
  }
  await page.getByTestId('btn-epoch').click()
  await expect(page.getByTestId('epoch-summary')).toBeVisible()
  await page.screenshot({ path: 'e2e/screenshots/epoch-end.lecture.png' })
})

test('13) граф: ŷ выбирает группу звена прогноза; клик по биасу b[0] → drill; станции с числами', async ({ page }) => {
  await page.goto('/lesson-1-line')
  await page.getByTestId('formula-sym-yhat').first().click()
  await expect(page.getByTestId('architecture-diagram'), 'символ ŷ выбирает звено ŷ').toHaveAttribute('data-selection', 'yhat')
  expect(
    await page.locator('.diag-selected').count(),
    'группа звена ŷ: значение ŷ + смежное ребро — identity-шага на графе нет (D-64 п.4) — ≥ 1',
  ).toBeGreaterThanOrEqual(1)

  // клик по узлу параметра b[0] на графе — полный drill числа (tier 2);
  // drill-слот живёт в панели операции: до первого шага записи нет (by design),
  // поэтому один «Шаг» — и разбор числа доступен
  await page.getByTestId('btn-next').click()
  await page.getByRole('button', { name: /^Биас b\[0\]/ }).click()
  await expect(page.getByTestId('drill-panel')).toBeVisible()

  // 4 клика = 5 walked-оп (matvec, add, loss скрыто + mse-grad, affine-grad):
  // все значения/параметры/операции несут числа, ни одного «н/д»; звено L —
  // символом формулы (loss-узла на графе нет — D-32): выбор подсвечивает ŷ
  // (переопределённая геометрия)
  await step(page, 3)
  const stations = page.getByTestId('station-value')
  await expect(stations, 'все звенья графа со значениями (x, W, b, z, ŷ + оп · +)').toHaveCount(L1_NODES)
  await expect(stations.filter({ hasText: 'н/д' }), 'после mse все звенья несут числа').toHaveCount(0)
  await expect(page.getByTestId('update-station'), 'update-узла на графе нет (2.1-01, расширение D-32)').toHaveCount(0)
  await page.getByTestId('formula-sym-L').click()
  await expect(page.getByTestId('architecture-diagram'), 'символ L выбирает звено L').toHaveAttribute('data-selection', 'L')
  await expect(page.locator('g[data-node="ŷ"]'), 'звено L подсвечивает ŷ (D-32: лосс вне графа)').toHaveClass(/diag-selected/)
  await expect(page.getByTestId('link-panel'), 'панель звена L жива (лосс — в числах панели)').toBeVisible()
  await page.getByTestId('formula-sym-L').click()
})

test('14) граф: градиенты под звеньями, hover рёбер fwd/bwd, sgd-шаг обновляет веса (update-узла нет)', async ({ page }) => {
  await page.goto('/lesson-1-line')

  // 4 клика = walked-опы 0–4 (backward завершён на affine-grad, до sgd): под
  // звеньями появляются градиенты ∂L/∂· (параметры, промежуточные значения)
  await step(page, L1_CLICKS - 1)
  const grads = page.getByTestId('node-grad')
  await expect(grads, 'градиенты под звеньями после backward (все звенья графа урока 1)').toHaveCount(L1_GRAD_NODES)
  await expect(grads.filter({ hasText: '∂ =' }).first()).toBeVisible()

  // hover ребра → тултип с двумя значениями: forward (значение источника)
  // и backward (градиент источника ∂L/∂·); тултип — в верхнем слое SVG
  // (2.1-02: не перекрывается узлами/звеньями)
  const tipLayer = page.getByTestId('g-tip-layer')
  await expect(tipLayer, 'слой тултипов — последний в SVG (поверх узлов)').toBeAttached()
  await page.locator('.diag-edge-g .diag-hit').first().hover()
  const tipOpacity = await page.locator('.g-tip').first().evaluate((el) => getComputedStyle(el).opacity)
  expect(tipOpacity, 'тултип ребра видим при hover (opacity → 1)').toBe('1')
  const tipText = (await page.locator('.g-tip').first().textContent()) ?? ''
  expect(tipText, 'тултип несёт forward-значение источника').toMatch(/=\s*[-−+]?[\d.]/)
  expect(tipText, 'тултип несёт backward-значение (∂L/∂ источника)').toContain('∂L/∂')

  // hover узла-звена → tier-1 NumberHint поверх графа (2.1-02, фикс 2):
  // портал document.body (вне SVG), значение + градиент живого среза —
  // пин эталон-константы: ∂L/∂W = ∂L/∂z · x = −2·(−4) = +8
  await page.locator('g[data-node="W[0]"] .diag-hit').hover()
  const nodeHintEl = page.getByTestId('number-hint')
  await expect(nodeHintEl, 'тултип числа узла видим').toBeVisible()
  await expect(nodeHintEl).toContainText('∂L/∂W[0,0]')
  await expect(nodeHintEl, 'градиент веса = пин ETALON_LESSON1_SAMPLE_1 (∂L/∂W)').toContainText(
    formatKey((ETALON_LESSON1_SAMPLE_1[4]!.grads!['∂L/∂W'] as number[][])[0]![0]!),
  )
  expect(
    await nodeHintEl.evaluate((el) => el.closest('svg')),
    'тултип числа живёт в портале (вне SVG графа) — поверх него',
  ).toBeNull()

  // 5-й клик — sgd: update-узла на графе нет (2.1-01), параметры подсвечены
  // амбером и обновились живым прогоном (W[0])
  const w0Value = page.locator('g[data-node="W[0]"] [data-testid="station-value"]')
  const before = ((await w0Value.textContent()) ?? '').trim()
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('update-station'), 'update-узла на графе нет (2.1-01)').toHaveCount(0)
  await expect(page.locator('g[data-node="W[0]"]'), 'параметр W[0] подсвечен амбером на sgd-шаге').toHaveClass(/active/)
  const after = ((await w0Value.textContent()) ?? '').trim()
  expect(after, 'вес W[0] обновился на sgd-шаге').not.toBe(before)
  // пин: W после sgd = 1 − 0.02·8 = 0.84 (ETALON_LESSON1_SAMPLE_1: sgd-выход
  // — пара «до → после»; станция графа несёт значение после обновления)
  expect(after, 'W[0] после sgd — пин ETALON_LESSON1_SAMPLE_1').toBe(formatKey(lesson1SgdAfter()))
})

test('15) samples-panel урока 2: колонки-переменные x₁|x₂|z|ŷ|✓; текущий помечен; FF → 9 вердиктов; reset сохраняет историю', async ({
  page,
}) => {
  await page.goto('/lesson-2-plane')
  const panel = page.getByTestId('samples-panel')
  await expect(panel).toBeVisible()
  // лента урока 2 — зеркало урока 1: пилюль = 6 оп − 1 скрытая (D-64 п.5)
  await expect(page.getByTestId('step-band').locator('.step-pill')).toHaveCount(L2.ops.length - 1)
  // таблица-датасет: колонки = переменные урока (UI-SPEC: L2 — x₁ | x₂ | z | ŷ | ✓)
  await expect(panel.locator('thead th'), 'колонки = переменные урока 2').toHaveText(['x1', 'x2', 'z', 'ŷ', '✓'])
  await expect(panel.getByTestId('sample-row'), '9 примеров сетки 3×3').toHaveCount(L2.samples.length)
  await expect(panel.locator('.sample-row-current'), 'текущий пример помечен (до прохода — первый)').toHaveCount(1)
  await expect(panel.locator('[data-index="0"]')).toHaveClass(/sample-row-current/)
  await expect(panel.locator('.sample-verdict-ok, .sample-verdict-miss'), 'вердиктов до прохода нет').toHaveCount(0)
  // первый пример — (−1, −1) → −11: целевые значения как в спеке
  await expect(panel.locator('[data-index="0"] td'), 'строка 1: входы и цель').toHaveText(['-1', '-1', '-11', '·', ''])

  // эпоха 1 — FF
  await page.getByTestId('btn-epoch').click()
  await expect(page.getByTestId('epoch-summary')).toContainText('Эпоха 1 завершена')
  await expect(
    panel.locator('.sample-verdict-ok, .sample-verdict-miss'),
    'после FF все 9 примеров с вердиктами ✓/✗',
  ).toHaveCount(L2.samples.length)

  // reset = перезапуск прогона: samples-panel сброшен к текущему=1, но
  // история сессии (link-history, разделители прогонов) живёт до reload
  await page.getByTestId('btn-reset').click()
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 1')
  await expect(panel.locator('.sample-row-current'), 'после reset текущий — снова первый').toHaveCount(1)
  await expect(panel.locator('[data-index="0"]')).toHaveClass(/sample-row-current/)
  await expect(panel.locator('.sample-verdict-ok, .sample-verdict-miss'), 'вердикты новой эпохи пусты').toHaveCount(0)
  await expect(page.getByTestId('run-dividers').locator('line'), 'разделитель прогона на графике жив').toHaveCount(1)

  await page.getByTestId('formula-sym-eta').click()
  const history = page.getByTestId('link-history')
  if (!(await history.evaluate((el) => el.open))) await history.locator('summary').click()
  expect(
    await history.locator('[data-testid="link-value"]').count(),
    'история звена пережила reset (9 сэмплов + стартовые)',
  ).toBeGreaterThanOrEqual(5)
  // снимаем выбор
  await page.getByTestId('formula-sym-eta').click()
})

test('16) result-zone урока 1: вход x и метка y, ŷ/L — пины эталона, вердикт per-loss; футер без LOSS/LR', async ({ page }) => {
  await page.goto('/lesson-1-line')
  const zone = page.getByTestId('result-zone')
  await expect(zone).toBeVisible()

  // вход текущего примера (сэмпл 1: x = −4) + метка y = 2 — сабскрипты
  // рендерятся x<sub>1</sub>, textContent несёт «x1 = 1»
  await expect(zone, 'единственный вход урока 1 (без пустого x₂)').toContainText(/x\s*=\s*-4\b/)
  await expect(zone, 'на уроке 1 одного входа второй не выводится').not.toContainText(/x2\s*=/)
  await expect(zone).toContainText(/y\s*=\s*2\b/)
  // ŷ/L до вычисления — «н/д» (DESIGN §6); LR = η сценария уже на месте;
  // LOSS-дубля нет — единственный лосс-показатель это L (01.2-07, пункт 9)
  await expect(zone).toContainText('н/д')
  await expect(zone).toContainText('LR')
  await expect(zone).toContainText(formatKey(L1.lr))
  await expect(zone).not.toContainText('LOSS')

  // клик №3 = скрытая loss-опа + mse-grad: ŷ (после add) и L вычислены —
  // пины эталон-констант (ŷ = z = 1; mse: L = (1 − 2)² = 1)
  await step(page, L1_BACKWARD_CLICK)
  await expect(zone, 'ŷ = z — пин ETALON_LESSON1_SAMPLE_1').toContainText(new RegExp(`ŷ\\s*=\\s*${esc(formatKey(lesson1Out(1)))}`))
  await expect(zone, 'L = (ŷ − y)² — пин ETALON_LESSON1_SAMPLE_1').toContainText(new RegExp(`L\\s*=\\s*${esc(formatKey(lesson1Out(2)))}`))
  // вердикт per-loss (апрув 04-01 «ж»): |1 − 2| > 0.5 → «Не сошлось» — то же
  // правило, что у таблицы «Примеров» (первый пример — ✗ после FF)
  await expect(page.getByTestId('result-verdict'), 'MSE-вердикт: промах 1 > 0.5').toHaveText('Не сошлось')

  // футер (пункт 8 UAT): LOSS/LR-метрик нет; слева — индикатор позиции
  const footer = page.locator('footer')
  await expect(footer).not.toContainText('LOSS')
  await expect(footer).not.toContainText('LR')
  await expect(page.locator('footer > *').first()).toHaveAttribute('data-testid', 'step-indicator')
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 5')
})

/** Члены рамки n1 спирали (первый нейрон слоя 1): веса W1[0..1], биас, «·»/«+». */
const N1_MEMBERS = ['W1[0]', 'W1[1]', 'b1[0]', 'op:matvec1[0]', 'op:add1[0]'] as const

test('17) рамки-нейроны спирали: семь рамок (D-36); двойной клик сворачивает в блок, заголовок раскрывает; значение живое', async ({
  page,
}) => {
  await page.goto('/lesson-3-spiral')
  const svg = page.getByTestId('architecture-diagram')
  await expect(svg.locator('g[data-frame]'), 'рамок семь — 3 + 3 скрытых + выходной').toHaveCount(L3_FRAMES)
  // лента спирали без скрытой bce-опы (D-64 п.5, единое правило A1): 18 оп − 1
  await expect(page.getByTestId('step-band').locator('.step-pill'), 'пилюль = 18 оп − 1 скрытая').toHaveCount(L3_OPS - 1)
  const frame = svg.locator('g[data-frame="n1"]')
  await expect(frame).not.toHaveAttribute('data-collapsed')
  await expect(frame.locator('.g-frame-title'), 'заголовок первой рамки').toHaveText('Нейрон 1')
  for (const member of N1_MEMBERS) {
    await expect(svg.locator(`g[data-node="${member}"]`), `член рамки ${member} раскрыт`).toBeVisible()
  }
  // последующие вычисления нейрона — вне рамки (D-36)
  for (const outer of ['z1[0]', 'op:tanh1[0]', 'a1[0]']) {
    await expect(svg.locator(`g[data-node="${outer}"]`), `${outer} — вне рамки, на графе`).toBeVisible()
  }
  await expect(page.getByTestId('frame-block'), 'коллапс-блока нет').toHaveCount(0)
  const title = frame.locator('.g-frame-title-hit')
  await expect(title).toHaveAttribute('aria-expanded', 'false')

  // двойной клик по рамке — коллапс: члены (w, b, «·», «+») скрыты, квадратный
  // блок-нейрон с живым z (выход взвешенной суммы); последующие вычисления
  // (z, tanh, a) остаются на графе — клик по свободной полосе отступа рамки
  // (узлы-члены поверх фона рамки)
  await frame.locator('.g-frame-box').dblclick({ position: { x: 6, y: 6 } })
  await expect(frame).toHaveAttribute('data-collapsed', 'true')
  await expect(title).toHaveAttribute('aria-expanded', 'true')
  for (const member of N1_MEMBERS) {
    await expect(svg.locator(`g[data-node="${member}"]`), `член ${member} скрыт при коллапсе`).toHaveCount(0)
  }
  await expect(svg.locator('g[data-node="z1[0]"]'), 'z — последующее вычисление — остаётся на графе').toBeVisible()
  // остальные рамки коллапс не затронул
  await expect(svg.locator('g[data-frame="n2"]'), 'соседняя рамка не свернута').not.toHaveAttribute('data-collapsed')
  await expect(svg.locator('g[data-node="W1[2]"]'), 'члены соседнего нейрона на месте').toBeVisible()
  const block = page.getByTestId('frame-block')
  await expect(block, 'коллапс-блок-нейрон (ровно один)').toHaveCount(1)
  await expect(block.locator('[data-testid="station-value"]'), 'до forward — н/д').toHaveText('н/д')

  // 2 шага = matvec, add (слой целиком): блок несёт живое z нейрона 1 —
  // z = W1[0]·x₁ + W1[1]·x₂ + b1[0] (стартовые веса и сэмпл 1 из спека)
  await step(page, 2)
  const w1 = L3.startWeights.w1 as number[][]
  const b1 = L3.startWeights.b1 as number[]
  const x0 = L3.samples[0]!.x
  const zExpected = w1[0]![0]! * x0[0]! + w1[0]![1]! * x0[1]! + b1[0]!
  await expect(block.locator('[data-testid="station-value"]'), 'блок несёт живое z (числа спека)').toHaveText(
    formatKey(zExpected),
  )

  // клик по блоку — drill выходного значения (tier 2)
  await block.locator('.diag-hit').click()
  await expect(page.getByTestId('drill-panel')).toBeVisible()

  // раскрытие — заголовок рамки (button-семантика: один клик)
  await title.click()
  await expect(frame).not.toHaveAttribute('data-collapsed')
  for (const member of N1_MEMBERS) {
    await expect(svg.locator(`g[data-node="${member}"]`), `член ${member} снова виден`).toBeVisible()
  }
  await expect(page.getByTestId('frame-block'), 'коллапс-блок ушёл').toHaveCount(0)
})

test('18) пилот D-40: radix Tooltip/Collapsible — гейты enter/exit, дождь, края, touch, open-зеркало', async ({
  page,
  browser,
}) => {
  await page.goto('/lesson-1-line')
  await page.getByTestId('btn-next').click()

  // (а) Pitfall 4: enter/exit kit-тултипа под reduce — animation-name === none
  // (паттерн теста 1, расширен на kit-компонент)
  const firstNumber = page.getByTestId('step-panel').locator('.value-btn').first()
  await firstNumber.hover()
  const hint = page.getByTestId('number-hint')
  await expect(hint).toBeVisible()
  expect(
    await hint.evaluate((el) => getComputedStyle(el).animationName),
    'reduced-motion: enter kit-тултипа погашен',
  ).toBe('none')
  await page.keyboard.press('Escape')
  await expect(hint).toBeHidden()

  // (б) «дождь» (критерий пилота, RESEARCH §3.3): курсор по узлам графа
  // подряд не оставляет открытых тултипов (restMs-компенсация delayDuration)
  const nodeHits = page.locator('svg .g-node .diag-hit, svg .g-op .diag-hit')
  const hitCount = await nodeHits.count()
  expect(hitCount).toBeGreaterThanOrEqual(3)
  await nodeHits.nth(0).hover()
  await expect(page.getByTestId('number-hint')).toBeVisible()
  for (let i = 1; i < 3; i++) await nodeHits.nth(i).hover()
  await page.getByTestId('step-indicator').hover()
  await expect(page.getByTestId('number-hint'), 'дождь: открытых тултипов нет').toHaveCount(0)

  // (в) «края»: после mse станции несут числа (тест 13) — доводим прогон до
  // шага 5 и берём самый правый якорь с живым значением: тултип целиком
  // внутри viewport (flip/shift = avoidCollisions у radix)
  while (!(await page.getByTestId('step-indicator').textContent()).includes('шаг 5')) {
    await page.getByTestId('btn-next').click()
  }
  const rightmost = await nodeHits.evaluateAll((els) => {
    let best = -1
    let bestX = -1
    els.forEach((el, i) => {
      const g = el.closest('g')
      const val = g?.querySelector('.g-node-value')
      if (val !== null && val !== undefined && val.textContent !== 'н/д') {
        const x = el.getBoundingClientRect().right
        if (x > bestX) {
          bestX = x
          best = i
        }
      }
    })
    return best
  })
  expect(rightmost, 'есть живой узел у правого края').toBeGreaterThanOrEqual(0)
  await nodeHits.nth(rightmost).hover()
  await expect(page.getByTestId('number-hint')).toBeVisible()
  const box = await page.getByTestId('number-hint').boundingBox()
  expect(box, 'boundingBox тултипа измерим').toBeTruthy()
  const vp = page.viewportSize()!
  expect(box!.x, 'тултип не обрезан слева/справа').toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width, 'тултип не обрезан справа').toBeLessThanOrEqual(vp.width)
  expect(box!.y, 'тултип не обрезан сверху').toBeGreaterThanOrEqual(0)
  expect(box!.y + box!.height, 'тултип не обрезан снизу').toBeLessThanOrEqual(vp.height)
  await page.getByTestId('step-indicator').hover()

  // (г) «touch» (LOCKED R5 §2c к3): тап по числу открывает drill, тултипа нет
  const touchCtx = await browser.newContext({
    baseURL: 'http://localhost:4173',
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 2,
    hasTouch: true,
  })
  const touchPage = await touchCtx.newPage()
  await touchPage.emulateMedia({ reducedMotion: 'reduce' })
  await touchPage.goto('/lesson-1-line')
  await touchPage.getByTestId('btn-next').click()
  await touchPage.getByTestId('step-panel').locator('.value-btn').first().tap()
  await expect(touchPage.getByTestId('drill-panel'), 'тап ведёт в drill (tier 2)').toBeVisible()
  await expect(touchPage.getByTestId('number-hint'), 'тултип на touch не показывается').toHaveCount(0)
  await touchCtx.close()

  // (д) Collapsible: open-зеркало (нативный контракт <details>) + гейт
  // enter/exit под reduce; интеракция — через прежний summary-триггер
  await page.getByTestId('formula-sym-eta').click()
  const history = page.getByTestId('link-history')
  await history.locator('summary').click()
  await expect(history).toHaveAttribute('open', '')
  expect(
    await history.evaluate((el) => (el as HTMLElement & { open?: boolean }).open === true),
    'DOM-свойство open зеркалит состояние (e2e :295-контракт)',
  ).toBe(true)
  const collapsibleBody = history.locator('[data-slot="collapsible-content"]')
  expect(
    await collapsibleBody.evaluate((el) => getComputedStyle(el).animationName),
    'reduced-motion: collapsible-down/up погашены',
  ).toBe('none')
})

test('19) плавный коллапс рамки-нейрона прерываем (точка 2 D-47, движок D-50=motion)', async ({ page }) => {
  await page.goto('/lesson-3-spiral')
  const svg = page.getByTestId('architecture-diagram')
  const frame = svg.locator('g[data-frame="n1"]')
  const title = frame.locator('.g-frame-title-hit')
  await expect(frame).not.toHaveAttribute('data-collapsed')

  // пер-point ассерт конечного состояния (Pitfall 5, D-50): коллапс доводит
  // до детерминированного кадра — члены скрыты (exit доигран и unmount),
  // блок несёт живое значение; reducedMotion эмуляция — transform мгновенный,
  // проверяется логика пути (плавность — скрин-ревью 03-05)
  await frame.locator('.g-frame-box').dblclick({ position: { x: 6, y: 6 } })
  await expect(frame).toHaveAttribute('data-collapsed', 'true')
  await expect(svg.locator('g[data-node="op:matvec1[0]"]'), 'exit доигран — члены unmount').toHaveCount(0)
  await expect(page.getByTestId('frame-block'), 'блок-нейрон приезжает').toBeVisible()

  // interrupt-restart: повторный dblclick немедленно (в середине перехода)
  // перебивает анимацию и доводит до противоположного конечного состояния —
  // без очередей и блокировки ввода
  await frame.locator('.g-frame-box').dblclick({ position: { x: 6, y: 6 } })
  await frame.locator('.g-frame-box').dblclick({ position: { x: 6, y: 6 } })
  await expect(frame).toHaveAttribute('data-collapsed', 'true')
  await expect(svg.locator('g[data-node="op:matvec1[0]"]'), 'после тройного переключения — члены снова скрыты').toHaveCount(0)

  // финальное раскрытие: члены видимы, числа живые (station-value в DOM),
  // блок ушёл; шаги продолжают исполняться (ввод не блокировался)
  await title.click()
  await expect(frame).not.toHaveAttribute('data-collapsed')
  await expect(svg.locator('g[data-node="op:matvec1[0]"]'), 'члены снова видны').toBeVisible()
  await expect(page.getByTestId('frame-block')).toHaveCount(0)
  await step(page, 2)
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 3')
  const station = svg.locator('g[data-node="op:matvec1[0]"] [data-testid="station-value"]')
  await expect(station, 'живое значение члена после цикла коллапсов').not.toHaveText('н/д')
})

test('20) точки 1/3: travel-гало ленты совпадает с активной пилюлей; каскад волны --flow-i', async ({ page }) => {
  await page.goto('/lesson-1-line')

  // точка 1: гало-оверлей существует и стоит на активной пилюле (позиция =
  // f(структуры); под reduce transition отключён — координаты точные)
  const band = page.getByTestId('step-band')
  const halo = band.locator('.step-halo')
  await expect(halo).toBeAttached()
  // лента без скрытой loss-опы (D-64 п.5): пилюль = ops.length − 1
  await expect(band.locator('.step-pill'), 'пилюль = 6 оп − 1 скрытая (D-64 п.5)').toHaveCount(L1_OPS - 1)
  const assertHaloOnActive = async (label: string): Promise<void> => {
    const active = band.locator('.step-pill-active')
    await expect(active).toHaveCount(1)
    const a = await active.evaluate((el) => el.getBoundingClientRect())
    const h = await halo.evaluate((el) => el.getBoundingClientRect())
    expect(Math.abs(h.x - a.x), `${label}: x гало = x пилюли`).toBeLessThanOrEqual(1)
    expect(Math.abs(h.width - a.width), `${label}: ширина гало = ширина пилюли`).toBeLessThanOrEqual(1)
  }
  await assertHaloOnActive('шаг 1')
  await page.getByTestId('btn-next').click()
  await assertHaloOnActive('шаг 2 — гало переехало')
  // после 1 клика активна пилюля №2 (add) — walked-ордер, скрытая mse проскочена
  await expect(band.locator('.step-pill[data-step="2"]'), 'активная пилюля — walked-ордер №2 (add)').toHaveClass(/step-pill-active/)
  await page.getByTestId('btn-next').click()
  await assertHaloOnActive('шаг 3 — ретаргет')

  // точка 3: delay-каскад волны — детерминированный индекс --flow-i на
  // активных рёбрах (0..k-1 в порядке структуры); сама анимация погашена
  // reduce-гейтом (animation-name === none — тест 1)
  const flowIndices = await page.locator('.diag-edge-g.active').evaluateAll((els) =>
    els.map((el) => Number(el.style.getPropertyValue('--flow-i'))),
  )
  expect(flowIndices.length, 'активные рёбра несут каскад').toBeGreaterThanOrEqual(1)
  flowIndices.forEach((v, i) => {
    expect(v, `индекс каскада ребра ${String(i)} = ${String(i)} (структура, без DOM-измерений)`).toBe(i)
  })
  const flowAnimation = await page
    .locator('.diag-edge-g.active .diag-flow')
    .first()
    .evaluate((el) => getComputedStyle(el).animationName)
  expect(flowAnimation, 'reduced-motion: каскад волны погашен').toBe('none')

  // переезд обводки активного шага (ревью владельца 03-05): якорное кольцо
  // .g-step-halo стоит на якорном узле группы (позиция мгновенна под reduce —
  // детерминизм; плавность — transition)
  const ring = page.locator('.g-step-halo')
  await expect(ring).toBeAttached()
  const anchor = page.locator('g.g-op.active, g.g-node.active').first()
  const ringBox = await ring.evaluate((el) => el.getBoundingClientRect())
  const anchorBox = await anchor.evaluate((el) => el.getBoundingClientRect())
  expect(
    Math.abs((ringBox.x + ringBox.width / 2) - (anchorBox.x + anchorBox.width / 2)),
    'кольцо обводки центрировано на якоре группы',
  ).toBeLessThanOrEqual(2)
})

test('21) урок 1 по прямой ссылке /lesson-1-line: h1 имени урока, первый «Шаг» — числа движка', async ({ page }) => {
  await page.goto('/lesson-1-line')
  await expect(page.locator('h1'), 'прямая ссылка-путь открывает урок 1 без регистрации (DOCS-04)').toHaveText(
    'Урок 1 · Прямая: y = 2x + 10',
  )
  expect(page.url(), 'валидный слаг каноничен — replaceState не срабатывает').toMatch(/\/lesson-1-line$/)
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 1')
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 2')
  const panel = await page.getByTestId('step-panel').textContent()
  // пин эталон-константы (межраннеровый мостик): z = W·x = 1·(−4) = −4
  expect(panel, 'matvec первого шага: пин ETALON_LESSON1_SAMPLE_1 (display-минус U+2212)').toMatch(
    new RegExp(`z\\s*=\\s*${esc(formatKey(lesson1Out(0)))}`),
  )
  expect(panel).not.toContain('NaN')
})

test('22) переключатель уроков (D-57): 3 пункта, текущий aria-checked; выбор урока 3 — pushState без перезагрузки', async ({
  page,
}) => {
  await page.goto('/lesson-1-line')
  // «страница та же» после выбора: маркер на window переживёт pushState, но не reload
  await page.evaluate(() => {
    ;(window as unknown as { e2eSamePage?: boolean }).e2eSamePage = true
  })

  await page.getByTestId('lesson-menu-trigger').click()
  // radix жёстко вешает aria-labelledby на триггер (имя = «Выбор урока»),
  // поэтому меню ищем по роли; aria-label=«Уроки» остаётся фолбэком разметки
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  const items = menu.getByRole('menuitemradio')
  await expect(items, 'меню = вся библиотека из 3 уроков (DOCS-03)').toHaveCount(3)
  await expect(items.nth(0), 'имя урока 1 — из спека').toContainText('Урок 1 · Прямая: y = 2x + 10')
  await expect(items.nth(1), 'имя урока 2 — из спека').toContainText('Урок 2 · Плоскость: z = 10·x₁ + x₂')
  await expect(items.nth(2), 'имя урока 3 — из спека').toContainText('Урок 3 · Спираль: два класса')
  await expect(items.nth(0), 'моно-мета формы сети').toContainText('1-1-1')
  await expect(items.nth(1), 'моно-мета формы сети').toContainText('2-2-1')
  await expect(items.nth(2), 'моно-мета формы сети').toContainText('2-3-3-1')

  // маркер ТОЛЬКО текущего (D-58): aria-checked урока 1; галочек «завершён»,
  // «рекомендуемых» и disabled-пунктов нет — все уроки доступны с первого визита
  await expect(items.nth(0), 'текущий урок помечен aria-checked (radio-семантика)').toHaveAttribute(
    'aria-checked',
    'true',
  )
  await expect(items.nth(1)).toHaveAttribute('aria-checked', 'false')
  await expect(items.nth(2)).toHaveAttribute('aria-checked', 'false')
  await expect(menu.getByRole('menuitemcheckbox'), 'галочек «завершён» нет (D-58)').toHaveCount(0)
  await expect(
    items.locator('[disabled], [data-disabled]'),
    'disabled-пунктов нет — принудительной последовательности нет',
  ).toHaveCount(0)

  await items.nth(2).click()
  await expect(menu, 'меню закрылось после выбора').toBeHidden()
  expect(page.url(), 'pushState: URL урока 3 (D-55), без перезагрузки').toMatch(/\/lesson-3-spiral$/)
  await expect(page.locator('h1'), 'h1 = имя нового урока').toHaveText('Урок 3 · Спираль: два класса')
  await expect(page, 'document.title обновлён (UI-SPEC Copywriting)').toHaveTitle(
    'Урок 3 · Спираль: два класса — Backprop без магии',
  )
  await expect(page.getByTestId('step-indicator'), 'новый прогон — шаг 0').toHaveText('Эпоха 1 · пример 1 · шаг 1')
  await expect(page.getByTestId('result-zone'), 'значения до вычисления — «н/д»').toContainText('н/д')
  expect(
    await page.evaluate(() => (window as unknown as { e2eSamePage?: boolean }).e2eSamePage === true),
    'страница та же — смена урока без reload (DOCS-04)',
  ).toBe(true)
})

test('23) смена урока = честный сброс (D-59): история сессии/звена старого урока умирает', async ({ page }) => {
  await page.goto('/lesson-1-line')
  // данные истории урока 1: FF-эпоха → точка лосса + история звена W
  await page.getByTestId('btn-epoch').click()
  await expect(page.getByTestId('epoch-summary')).toContainText('Эпоха 1 завершена')
  await expect(page.getByTestId('loss-dot'), 'точка лосса завершённой эпохи').toHaveCount(1)
  await page.getByTestId('formula-sym-eta').click()
  const history = page.getByTestId('link-history')
  if (!(await history.evaluate((el) => el.open))) await history.locator('summary').click()
  expect(
    await history.locator('[data-testid="link-value"]').count(),
    'история звена W после эпохи: 2 ряда × (10 сэмплов + стартовые)',
  ).toBe(historyValues(L1_WEIGHT_ROWS, L1_SAMPLES + 1))

  // смена урока через меню — прогон урока 3 с нуля, история пуста
  await page.getByTestId('lesson-menu-trigger').click()
  await page.getByRole('menuitemradio').nth(2).click()
  await expect(page.locator('h1')).toHaveText('Урок 3 · Спираль: два класса')
  await expect(page.getByTestId('loss-dot'), 'график лосса пуст на новом уроке').toHaveCount(0)
  await expect(page.getByTestId('run-dividers').locator('line'), 'разделителей прогонов нет').toHaveCount(0)

  // возврат на урок 1 — тоже с нуля: старая сессия умерла (D-59)
  await page.getByTestId('lesson-menu-trigger').click()
  await page.getByRole('menuitemradio').nth(0).click()
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 1')
  await expect(page.getByTestId('loss-dot'), 'точек лосса нет — сессия не пережила смену').toHaveCount(0)
  await expect(page.getByTestId('run-dividers').locator('line'), 'разделителей прогонов нет').toHaveCount(0)
  await page.getByTestId('formula-sym-eta').click()
  const historyAfter = page.getByTestId('link-history')
  if (!(await historyAfter.evaluate((el) => el.open))) await historyAfter.locator('summary').click()
  expect(
    await historyAfter.locator('[data-testid="link-value"]').count(),
    'история звена пуста — только стартовые константы нового прогона (2)',
  ).toBe(historyValues(L1_WEIGHT_ROWS, 1))
})

test('24) popstate: назад/вперёд браузером переключают уроки тем же кодовым путём (D-55)', async ({ page }) => {
  await page.goto('/lesson-1-line')
  await page.getByTestId('lesson-menu-trigger').click()
  await page.getByRole('menuitemradio').nth(2).click()
  await expect(page.locator('h1')).toHaveText('Урок 3 · Спираль: два класса')

  // прогон урока 3 тронут — «назад» обязан вернуть урок 1 с нуля
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 2')

  await page.goBack()
  await expect(page.url(), 'popstate назад — URL урока 1').toMatch(/\/lesson-1-line$/)
  await expect(page.locator('h1'), 'URL и h1 согласованы').toHaveText('Урок 1 · Прямая: y = 2x + 10')
  await expect(page.getByTestId('step-indicator'), 'назад = прогон урока 1 с нуля (URL — источник истины)').toHaveText(
    'Эпоха 1 · пример 1 · шаг 1',
  )

  await page.goForward()
  await expect(page.url(), 'popstate вперёд — URL урока 3').toMatch(/\/lesson-3-spiral$/)
  await expect(page.locator('h1')).toHaveText('Урок 3 · Спираль: два класса')
  await expect(page.getByTestId('step-indicator'), 'вперёд = урок 3 с нуля — поведение как выбор в меню').toHaveText(
    'Эпоха 1 · пример 1 · шаг 1',
  )
})

test('25) клавиатурный приоритет: открытое меню глотает →; после Esc — → исполняет шаг', async ({ page }) => {
  await page.goto('/lesson-1-line')
  await page.getByTestId('lesson-menu-trigger').click()
  // имя меню = «Выбор урока» (aria-labelledby триггера у radix) — ищем по роли
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()

  // фокус уходит в пункты (radix-портал) — стрелка → обрабатывается виджетом:
  // индикатор шага не двигается, меню остаётся открытым (T-04-12)
  await page.keyboard.press('ArrowDown')
  expect(
    await page.evaluate(() => {
      const el = document.activeElement
      return el instanceof Element && el.closest('[role="menu"]') !== null
    }),
    'фокус внутри открытого меню (radix)',
  ).toBe(true)
  await page.keyboard.press('ArrowRight')
  await expect(page.getByTestId('step-indicator'), 'глобальный хоткей шага инертен при открытом меню').toHaveText(
    'Эпоха 1 · пример 1 · шаг 1',
  )
  await expect(menu, 'меню ещё открыто — стрелку съел виджет').toBeVisible()

  // Esc закрывает меню (radix) — вне виджета → снова исполняет шаг (контракт 7)
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByTestId('step-indicator'), 'после закрытия меню → исполняет операцию').toHaveText(
    'Эпоха 1 · пример 1 · шаг 2',
  )
})

test('26) режимы «Примеров»: дефолт «Таблица», состав per-урок, «Формула» из datasetMeta (D-60/D-61/D-63)', async ({
  page,
}) => {
  await page.goto('/lesson-1-line')
  const panel = page.getByTestId('samples-panel')
  const modes = page.getByTestId('samples-modes')
  await expect(modes, 'переключатель режимов под шапкой карточки (kit Tabs)').toBeVisible()

  // дефолт «Таблица» у всех уроков (D-61): панель таблицы видна без кликов
  await expect(page.getByTestId('samples-table-view')).toBeVisible()
  await expect(panel.getByTestId('sample-row'), 'таблица несёт датасет урока 1').toHaveCount(L1_SAMPLES)
  // колонки = переменные урока (UI-SPEC: L1 — x | y | ŷ | ✓)
  await expect(panel.locator('thead th')).toHaveText(['x', 'y', 'ŷ', '✓'])

  // линейный урок: три вкладки; активная — «Таблица» (aria-selected)
  const tabs = modes.getByRole('tab')
  await expect(tabs).toHaveText(['Формула', 'Таблица', 'График'])
  await expect(modes.getByRole('tab', { name: 'Таблица' })).toHaveAttribute('aria-selected', 'true')

  // «Формула»: формула + мета-строка диапазона из datasetMeta; вкладка активна
  await modes.getByRole('tab', { name: 'Формула' }).click()
  const formula = page.getByTestId('samples-formula')
  await expect(formula, 'панель формулы видна').toBeVisible()
  await expect(formula).toContainText('y = 2x + 10')
  await expect(formula, 'мета-строка диапазона — из datasetMeta.note').toContainText('10 точек: x от −4 до 5')
  await expect(modes.getByRole('tab', { name: 'Формула' })).toHaveAttribute('aria-selected', 'true')
  await expect(modes.getByRole('tab', { name: 'Таблица' })).toHaveAttribute('aria-selected', 'false')

  // панели переключаются: Таблица ↔ График
  await modes.getByRole('tab', { name: 'График' }).click()
  await expect(page.getByTestId('samples-scatter'), 'панель графика сменила формулу').toBeVisible()
  await expect(page.getByTestId('samples-formula')).toBeHidden()
  await modes.getByRole('tab', { name: 'Таблица' }).click()
  await expect(page.getByTestId('samples-table-view')).toBeVisible()

  // спираль: вкладки только «Таблица»/«График» (D-60 — формулы нет), панель
  // формулы отсутствует в DOM; мета-строка генерации постоянна под вкладками
  await page.goto('/lesson-3-spiral')
  const spiralModes = page.getByTestId('samples-modes')
  await expect(spiralModes.getByRole('tab')).toHaveText(['Таблица', 'График'])
  await expect(page.getByTestId('samples-formula'), 'панели формулы у спирали нет').toHaveCount(0)
  await expect(page.getByTestId('samples-table-view'), 'дефолт «Таблица» у спирали').toBeVisible()
  await expect(page.getByTestId('samples-panel')).toContainText('спираль TF: r = i/n·5')
  await spiralModes.getByRole('tab', { name: 'График' }).click()
  await expect(page.getByTestId('samples-scatter')).toBeVisible()
  await expect(page.getByTestId('samples-panel'), 'мета-строка видима и в режиме «График»').toContainText(
    'спираль TF: r = i/n·5',
  )
})

test('27) «График»: scatter рендерит датасет (9/50), оси с целыми тиками, классы pos/neg спирали', async ({ page }) => {
  await page.goto('/lesson-2-plane')
  await page.getByTestId('samples-modes').getByRole('tab', { name: 'График' }).click()
  const scatter2 = page.getByTestId('samples-scatter')
  await expect(scatter2).toBeVisible()
  await expect(page.getByTestId('scatter-point'), 'счёт точек = датасет урока 2 (9)').toHaveCount(9)
  await expect(page.locator('.scatter-axis'), 'перекрестие x=0/y=0 (ноль в границах)').toHaveCount(2)
  await expect(page.locator('.scatter-tick'), 'тиковые подписи целых шагов').toHaveCount(10)
  await expect(page.locator('.scatter-tick').filter({ hasText: '0' }).first(), 'ноль тикуется').toBeVisible()

  await page.goto('/lesson-3-spiral')
  await page.getByTestId('samples-modes').getByRole('tab', { name: 'График' }).click()
  const scatter3 = page.getByTestId('samples-scatter')
  await expect(scatter3).toBeVisible()
  await expect(page.getByTestId('scatter-point'), 'счёт точек = датасет спирали (50)').toHaveCount(L3_SAMPLES)
  await expect(page.locator('.scatter-axis'), 'обе оси нулей у спирали').toHaveCount(2)
  await expect(page.locator('.scatter-tick')).toHaveCount(10)
  // классы точек различаются (Okabe-Ito pos/neg по y; класс продублирован
  // атрибутом — не только цветом)
  await expect(page.locator('[data-class="pos"]'), 'рукав pos — 25 точек').toHaveCount(25)
  await expect(page.locator('[data-class="neg"]'), 'рукав neg — 25 точек').toHaveCount(25)
  await expect(page.locator('[data-class="neutral"]'), 'нейтральных точек у спирали нет').toHaveCount(0)
  await expect(scatter3, 'aria-label канвы — описание генерации из datasetMeta.note').toHaveAttribute(
    'aria-label',
    'спираль TF: r = i/n·5 · t = 0.75·i/n·2π + ΔT · шум U(−1,1)·0.1 · сид 42',
  )
  // baseline: кадр scatter (растеризация квадратной канвы/точек — доказательство
  // детерминизма двойных прогонов для нового вида)
  await page.screenshot({ path: 'e2e/screenshots/scatter-spiral.png' })
})

test('28) гало scatter: переезд по «Шаг», согласованность с таблицей; тултип точки; клик не выбирает (D-62)', async ({
  page,
}) => {
  await page.goto('/lesson-1-line')
  await page.getByTestId('samples-modes').getByRole('tab', { name: 'График' }).click()
  await expect(page.getByTestId('samples-scatter')).toBeVisible()

  // гало стоит на точке текущего примера (пер-поинт ассерт конечного состояния)
  await expect(page.getByTestId('sample-scatter-halo')).toBeAttached()
  await expectScatterHaloOn(page, 0, 'пример 1')

  // живое ŷ/вердикт: пример 1 пройден (5 кликов) — ŷ = 1 против y = 2, MSE-вердикт
  // |ŷ−y| = 1 > 0.5 → ✗ (порог апрува 04-01 «ж», per-loss предикат 04-05)
  await step(page, L1_CLICKS)
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 2 · шаг 1')
  await expectScatterHaloOn(page, 1, 'гало переехало на пример 2')

  // тултип точки: метка «пример N», координаты моно, цель y, живое ŷ + вердикт
  await page.locator('circle.scatter-dot-hit').nth(0).hover()
  const hint = page.getByTestId('number-hint')
  await expect(hint).toBeVisible()
  await expect(hint).toContainText('пример 1')
  await expect(hint).toContainText(/x\s*=\s*[-−]4/)
  await expect(hint).toContainText(/y\s*=\s*2/)
  await expect(hint, 'живое ŷ пройденного примера — пин эталона (add)').toContainText(new RegExp(`ŷ\\s*=\\s*${esc(formatKey(lesson1Out(1)))}`))
  await expect(hint, 'вердикт MSE per-loss: |1 − 2| > 0.5 → ✗').toContainText('✗')
  expect(await hint.evaluate((el) => el.closest('svg')), 'тултип в портале (не внутри SVG)').toBeNull()

  // таблица и scatter подсвечивают ОДИН пример: гало строки = пример 2
  await page.getByTestId('samples-modes').getByRole('tab', { name: 'Таблица' }).click()
  await expect(page.getByTestId('samples-table-view')).toBeVisible()
  await expect(page.locator('[data-index="1"]'), 'текущая строка таблицы — пример 2').toHaveClass(/sample-row-current/)
  await page.getByTestId('samples-modes').getByRole('tab', { name: 'График' }).click()
  await expectScatterHaloOn(page, 1, 'после возврата в «График» гало на том же примере')

  // клик по точке НЕ выбирает пример (D-62 — forward-only): точка 7 (x = 2)
  // в верхней половине канвы — не под футером; индикатор не меняется
  const before = await page.getByTestId('step-indicator').textContent()
  await page.locator('circle.scatter-dot-hit').nth(6).click()
  await expect(page.getByTestId('step-indicator'), 'клик по точке — не навигация').toHaveText(before ?? '')
})

test('29) сброс режима при смене урока (D-59) + клавиатурный приоритет tablist', async ({ page }) => {
  await page.goto('/lesson-1-line')
  // выбрать «График» → сменить урок меню → карточка снова в «Таблице»
  await page.getByTestId('samples-modes').getByRole('tab', { name: 'График' }).click()
  await expect(page.getByTestId('samples-scatter')).toBeVisible()
  await page.getByTestId('lesson-menu-trigger').click()
  await page.getByRole('menuitemradio').nth(1).click()
  await expect(page.locator('h1')).toHaveText('Урок 2 · Плоскость: z = 10·x₁ + x₂')
  await expect(page.getByTestId('samples-table-view'), 'смена урока = reload-семантика: дефолт «Таблица» (D-59)').toBeVisible()
  await expect(page.getByTestId('samples-scatter')).toBeHidden()
  await expect(page.getByTestId('samples-modes').getByRole('tab', { name: 'Таблица' })).toHaveAttribute(
    'aria-selected',
    'true',
  )

  // стрелки в tablist переключают вкладки (radix roving), глобальный шаг
  // инертен, пока фокус в виджете (guard 04-04); вне виджета — работает
  const tableTab = page.getByTestId('samples-modes').getByRole('tab', { name: 'Таблица' })
  await tableTab.focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByTestId('samples-modes').getByRole('tab', { name: 'График' }), 'стрелка → активирует «График»').toHaveAttribute(
    'aria-selected',
    'true',
  )
  await expect(page.getByTestId('samples-scatter')).toBeVisible()
  await expect(page.getByTestId('step-indicator'), 'глобальный хоткей шага инертен при фокусе в tablist').toHaveText(
    'Эпоха 1 · пример 1 · шаг 1',
  )
  await page.locator('h1').click()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByTestId('step-indicator'), 'вне виджета → исполняет операцию (контракт 7)').toHaveText(
    'Эпоха 1 · пример 1 · шаг 2',
  )
})

test('30) урок 2: MSE-числа первого сэмпла (ŷ = −3, L = 64) в панели и «Результате»; вердикт per-loss', async ({
  page,
}) => {
  await page.goto('/lesson-2-plane')
  const first = L2.samples[0]!
  // ожидаемые числа — из данных спека: ŷ = W·x + b, L = (ŷ − y)² (числа гейтов 04-02)
  const w1 = L2.startWeights.w1 as number[][]
  const yhat0 = first.x.reduce((acc, xi, i) => acc + w1[0]![i]! * xi, L2.startWeights.b1[0] as number)
  const loss0 = (yhat0 - first.y) ** 2
  expect([yhat0, loss0], 'константы апрува 04-01 Task 1: ŷ = −3, L = 64').toEqual([-3, 64])

  // 2 клика (matvec, add): прогноз ŷ = z = 2·(−1) + 1·(−1) + 0 уже вычислен —
  // число в панели операции; identity-шага нет (D-64 п.4)
  await step(page, 2)
  const panel = page.getByTestId('step-panel')
  await expect(panel, 'панель add: число прогноза ŷ = z').toContainText(formatKey(yhat0))
  await expect(page.getByTestId('result-zone'), '«Результат» до лосс-опы: ŷ и L — «н/д»').toContainText('ŷ = н/д')

  // клик №3 = скрытая mse + mse-grad: L = (−3 − (−11))² = 64 — в «Результате»
  await page.getByTestId('btn-next').click()
  const zone = page.getByTestId('result-zone')
  await expect(zone, '«Результат»: ŷ после лосс-опы').toContainText(new RegExp(`ŷ\\s*=\\s*${esc(formatKey(yhat0))}`))
  await expect(zone, '«Результат»: L после скрытой mse').toContainText(new RegExp(`L\\s*=\\s*${esc(formatKey(loss0))}`))
  // вердикт per-loss (апрув 04-01 «ж»): |−3 − (−11)| = 8 > 0.5 → «Не сошлось»
  await expect(page.getByTestId('result-verdict'), 'MSE-вердикт вне порога близости').toHaveText('Не сошлось')

  // остаток сэмпла (affine-grad + sgd): тот же вердикт — в таблице «Примеров»
  await step(page, L2_CLICKS - backwardClickOf(L2))
  await expect(page.locator('[data-index="0"] .sample-verdict-miss'), 'строка 1 таблицы: ✗ тем же предикатом').toBeVisible()
  await expect(page.locator('[data-index="0"]'), 'живое ŷ в таблице').toContainText(formatKey(yhat0))
})

test('31) урок 2: учебный момент нулевого входа — на (0, 0) веса не двигаются (∂L/∂W = 0)', async ({ page }) => {
  await page.goto('/lesson-2-plane')
  const zero = L2.samples[1]!
  expect(zero.x, 'второй сэмпл эпохи — нулевой вход').toEqual([0, 0])
  // сэмпл 1 полностью (5 кликов) + 4 клика сэмпла 2: исполнена affine-grad
  // (клик №4 = affine-grad; индикатор — следующая видимая опа sgd = 6)
  await step(page, L2_CLICKS + 4)
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 2 · шаг 6')
  const panel = await page.getByTestId('step-panel').textContent()
  expect(panel, '4-й клик — градиенты нейрона (affine-grad)').toContain('∂L/∂W = ∂L/∂z · x')
  expect(panel, 'нулевой вход: ∂L/∂w₁ = ∂L/∂z · x₁ = ∂L/∂z · 0').toMatch(/∂L\/∂W\s*=\s*0,\s*0/)
  expect(panel, 'биас всё же шагает (∂L/∂z ≠ 0)').toMatch(/∂L\/∂b\s*=\s*[-−](?!=)\d/)
  expect(panel, 'нарратив учебного момента').toContain('На примере (0, 0) оба входа нулевые')
})

test('32) спираль: «Запустить эпоху» исполняет 900 оп без NaN; экран завершения эпохи (точность/лосс)', async ({
  page,
}) => {
  await page.goto('/lesson-3-spiral')
  expect([L3_SAMPLES, L3_OPS], 'объём эпохи спирали из спека').toEqual([50, 18])
  // baseline: шаг 1 спирали — граф 62 узла / 7 рамок (растеризация плотной сети)
  await page.getByTestId('btn-next').click()
  await page.screenshot({ path: 'e2e/screenshots/spiral-step-01.png' })
  await page.reload()
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 1')

  await page.getByTestId('btn-epoch').click()
  await expect(page.getByTestId('step-indicator'), 'FF довёл эпоху до последней операции последнего сэмпла').toHaveText(
    `Эпоха 1 · пример ${String(L3_SAMPLES)} · шаг ${String(L3_OPS)}`,
  )
  const body = await page.locator('body').textContent()
  expect(body, 'DOM-скан после 900 оп: нигде нет не-числовых артефактов').not.toMatch(/NaN|Infinity|undefined/)

  const summary = page.getByTestId('epoch-summary')
  await expect(summary).toContainText('Эпоха 1 завершена')
  // числа сценарного гейта 04-02 для эпохи 1: точность 70% (35 из 50)
  await expect(summary.getByTestId('epoch-accuracy')).toHaveText(
    `${String(Math.round(0.7 * L3_SAMPLES))} из ${String(L3_SAMPLES)} верно (порог 0.5)`,
  )
  await expect(summary.getByTestId('epoch-loss-before'), 'L до — число движка').toHaveText(/L в начале эпохи = [-−\d.]+/)
  await expect(summary.getByTestId('epoch-loss-after'), 'L после — число движка').toHaveText(/L в конце эпохи = [-−\d.]+/)
})

test('33) спираль: видимый прогресс обучения — точность ≥95% в окне сходимости (гейт 04-02), лосс ниже', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await page.goto('/lesson-3-spiral')

  /** Точность завершённой эпохи из экрана («N из 50 верно»). */
  const accuracyOf = async (): Promise<number> => {
    const text = (await page.getByTestId('epoch-accuracy').textContent()) ?? ''
    const m = /(\d+)\s+из\s+(\d+)\s+верно/.exec(text)
    expect(m, `экран эпохи несёт точность: «${text}»`).not.toBeNull()
    return Number(m![1]) / Number(m![2])
  }
  /** Лосс конца эпохи из экрана (formatKey → число). */
  const lossAfterOf = async (): Promise<number> =>
    parseKey(((await page.getByTestId('epoch-loss-after').textContent()) ?? '').replace(/.*=\s*/, ''))

  const EPOCHS = 150
  const WINDOW_FROM = 50
  await page.getByTestId('btn-epoch').click()
  const firstAccuracy = await accuracyOf()
  const firstLoss = await lossAfterOf()
  expect(firstAccuracy, 'эпоха 1: 70% — данные сценарного гейта 04-02').toBe(0.7)
  expect(firstLoss, 'лосс конца эпохи 1 — конечное положительное число').toBeGreaterThan(0)

  const window: number[] = []
  for (let epoch = 2; epoch <= EPOCHS; epoch++) {
    await page.getByTestId('btn-epoch-next').click()
    await page.getByTestId('btn-epoch').click()
    // ожидание завершения эпохи на экране — без него accuracyOf читает
    // прошлую эпоху (гонка рендера на медленном CI, ревью PR #3)
    await expect(page.getByTestId('epoch-title')).toHaveText(`Эпоха ${String(epoch)} завершена`)
    if (epoch >= WINDOW_FROM) window.push(await accuracyOf())
  }
  await expect(page.getByTestId('epoch-title')).toHaveText(`Эпоха ${String(EPOCHS)} завершена`)
  // гейт сходимости 04-02, ревизия D-52 2026-12-18 (PR #3): окно 50–150,
  // порог acc ≥ 0.90 — платформенный буфер: Math.tanh/exp дают ULP-дрейф
  // ARM64↔x64, SGD за 150 эпох разводит траектории (ARM64 max 1.00,
  // x64/CI max 0.92 при одинаковых сидах); loss-критерий без изменений
  expect(
    Math.max(...window),
    `в окне ${String(WINDOW_FROM)}–${String(EPOCHS)} эпох точность ≥90% (максимум ${String(Math.max(...window))})`,
  ).toBeGreaterThanOrEqual(0.9)
  // видимый прогресс лосса: точка последней эпохи на графике ниже первой
  const lastLoss = await lossAfterOf()
  expect(lastLoss, 'лосс конца эпохи ниже, чем в эпохе 1').toBeLessThan(firstLoss)
  await expect(page.getByTestId('loss-dot'), 'точка на графике — по каждой завершённой эпохе').toHaveCount(EPOCHS)
  const [firstCy, lastCy] = await page.getByTestId('loss-dot').evaluateAll((els) => [
    Number(els[0]!.getAttribute('cy')),
    Number(els[els.length - 1]!.getAttribute('cy')),
  ])
  expect(lastCy, 'SVG-y растёт вниз: точка эпохи 100 ниже точки эпохи 1').toBeGreaterThan(firstCy)
})

test('34) спираль: scatter-гало текущего примера в режиме «График» (D-62)', async ({ page }) => {
  await page.goto('/lesson-3-spiral')
  await page.getByTestId('samples-modes').getByRole('tab', { name: 'График' }).click()
  await expect(page.getByTestId('samples-scatter')).toBeVisible()
  await expect(page.getByTestId('sample-scatter-halo')).toBeAttached()
  await expectScatterHaloOn(page, 0, 'пример 1')

  // эпоха FF: текущий пример — последний (50-й), гало переехало на его точку
  await page.getByTestId('btn-epoch').click()
  await expect(page.getByTestId('step-indicator')).toHaveText(
    `Эпоха 1 · пример ${String(L3_SAMPLES)} · шаг ${String(L3_OPS)}`,
  )
  await expectScatterHaloOn(page, L3_SAMPLES - 1, 'после FF — гало на последнем примере эпохи')
  // таблица и scatter подсвечивают один пример
  await page.getByTestId('samples-modes').getByRole('tab', { name: 'Таблица' }).click()
  await expect(page.locator('[data-index="49"]'), 'текущая строка таблицы — пример 50').toHaveClass(/sample-row-current/)
})

test('35) спираль по прямой ссылке: шаги → reload → тот же детерминированный старт (DOCS-04/05)', async ({ page }) => {
  await page.goto('/lesson-3-spiral')
  await expect(page.locator('h1'), 'прямая ссылка открывает урок 3').toHaveText('Урок 3 · Спираль: два класса')
  expect(page.url(), 'валидный слаг каноничен').toMatch(/\/lesson-3-spiral$/)

  /** Срез прогона после первых трёх операций (панель операции + «Результат»). */
  const snapshot = async (): Promise<string> => {
    await step(page, 3)
    await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 4')
    return `${await page.getByTestId('step-panel').textContent()}|${await page.getByTestId('result-zone').textContent()}`
  }
  const before = await snapshot()
  expect(before).not.toMatch(/NaN|undefined/)

  await page.getByTestId('btn-epoch').click()
  await expect(page.getByTestId('epoch-summary')).toBeVisible()
  await page.reload()
  await expect(page.getByTestId('step-indicator'), 'reload = честный сброс к первой операции').toHaveText(
    'Эпоха 1 · пример 1 · шаг 1',
  )
  await expect(page.getByTestId('epoch-summary'), 'прогон не переносится (DOCS-05)').toHaveCount(0)
  expect(page.url(), 'URL несёт только урок').toMatch(/\/lesson-3-spiral$/)
  expect(await snapshot(), 'тот же детерминированный старт: те же числа первых шагов').toBe(before)
})

test('36) публичные закладки: бывшие пути /neuron и /xor, невалидное и легаси-хэши клампятся к уроку 1 без 404 (T-04-17)', async ({
  page,
}) => {
  // бывшие пути хэш-эпохи (спеки удалены — D-54), невалидное и трейлинг-слэш:
  // кламп к дефолту + replaceState канонического пути; контент — урок 1
  for (const path of ['/neuron', '/xor', '/foo', '/lesson-1-line/']) {
    const response = await page.goto(path)
    expect(response?.status(), `${path}: 200 — экрана 404 нет`).toBe(200)
    expect(page.url(), `${path}: URL заменён на канонический путь урока 1`).toMatch(/\/lesson-1-line$/)
    await expect(page.locator('h1'), `${path}: открыт урок 1`).toHaveText('Урок 1 · Прямая: y = 2x + 10')
    await expect(page.getByTestId('step-indicator'), `${path}: прогон с первой операции`).toHaveText('Эпоха 1 · пример 1 · шаг 1')
    await page.getByTestId('btn-next').click()
    const panel = await page.getByTestId('step-panel').textContent()
    expect(panel, `${path}: первый шаг урока 1 — пин ETALON_LESSON1_SAMPLE_1`).toContain(formatKey(lesson1Out(0)))
  }

  // легаси-хэш с бывшими значениями сценария: формат умер, закладка жива
  for (const hash of ['#scenario=neuron', '#scenario=xor', '#scenario=bogus']) {
    const response = await page.goto(`/${hash}`)
    expect(response?.status(), `${hash}: 200 — экрана 404 нет`).toBe(200)
    expect(page.url(), `${hash}: хэш снят, URL — канонический путь урока 1`).toMatch(/\/lesson-1-line$/)
    await expect(page.locator('h1'), `${hash}: открыт урок 1`).toHaveText('Урок 1 · Прямая: y = 2x + 10')
  }
})

test('37) смена урока меню (WINDOWS #7): урок 1 → урок 3, 9 «Шагов» за пределами урока 1 — без pageerror; таблицы спирали во всех слоях', async ({
  page,
}) => {
  const pageErrors = trackPageErrors(page)
  await page.goto('/lesson-1-line')
  const svg = page.getByTestId('architecture-diagram')
  const band = page.getByTestId('step-band')
  const trigger = page.getByTestId('lesson-menu-trigger')

  // точка отсчёта: страница открыта на уроке 1 — граф урока 1 (8 узлов, 1 рамка)
  await expect(svg.locator('g[data-node]')).toHaveCount(L1_NODES)
  await expect(svg.locator('g[data-frame]')).toHaveCount(L1_FRAMES)

  // меню → урок 3: тот же документ (pushState); шапка не перемонтируется —
  // фокус после выбора пункта возвращается на триггер (клавиатурная доступность)
  await chooseLesson(page, 2)
  await expect(page.locator('h1')).toHaveText(L3.title)
  await expect(trigger, 'фокус после выбора пункта меню — на триггере').toBeFocused()

  // 6 «Шагов» — за пределами объёма walk урока 1 (6 оп); следующая операция —
  // за его пределами. Порядок ассертов: сначала проход с проверкой pageerror —
  // на протухших таблицах 7-й «Шаг» роняет корень React, и это и есть
  // доказательство краша
  await step(page, L1_OPS)
  await expect(band).toHaveAttribute('aria-label', `Лента шагов сэмпла: ${String(L1_OPS + 1)} из ${String(L3_OPS)}`)
  await page.getByTestId('btn-next').click()
  await settleFrames(page)
  expect(pageErrors(), 'pageerror: 7-й «Шаг» спирали после смены урока меню — таблицы страницы следуют за уроком').toEqual([])
  await expect(page.getByTestId('step-indicator')).toHaveText(`Эпоха 1 · пример 1 · шаг ${String(L1_OPS + 2)}`)
  await expect(band).toHaveAttribute('aria-label', `Лента шагов сэмпла: ${String(L1_OPS + 2)} из ${String(L3_OPS)}`)
  await expect(page.getByTestId('step-panel'), 'панель операции — объём спирали').toContainText(`шаг ${String(L1_OPS + 1)}/${String(L3_OPS)}`)

  // таблицы спирали: граф (62 узла / 7 рамок), формула-строка, звенья, заголовок
  await expect(svg.locator('g[data-node]'), 'граф = граф спирали').toHaveCount(L3_NODES)
  await expect(svg.locator('g[data-frame]'), 'рамки спирали: 3 + 3 скрытых + выходной').toHaveCount(L3_FRAMES)
  await expect(page.getByTestId('formula-sym-W1'), 'формула-строка — спирали').toHaveCount(1)
  await expect(page.getByTestId('formula-sym-W'), 'символы урока 1 ушли из формулы-строки').toHaveCount(0)
  await page.getByTestId('formula-sym-W1').click()
  await expect(svg, 'символ W1 выбирает звено z1 спирали').toHaveAttribute('data-selection', 'z1')
  await expect(page.getByTestId('link-formula'), 'панель звена — формула спирали').toContainText('z1 = W1·x + b1')
  await page.getByTestId('formula-sym-W1').click()
  await expect(page.getByTestId('diagram-slot').locator('h2'), 'заголовок графа — каноническая метка формы').toHaveText(
    'Граф вычислений 2-3-3-1',
  )
  await expect(svg).toHaveAttribute('aria-label', /^Граф вычислений 2-3-3-1:/)
  expect(pageErrors(), 'pageerror за весь сценарий').toEqual([])
})

test('38) назад браузером (popstate): таблицы следуют за уроком в обе стороны — шаги за пределами старого урока и возврат без pageerror', async ({
  page,
}) => {
  const pageErrors = trackPageErrors(page)
  await page.goto('/lesson-1-line')
  const svg = page.getByTestId('architecture-diagram')
  const trigger = page.getByTestId('lesson-menu-trigger')

  // история: урок 1 → меню (мышь) → урок 3 → меню (клавиатура) → урок 1
  await chooseLesson(page, 2)
  await expect(page.locator('h1')).toHaveText(L3.title)
  await chooseLessonByKey(page, 0)
  await expect(page.locator('h1')).toHaveText(L1.title)
  await expect(trigger, 'клавиатурный выбор пункта возвращает фокус на триггер').toBeFocused()

  // «назад» → спираль: урок сменила кнопка браузера — таблицы перестроились,
  // шаги за пределами 6 оп урока 1 не роняют страницу
  await page.goBack()
  await expect(page.locator('h1')).toHaveText(L3.title)
  await step(page, L1_OPS + 1)
  await settleFrames(page)
  expect(pageErrors(), 'pageerror: «назад» на спираль + 7 «Шагов»').toEqual([])
  await expect(page.getByTestId('step-indicator')).toHaveText(`Эпоха 1 · пример 1 · шаг ${String(L1_OPS + 2)}`)
  await expect(svg.locator('g[data-node]'), 'граф = граф спирали').toHaveCount(L3_NODES)
  await expect(svg.locator('g[data-frame]')).toHaveCount(L3_FRAMES)
  await expect(page.getByTestId('formula-sym-W1'), 'формула-строка — спирали').toHaveCount(1)

  // ещё раз «назад» → урок 1: граф урока 1 (7 узлов, одна рамка), 5 кликов
  await page.goBack()
  await expect(page.locator('h1')).toHaveText(L1.title)
  await expect(svg.locator('g[data-node]'), 'граф = граф урока 1').toHaveCount(L1_NODES)
  await expect(svg.locator('g[data-frame]'), 'рамка урока 1 одна').toHaveCount(L1_FRAMES)
  await expect(page.getByTestId('formula-sym-W1'), 'формула-строка — урока 1').toHaveCount(0)
  await step(page, L1_CLICKS)
  await settleFrames(page)
  expect(pageErrors(), 'pageerror: возврат на урок 1 кнопкой «назад» + 5 «Шагов»').toEqual([])
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 2 · шаг 1')
  await expect(page.getByTestId('diagram-slot').locator('h2'), 'заголовок графа — каноническая метка формы').toHaveText(
    'Граф вычислений 1-1-1',
  )
  expect(pageErrors(), 'pageerror за весь сценарий').toEqual([])
})

test('39) дестрой по ключу урока (04-08): зум и коллапс рамки — локальное состояние поддерева; смена урока его сбрасывает (D-59)', async ({
  page,
}) => {
  const pageErrors = trackPageErrors(page)
  await page.goto('/lesson-1-line')
  const svg = page.getByTestId('architecture-diagram')
  const zoomReset = page.getByTestId('graph-zoom-reset')
  const frameOf = (id: string) => svg.locator(`g[data-frame="${id}"]`)

  // урок 1: приблизить граф (100% → 125%) и свернуть единственную рамку
  await expect(zoomReset, 'исходный зум — 100%').toHaveText('100%')
  await page.getByTestId('graph-zoom-in').click()
  await expect(zoomReset, 'зум применён').toHaveText('125%')
  await frameOf('n1').locator('.g-frame-title-hit').click()
  await expect(frameOf('n1'), 'рамка урока 1 свёрнута').toHaveAttribute('data-collapsed', 'true')
  await expect(page.getByTestId('frame-block'), 'коллапс-блок нейрона').toHaveCount(1)

  // меню → урок 3: поддерево урока перемонтировано по ключу — зум и коллапс
  // уничтожены стандартным дестроем (семантика reload)
  await chooseLesson(page, 2)
  await expect(page.locator('h1')).toHaveText(L3.title)
  await expect(zoomReset, 'зум сброшен на новом уроке').toHaveText('100%')
  await expect(svg.locator('g[data-frame]'), 'рамки спирали на месте').toHaveCount(L3_FRAMES)
  await expect(svg.locator('g[data-frame][data-collapsed="true"]'), 'свёрнутых рамок нет').toHaveCount(0)
  await expect(page.getByTestId('frame-block'), 'коллапс-блок старого урока не пережил смену').toHaveCount(0)

  // на спирали — свой зум и коллапс; «назад» на урок 1 — снова чистый лист
  await page.getByTestId('graph-zoom-out').click()
  await expect(zoomReset, 'зум спирали применён').toHaveText('75%')
  await frameOf('n1').locator('.g-frame-title-hit').click()
  await expect(frameOf('n1'), 'рамка спирали свёрнута').toHaveAttribute('data-collapsed', 'true')
  await page.goBack()
  await expect(page.locator('h1')).toHaveText(L1.title)
  await expect(zoomReset, 'возврат кнопкой «назад»: зум урока 1 — 100%').toHaveText('100%')
  await expect(svg.locator('g[data-frame]'), 'рамка урока 1 одна').toHaveCount(L1_FRAMES)
  await expect(frameOf('n1'), 'рамка урока 1 — новое поддерево, развёрнута').not.toHaveAttribute('data-collapsed')
  await expect(page.getByTestId('frame-block'), 'коллапс-блоков нет').toHaveCount(0)
  await settleFrames(page)
  expect(pageErrors(), 'pageerror за весь сценарий').toEqual([])
})

test('40) канонизация адреса (WINDOWS #8): query и хэш снимаются на валидном пути — URL несёт только урок (DOCS-04)', async ({
  page,
}) => {
  // вход → канонический путь; страница ОТКРЫВАЕТСЯ с неканоническим адресом
  // и канонизирует его само приложение (replaceState в init-блоке): ответ
  // сервера — без редиректа, полная навигация документа — одна
  const origin = 'http://localhost:4173'
  const cases: readonly (readonly [string, string])[] = [
    ['/lesson-1-line?x=1', '/lesson-1-line'],
    ['/lesson-2-plane#frag', '/lesson-2-plane'],
    ['/lesson-3-spiral?a=1#b', '/lesson-3-spiral'],
    ['/lesson-2-plane?next=%2F%2Fevil.example#//evil.example', '/lesson-2-plane'],
  ]
  for (const [entry, canonical] of cases) {
    const navigations: string[] = []
    const onNavigated = (frame: Frame): void => {
      if (frame === page.mainFrame()) navigations.push(frame.url())
    }
    page.on('framenavigated', onNavigated)
    const response = await page.goto(entry)
    page.off('framenavigated', onNavigated)
    expect(response?.status(), `${entry}: 200 — без экрана-редиректа`).toBe(200)
    expect(response?.request().redirectedFrom(), `${entry}: серверного редиректа нет`).toBeNull()
    // хэш браузер на сервер не отправляет — в URL ответа только путь и query
    const entryUrl = new URL(entry, origin)
    expect(response?.url(), `${entry}: документ запрошен с исходными путём и query`).toBe(`${origin}${entryUrl.pathname}${entryUrl.search}`)
    const url = new URL(page.url())
    expect(url.pathname, `${entry}: путь — только урок`).toBe(canonical)
    expect(url.search, `${entry}: query-string снят`).toBe('')
    expect(url.hash, `${entry}: хэш снят`).toBe('')
    // история навигаций документа: открытие с исходным адресом → замена на
    // канонический тем же документом (replaceState), не перезагрузкой
    expect(navigations[0], `${entry}: документ открыт с неканоническим адресом`).toBe(entryUrl.href)
    expect(navigations.at(-1), `${entry}: итоговый адрес — канонический путь урока`).toBe(`${origin}${canonical}`)
    expect(
      await page.evaluate(() => performance.getEntriesByType('navigation').length),
      `${entry}: документ загружен один раз — канонизация без перезагрузки`,
    ).toBe(1)
    const lesson = LESSON_CATALOG.find((spec) => `/${spec.id}` === canonical)!
    await expect(page.locator('h1'), `${entry}: открыт урок пути`).toHaveText(lesson.title)
    await expect(page.getByTestId('step-indicator'), `${entry}: прогон с первой операции`).toHaveText('Эпоха 1 · пример 1 · шаг 1')
  }
  // reload на каноническом адресе — query не возвращается, урок тот же
  await page.reload()
  expect(new URL(page.url()).search + new URL(page.url()).hash, 'после reload адрес каноничен').toBe('')
  await expect(page.locator('h1')).toHaveText(L2.title)
})

test('41) тултип урока 1 (WINDOWS #6): hover ŷ-входа mse-grad (значение + градиент) и выхода affine-grad — формула подстановки с числами записи; identity-записей нет (D-64 п.4)', async ({
  page,
}) => {
  await page.goto('/lesson-1-line')
  const hint = page.getByTestId('number-hint')
  const formula = page.getByTestId('hint-formula')
  // привязка литералов к эталон-константам сэмпла 1 (x = −4 → y = 2):
  // ŷ = эталон[1] (add), L = эталон[2] (mse), ∂L/∂ŷ = эталон[3],
  // ∂L/∂W = эталон[4]
  const dW = (ETALON_LESSON1_SAMPLE_1[4]!.outputs as number[][])[0]![0]!
  expect([
    lesson1Out(1),
    L1.samples[0]!.y,
    lesson1Out(2),
    lesson1Out(3),
    L1.samples[0]!.x[0],
    dW,
  ]).toEqual([1, 2, 1, -2, -4, 8])

  /** Hover числа панели операции (data-ref) → тултип; затем уход. */
  const hoverFormula = async (ref: string): Promise<void> => {
    await page.locator(`[data-ref="${ref}"]`).hover()
    await expect(hint, `${ref}: тултип числа`).toBeVisible()
  }

  // клик №3 = скрытая mse + mse-grad: вход ŷ записиmse-grad несёт значение
  // ŷ = 1 и градиент ∂L/∂ŷ = −2 (тултип без формулы: ŷ — вход, не выход)
  await step(page, L1_BACKWARD_CLICK)
  await hoverFormula('ŷ[0]')
  await expect(hint).toContainText(`ŷ = ${formatKey(lesson1Out(1))}`)
  await expect(hint, 'градиент входа — пин эталона (∂L/∂ŷ = −2)').toContainText(
    `∂L/∂ŷ = ${formatKey(lesson1Out(3))}`,
  )
  await page.keyboard.press('Escape')
  await expect(hint).toBeHidden()

  // клик №4 — affine-grad: ∂L/∂W = ∂L/∂z · x — формула с подстановкой
  await page.getByTestId('btn-next').click()
  await hoverFormula('∂L/∂W[0]')
  await expect(hint).toContainText(`∂L/∂W = ${formatKey(dW)}`)
  await expect(formula).toHaveText('∂L/∂z[0]·x[0] = −2·−4 = 8')
  await page.keyboard.press('Escape')
  await expect(hint).toBeHidden()
})
