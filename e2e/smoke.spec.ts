import { expect, test } from 'playwright/test'
import { mkdirSync, rmSync } from 'node:fs'
import { formatKey } from '../src/format'
import { ETALON_LESSON1_SAMPLE_1, ETALON_NEURON_SAMPLE_1 } from '../src/run/etalon-constants'

/**
 * Полная e2e фаз 01.1–01.2 + 02 на сценарии «один нейрон» (D-31 — дефолтный
 * носитель MVP R1, план 02-05) — 16 проверок живого цикла:
 * (1) первый «Шаг»: числа движка в панели, пин эталон-константы
 *     ETALON_NEURON_SAMPLE_1 (сэмпл 1 AND [1,1]→1, z = 0.8·1 + 0.8·1 = 1.6;
 *     план 02-09), индикатор «Эпоха 1 · пример 1 · шаг 2»;
 * (2) полная эпоха 1 пошагово (4 сэмпла × 8 оп): DOM без NaN/Infinity/
 *     undefined, backward-поток с 5-го клика (op 4 = bce-grad), в конце —
 *     экран завершения эпохи (L до/после, точность);
 * (3) эквивалентность: после reset «Запустить эпоху» даёт экран эпохи с теми
 *     же числами, что и пошаговый проход (сравнение текста экрана);
 * (4) «Следующая эпоха» → «Эпоха 2 · пример 1 · шаг 1», обучение продолжается;
 * (5) честный reload: индикатор на первой операции, URL — канонический путь
 *     дефолтного урока (интерим /neuron до 04-06; корень клампится
 *     replaceState до первого рендера — D-55);
 * (6) легаси-хэш #scenario=xor клампится к дефолту: контент дефолтного
 *     урока, URL канонизирован, 404 нет (D-55/T-04-02 — XOR больше не
 *     выбирается хэшем);
 * (7–9) UX-02 клавиатура: → / Space / PgDn исполняют шаг вперёд — каждая
 *     клавиша отдельной проверкой с числом шага до/после;
 * (10) UX-02 «назад» отсутствует by design (ревью R3): ← / Backspace / PgUp
 *     не меняют позицию — каждая клавиша отдельной проверкой;
 * (11) формула-хребет: все 5 звеньев цепи x→z→ŷ→L→W выбираются кликом по
 *     символу формулы (data-selection + панель звена); повторный клик снимает;
 * (12) история звена W (D-26): FF двух эпох → символ η → 3 ряда (W[0,0],
 *     W[0,1], b[0]) × (2×4 сэмпла + стартовые) = 27 значений; выбор L —
 *     история лосса; после reset история звена и разделители сохраняются;
 * (13) граф: σ-символ подсвечивает группу звена ŷ (.diag-selected); клик по
 *     биас-узлу b[0] → drill; после bce все станции несут числа; звено L
 *     выбирается символом формулы и подсвечивает ŷ (D-32: loss-узла на графе
 *     нет — геометрия звена L переопределена на ŷ);
 * (14) граф: градиенты ∂L/∂· под звеньями после backward, hover рёбер —
 *     fwd/bwd-тултип, 8-й шаг sgd — update-станция активна, веса обновились;
 * (15) samples-panel: колонки-переменные, 4 AND-примера, текущий помечен;
 *     FF → 4 вердикта ✓/✗; reset → карточка сброшена, история жива;
 * (16) result-zone: все входы AND-сэмпла + метка y, ŷ/L после 4 операций,
 *     LR = η = 0.5; LOSS/LR ушли из футера (пункт 8 UAT).
 * (18) пилот D-40/03-03: radix-тултип NumberHint и Collapsible LinkHistory —
 *     enter/exit kit-компонентов под reduce (animation-name === none, Pitfall
 *     4), «дождь» (3 узла подряд → 0 открытых number-hint), «края» (тултип
 *     целиком в viewport у правого края), touch-тап → drill без тултипа
 *     (LOCKED R5 §2c к3), open-зеркало Collapsible (атрибут + DOM-свойство).
 * (19) коллапс рамки-нейрона (точка 2 D-47, движок D-50 = motion): per-point
 *     ассерты конечных состояний (Pitfall 5), interrupt-restart тройным
 *     dblclick, живые station-value после цикла коллапсов, ввод не блокируется.
 * (20) точки 1/3: travel-гало ленты совпадает с активной пилюлей (x/width,
 *     функция структуры), переезжает по шагам; каскад волны — индексы
 *     --flow-i 0..k-1 на активных рёбрах, анимация погашена reduce-гейтом.
 * (21) урок 1 «Прямая» по прямой ссылке /lesson-1-line (DOCS-04): h1 имени
 *     урока, первый «Шаг» — панель matvec с пином чисел из
 *     ETALON_LESSON1_SAMPLE_1 (межраннеровый мостик; identity + MSE, D-51);
 * (22) переключатель уроков (D-57): меню из шапки — 3 пункта с именами и
 *     моно-мета-формами, текущий aria-checked, галочек/disabled нет (D-58);
 *     выбор урока 3 — pushState без перезагрузки (window-маркер жив),
 *     h1/document.title/индикатор нового прогона (шаг 0, «н/д»);
 * (23) честный сброс D-59: FF-эпоха урока 1 → смена урока и возврат —
 *     прогон с нуля: график лосса пуст, история звена = стартовые константы;
 * (24) popstate: назад/вперёд браузером переключают уроки тем же кодовым
 *     путём URL→swapLesson — URL и h1 согласованы, прогон с нуля (D-55);
 * (25) клавиатурный приоритет: открытое меню глотает → (индикатор шага не
 *     двигается), после Esc — → исполняет шаг (контракт проверки 7, T-04-12);
 * (26) режимы «Примеров» (D-60/D-61/D-63): дефолт «Таблица» у всех, состав
 *     вкладок per-урок (линейные — Формула/Таблица/График; спираль — без
 *     «Формулы», мета-строка генерации из datasetMeta.note постоянна),
 *     «Формула» — текст формулы/диапазона из datasetMeta, aria-selected;
 * (27) «График» (D-62): SVG-scatter рендерит датасет точками (счёт = размеру
 *     выборки: 9 урока 2, 50 у спирали), перекрестие осей + целые тики,
 *     классы точек спирали pos/neg по y (25/25 — Okabe-Ito, продублировано
 *     data-class); скрин-кадр scatter в baseline (детерминизм растеризации);
 * (28) гало текущего примера (D-62): кольцо .sample-scatter-halo стоит на
 *     точке текущего сэмпла, переезжает по «Шаг» (пер-поинт ассерт конечного
 *     состояния), совпадает со строкой таблицы после смены режима; тултип
 *     точки — числа датасета + живое ŷ и вердикт per-loss после прохождения
 *     примера; клик по точке НЕ выбирает пример (индикатор «пример N» не
 *     меняется — forward-only);
 * (29) сброс режима при смене урока (D-59: семантика = reload — карточка снова
 *     в «Таблице») + клавиатурный приоритет tablist: стрелки переключают
 *     вкладки, глобальный шаг инертен, вне виджета — работает (контракт 04-04).
 *
 * Скриншот-self-check (baseline 19): перед записью директория очищается;
 * сохраняются скриншоты каждой операции сэмпла 1 (8) и экрана завершения
 * эпохи (1) в режимах default и .lecture — (8 + 1) × 2 = 18, плюс кадр
 * scatter спирали (04-05: детерминизм растеризации нового вида) = 19. Эталон-значения
 * XOR — импортом констант из src/run/etalon-constants.ts (plain-TS, общий
 * для vitest и playwright — без чтения JSON и без vitest-зависимости).
 *
 * R5 (план 01.1-04): ВСЕ тесты идут под emulateMedia({ reducedMotion:
 * 'reduce' }) — единый рычаг детерминизма скриншотов (финальный кадр,
 * флаков ноль) и одновременно живая проверка того, что reduced-motion-путь
 * реально работает: computed animation-name активного .diag-flow === 'none'.
 * Направление потока по фазе: data-flow корня svg (forward → backward →
 * отсутствует на update-опе). Двойной прогон бит-идентичен (DPR2 — 01.1-04).
 */

/** Параметры носителя neuron (спека: 8 оп/сэмпл, 4 AND-примера в эпохе). */
const OPS = 8
const SAMPLES = 4

// Baseline скриншотов регенерируем: pnpm e2e пересоздаёт весь набор (18)
rmSync('e2e/screenshots', { recursive: true, force: true })
mkdirSync('e2e/screenshots', { recursive: true })

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
})

/** Текст экрана эпохи пошагового прохода — носитель для проверки (3). */
let stepwiseEpochText: string | null = null

/** Пиновое число neuron-сэмпла 1 (межраннеровый мостик: константы ← playwright). */
const neuronOut = (op: number): number => (ETALON_NEURON_SAMPLE_1[op]!.outputs as number[])[0]!

/** Пиновое число сэмпла 1 урока 1 (межраннеровый мостик; D-51). */
const lesson1Out = (op: number): number => (ETALON_LESSON1_SAMPLE_1[op]!.outputs as number[])[0]!

/** Экранирование литерала для RegExp-пина панели. */
const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

test('1) первый «Шаг» исполняет matvec движка: z = 1.6', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 1')
  await expect(page.getByTestId('architecture-diagram'), 'до первого шага потока нет').not.toHaveAttribute('data-flow')
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 2')
  const panel = await page.getByTestId('step-panel').textContent()
  // пин эталон-константы (02-09): z сэмпла 1 = 0.8·1 + 0.8·1 = 1.6
  expect(panel, 'matvec первого шага: пин ETALON_NEURON_SAMPLE_1').toMatch(
    new RegExp(`z\\s*=\\s*${esc(formatKey(neuronOut(0)))}`),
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
  await expect(hint).toContainText('1.6')
  await expect(hint, 'формула с подстановкой из экспандеров (символы нейрона)').toContainText('W[0,0]')
  const describedBy = await firstNumber.getAttribute('aria-describedby')
  expect(describedBy, 'a11y: якорь связан с тултипом aria-describedby').toBeTruthy()
  await page.keyboard.press('Escape')
  await expect(hint).toBeHidden()
  await firstNumber.click()
  await expect(page.getByTestId('drill-panel')).toBeVisible()
})

test('2) полная эпоха 1 пошагово (4 × 8 оп): без NaN, в конце — экран завершения эпохи', async ({ page }) => {
  await page.goto('/')
  for (let i = 1; i <= SAMPLES * OPS; i++) {
    await page.getByTestId('btn-next').click()
    if (i === 5) {
      // 5-й клик исполнил op 4 (bce-grad) — старт backward: поток разворачивается
      await expect(page.getByTestId('architecture-diagram')).toHaveAttribute('data-flow', 'backward')
    }
    if (i === 8) {
      // op 7 (sgd) — update-фаза: потока нет
      await expect(page.getByTestId('architecture-diagram')).not.toHaveAttribute('data-flow')
    }
    if (i <= OPS) {
      // baseline: операции сэмпла 1, default-режим (8 из 18)
      await page.screenshot({ path: `e2e/screenshots/op-${String(i).padStart(2, '0')}.png` })
    }
  }
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 4 · шаг 8')
  const body = await page.locator('body').textContent()
  expect(body, 'DOM-скан: нигде нет не-числовых артефактов вычислений').not.toMatch(/NaN|Infinity|undefined/)

  const summary = page.getByTestId('epoch-summary')
  await expect(summary).toBeVisible()
  await expect(summary).toContainText('Эпоха 1 завершена')
  await expect(summary).toContainText('Точность')
  await expect(summary.getByTestId('epoch-loss-before'), 'L до — число движка').toHaveText(/L в начале эпохи = [-−\d.]+/)
  await expect(summary.getByTestId('epoch-loss-after'), 'L после — число движка').toHaveText(/L в конце эпохи = [-−\d.]+/)
  await expect(summary.getByTestId('epoch-accuracy'), 'точность: N из 4 примеров верно').toContainText('из 4 верно')
  // 9-й из default-набора
  await page.screenshot({ path: 'e2e/screenshots/epoch-end.png' })
  stepwiseEpochText = await summary.textContent()
})

test('3) эквивалентность: «Запустить эпоху» даёт те же числа, что пошаговый проход', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('btn-epoch').click()
  await expect(page.getByTestId('epoch-summary')).toBeVisible()
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 4 · шаг 8')
  const ffText = await page.getByTestId('epoch-summary').textContent()
  expect(ffText, 'экран эпохи FF === экран эпохи пошагового прохода (инвариант R3)').toBe(stepwiseEpochText)
})

test('4) «Следующая эпоха» открывает эпоху 2 — обучение продолжается', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('btn-epoch').click()
  await page.getByTestId('btn-epoch-next').click()
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 2 · пример 1 · шаг 1')
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 2 · пример 1 · шаг 2')
})

test('5) честный reload: индикатор на первой операции, URL — канонический путь дефолта', async ({ page }) => {
  await page.goto('/')
  for (let i = 0; i < 5; i++) await page.getByTestId('btn-next').click()
  await page.getByTestId('toggle-lecture').click()
  await page.reload()
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 1')
  expect(page.url(), 'путь несёт только урок (интерим-дефолт /neuron до 04-06); позиция и режим из URL ушли (R3/D-55)').toMatch(/\/neuron$/)
  await expect(page.getByTestId('toggle-lecture'), 'лекционный режим — toggle без URL, после reload — default').toHaveAttribute(
    'aria-pressed',
    'false',
  )
})

test('6) легаси-хэш #scenario=xor клампится: контент дефолтного урока, URL канонизирован, 404 нет', async ({ page }) => {
  await page.goto('/#scenario=xor')
  await expect(page.locator('h1'), 'легаси-хэш не выбирает носитель — кламп к дефолту (D-55, T-04-02)').toHaveText(
    'Один нейрон: backprop по шагам',
  )
  expect(page.url(), 'URL заменён на канонический путь дефолта — без 404').toMatch(/\/neuron$/)
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 1')
  await page.getByTestId('btn-next').click()
  const panel = await page.getByTestId('step-panel').textContent()
  expect(panel, 'первый шаг дефолтного урока — пин ETALON_NEURON_SAMPLE_1').toContain(formatKey(neuronOut(0)))
})

test('7) UX-02: ArrowRight исполняет шаг вперёд (шаг 1 → 2)', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 1')
  await page.keyboard.press('ArrowRight')
  await expect(page.getByTestId('step-indicator'), 'клавиша → исполняет операцию движка').toHaveText(
    'Эпоха 1 · пример 1 · шаг 2',
  )
})

test('8) UX-02: Space исполняет шаг вперёд (шаг 1 → 2)', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 1')
  await page.keyboard.press('Space')
  await expect(page.getByTestId('step-indicator'), 'Space (фокус на body) исполняет операцию движка').toHaveText(
    'Эпоха 1 · пример 1 · шаг 2',
  )
})

test('9) UX-02: PageDown исполняет шаг вперёд (шаг 1 → 2)', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 1')
  await page.keyboard.press('PageDown')
  await expect(page.getByTestId('step-indicator'), 'PgDn исполняет операцию движка').toHaveText('Эпоха 1 · пример 1 · шаг 2')
})

test('10) UX-02 «назад» отсутствует: ← / Backspace / PgUp инертны', async ({ page }) => {
  await page.goto('/')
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

test('11) 5 звеньев цепи x→z→ŷ→L→W: выбор по символам формулы, повторный клик снимает', async ({ page }) => {
  await page.goto('/')
  const svg = page.getByTestId('architecture-diagram')
  await expect(svg, 'до выбора атрибута data-selection нет').not.toHaveAttribute('data-selection')

  // каждый символ формулы выбирает своё звено (D-26: звено = сегмент цепи)
  const cases: readonly (readonly [string, string])[] = [
    ['x', 'x'],
    ['W', 'z'],
    ['sigma', 'yhat'],
    ['L', 'L'],
    ['eta', 'W'],
  ]
  for (const [sym, segment] of cases) {
    await page.getByTestId(`formula-sym-${sym}`).click()
    await expect(svg, `символ ${sym} выбирает звено ${segment}`).toHaveAttribute('data-selection', segment)
    await expect(page.getByTestId('link-panel')).toBeVisible()
    if (sym === 'W') {
      await expect(page.getByTestId('link-formula'), 'формула звена z — склейка matvec+add спека').toContainText('z = W·x + b')
    }
  }

  // повторный клик по выбранному символу снимает выбор (D-26)
  const eta = page.getByTestId('formula-sym-eta')
  await expect(eta, 'выбранный символ — aria-pressed').toHaveAttribute('aria-pressed', 'true')
  await eta.click()
  await expect(page.getByTestId('link-panel'), 'панель звена скрыта').toBeHidden()
  await expect(eta, 'aria-pressed снят').toHaveAttribute('aria-pressed', 'false')
  await expect(svg, 'выбор снят — атрибут удалён').not.toHaveAttribute('data-selection')
})

test('12) история звена W (3 веса × сэмплы): FF двух эпох; reset сохраняет историю', async ({ page }) => {
  await page.goto('/')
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

  // звено W через символ η (пункт 4 ТЗ): история обновления = все 3 веса
  await page.getByTestId('formula-sym-eta').click()
  await expect(page.getByTestId('link-panel')).toBeVisible()
  const history = page.getByTestId('link-history')
  await expect(history).toBeAttached()
  await expect(history).not.toHaveAttribute('open', '')
  await expect(history.locator('summary'), 'заголовок истории содержит символ').toContainText('η')
  await expect(history.locator('summary'), '3 ряда — три веса нейрона (W₁, W₂, b)').toContainText('3 рядов')
  // раскрыть
  await history.locator('summary').click()
  expect(
    await history.locator('[data-testid="link-value"]').count(),
    '3 ряда × (2×4 сэмпла + стартовые) = 27 значений',
  ).toBe(27)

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
    'история звена пережила сброс (+ стартовая точка нового прогона: 3 × 10)',
  ).toBe(30)
  // повторный клик снимает выбор
  await page.getByTestId('formula-sym-eta').click()

  // «Примеры и результат» (пункт 3 ТЗ): вся AND-выборка
  await expect(page.getByTestId('sample-row'), '4 строки выборки AND').toHaveCount(4)

  // baseline: операции сэмпла 1 и экран эпохи в .lecture (9 из 18)
  await page.getByTestId('toggle-lecture').click()
  for (let i = 1; i <= OPS; i++) {
    await page.getByTestId('btn-next').click()
    await page.screenshot({ path: `e2e/screenshots/op-${String(i).padStart(2, '0')}.lecture.png` })
  }
  await page.getByTestId('btn-epoch').click()
  await expect(page.getByTestId('epoch-summary')).toBeVisible()
  await page.screenshot({ path: 'e2e/screenshots/epoch-end.lecture.png' })
})

test('13) граф: σ выбирает группу звена ŷ; клик по биасу b[0] → drill; станции с числами', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('formula-sym-sigma').click()
  await expect(page.getByTestId('architecture-diagram'), 'σ выбирает звено ŷ').toHaveAttribute('data-selection', 'yhat')
  expect(
    await page.locator('.diag-selected').count(),
    'группа звена ŷ: σ-операция + значение ŷ + ребро — ≥ 3',
  ).toBeGreaterThanOrEqual(3)
  await expect(page.locator('g.g-op.diag-selected'), 'операция σ несёт .diag-selected').toHaveCount(1)

  // клик по узлу параметра b[0] на графе — полный drill числа (tier 2);
  // drill-слот живёт в панели операции: до первого шага записи нет (by design),
  // поэтому один «Шаг» — и разбор числа доступен
  await page.getByTestId('btn-next').click()
  await page.getByRole('button', { name: /^Биас b\[0\]/ }).click()
  await expect(page.getByTestId('drill-panel')).toBeVisible()

  // 4 клика = операции 0–3 (matvec…bce): все значения/параметры/операции
  // несут числа, ни одного «н/д»; звено L — символом формулы (loss-узла на
  // графе нет — D-32): выбор подсвечивает ŷ (переопределённая геометрия)
  for (let i = 0; i < 3; i++) await page.getByTestId('btn-next').click()
  const stations = page.getByTestId('station-value')
  await expect(stations, 'звенья графа со значениями (x×2, W×2, b, z, ŷ + оп ×3)').toHaveCount(10)
  await expect(stations.filter({ hasText: 'н/д' }), 'после bce все звенья несут числа').toHaveCount(0)
  await expect(page.getByTestId('update-station'), 'update-узла на графе нет (2.1-01, расширение D-32)').toHaveCount(0)
  await page.getByTestId('formula-sym-L').click()
  await expect(page.getByTestId('architecture-diagram'), 'символ L выбирает звено L').toHaveAttribute('data-selection', 'L')
  await expect(page.locator('g[data-node="ŷ"]'), 'звено L подсвечивает ŷ (D-32: лосс вне графа)').toHaveClass(/diag-selected/)
  await expect(page.getByTestId('link-panel'), 'панель звена L жива (лосс — в числах панели)').toBeVisible()
  await page.getByTestId('formula-sym-L').click()
})

test('14) граф: градиенты под звеньями, hover рёбер fwd/bwd, sgd-шаг обновляет веса (update-узла нет)', async ({ page }) => {
  await page.goto('/')

  // 7 кликов = операции 0–6 (backward завершён, до sgd): под звеньями
  // появляются градиенты ∂L/∂· (параметры, промежуточные значения)
  for (let i = 0; i < 7; i++) await page.getByTestId('btn-next').click()
  const grads = page.getByTestId('node-grad')
  expect(
    await grads.count(),
    'градиенты под звеньями после backward (x×2, W×2, b, z-цепь, ŷ + оп ×3)',
  ).toBe(10)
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
  // портал document.body (вне SVG), значение + градиент живого среза
  await page.locator('g[data-node="W[0]"] .diag-hit').hover()
  const nodeHintEl = page.getByTestId('number-hint')
  await expect(nodeHintEl, 'тултип числа узла видим').toBeVisible()
  await expect(nodeHintEl).toContainText('∂L/∂')
  expect(
    await nodeHintEl.evaluate((el) => el.closest('svg')),
    'тултип числа живёт в портале (вне SVG графа) — поверх него',
  ).toBeNull()

  // 8-й шаг — sgd: update-узла на графе нет (2.1-01), параметры подсвечены
  // амбером и обновились живым прогоном (W[0])
  const w0Value = page.locator('g[data-node="W[0]"] [data-testid="station-value"]')
  const before = ((await w0Value.textContent()) ?? '').trim()
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('update-station'), 'update-узла на графе нет (2.1-01)').toHaveCount(0)
  await expect(page.locator('g[data-node="W[0]"]'), 'параметр W[0] подсвечен амбером на sgd-шаге').toHaveClass(/active/)
  const after = ((await w0Value.textContent()) ?? '').trim()
  expect(after, 'вес W[0] обновился на шаге sgd').not.toBe(before)
})

test('15) samples-panel: колонки-переменные; текущий помечен; FF → 4 вердикта; reset сохраняет историю', async ({ page }) => {
  await page.goto('/')
  const panel = page.getByTestId('samples-panel')
  await expect(panel).toBeVisible()
  // таблица-датасет: колонки = названия переменных (01.2-07, пункт 8 цикла 2)
  await expect(panel.locator('thead th'), 'колонки = переменные x1 | x2 | y | ŷ | ✓').toHaveText(['x1', 'x2', 'y', 'ŷ', '✓'])
  await expect(panel.getByTestId('sample-row'), '4 примера AND-выборки').toHaveCount(4)
  await expect(panel.locator('.sample-row-current'), 'текущий пример помечен (до прохода — первый)').toHaveCount(1)
  await expect(panel.locator('[data-index="0"]')).toHaveClass(/sample-row-current/)
  await expect(panel.locator('.sample-verdict-ok, .sample-verdict-miss'), 'вердиктов до прохода нет').toHaveCount(0)

  // эпоха 1 — FF
  await page.getByTestId('btn-epoch').click()
  await expect(page.getByTestId('epoch-summary')).toContainText('Эпоха 1 завершена')
  await expect(
    panel.locator('.sample-verdict-ok, .sample-verdict-miss'),
    'после FF все 4 примера с вердиктами ✓/✗',
  ).toHaveCount(4)

  // reset = перезапуск прогона: samples-panel сброшен к текущему=1, но
  // история сессии (link-history, разделители прогонов) жива до reload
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
    'история звена пережила reset (4 сэмпла + стартовые)',
  ).toBeGreaterThanOrEqual(5)
  // снимаем выбор
  await page.getByTestId('formula-sym-eta').click()
})

test('16) result-zone: входы AND-сэмпла + ŷ/L/LR; футер без LOSS/LR', async ({ page }) => {
  await page.goto('/')
  const zone = page.getByTestId('result-zone')
  await expect(zone).toBeVisible()

  // все входы текущего примера (сэмпл 1 AND: x₁ = 1, x₂ = 1) + метка y = 1 —
  // сабскрипты рендерятся x<sub>1</sub>, textContent несёт «x1 = 1»
  await expect(zone).toContainText(/x1\s*=\s*1/)
  await expect(zone).toContainText(/x2\s*=\s*1/)
  await expect(zone).toContainText(/y\s*=\s*1/)
  // ŷ/L до вычисления — «н/д» (DESIGN §6); LR = η сценария уже на месте;
  // LOSS-дубля нет — единственный лосс-показатель это L (01.2-07, пункт 9)
  await expect(zone).toContainText('н/д')
  await expect(zone).toContainText('LR')
  await expect(zone).toContainText('0.5')
  await expect(zone).not.toContainText('LOSS')

  // 4 клика = операции 0–3 (matvec…bce): ŷ и L вычислены — пины эталон-констант
  // (ŷ = σ(0.8), L = −ln(ŷ) — формат .4g как в UI)
  for (let i = 0; i < 4; i++) await page.getByTestId('btn-next').click()
  await expect(zone, 'ŷ = σ(0.8) — пин ETALON_NEURON_SAMPLE_1').toContainText(formatKey(neuronOut(2)))
  await expect(zone, 'L = −ln(ŷ) — пин ETALON_NEURON_SAMPLE_1').toContainText(formatKey(neuronOut(3)))

  // футер (пункт 8 UAT): LOSS/LR-метрик нет; слева — индикатор позиции
  const footer = page.locator('footer')
  await expect(footer).not.toContainText('LOSS')
  await expect(footer).not.toContainText('LR')
  await expect(page.locator('footer > *').first()).toHaveAttribute('data-testid', 'step-indicator')
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 5')
})

test('17) рамка-нейрон: внутри — веса и «·»/«+», снаружи — z/σ/ŷ; двойной клик сворачивает в блок, заголовок раскрывает; значение живое', async ({ page }) => {
  await page.goto('/')
  const frame = page.locator('g[data-frame="n1"]')
  await expect(frame, 'рамка «Нейрон 1» на графе (2.1-03)').toBeAttached()
  await expect(frame).not.toHaveAttribute('data-collapsed')
  await expect(page.locator('g[data-node="op:matvec"]'), 'члены рамки раскрыты').toBeVisible()
  await expect(page.locator('g[data-node="W[0]"]'), 'веса — члены рамки (ревью UAT)').toBeVisible()
  await expect(page.getByTestId('frame-block'), 'коллапс-блока нет').toHaveCount(0)
  const title = frame.locator('.g-frame-title-hit')
  await expect(title).toHaveAttribute('aria-expanded', 'false')

  // двойной клик по рамке — коллапс: члены (w, b, «·», «+») скрыты, квадратный
  // блок-нейрон с живым z (выход взвешенной суммы); последующие вычисления
  // (z, σ, ŷ) остаются на графе — клик по свободной полосе отступа рамки
  // (узлы-члены поверх фона рамки)
  await frame.locator('.g-frame-box').dblclick({ position: { x: 6, y: 6 } })
  await expect(frame).toHaveAttribute('data-collapsed', 'true')
  await expect(title).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('g[data-node="op:matvec"]'), 'члены скрыты при коллапсе').toHaveCount(0)
  await expect(page.locator('g[data-node="W[0]"]'), 'веса скрыты при коллапсе').toHaveCount(0)
  await expect(page.locator('g[data-node="z"]'), 'z — последующее вычисление — остаётся на графе').toBeVisible()
  const block = page.getByTestId('frame-block')
  await expect(block, 'коллапс-блок-нейрон').toBeVisible()
  await expect(block.locator('[data-testid="station-value"]'), 'до forward — н/д').toHaveText('н/д')

  // 2 шага = matvec, add: блок несёт живое z нейрона (выход взвешенной суммы)
  for (let i = 0; i < 2; i++) await page.getByTestId('btn-next').click()
  await expect(block.locator('[data-testid="station-value"]'), 'блок несёт живое z').not.toHaveText('н/д')

  // клик по блоку — drill выходного значения (tier 2)
  await block.locator('.diag-hit').click()
  await expect(page.getByTestId('drill-panel')).toBeVisible()

  // раскрытие — заголовок рамки (button-семантика: один клик)
  await title.click()
  await expect(frame).not.toHaveAttribute('data-collapsed')
  await expect(page.locator('g[data-node="op:matvec"]'), 'члены снова видны').toBeVisible()
  await expect(page.getByTestId('frame-block'), 'коллапс-блок ушёл').toHaveCount(0)
})

test('18) пилот D-40: radix Tooltip/Collapsible — гейты enter/exit, дождь, края, touch, open-зеркало', async ({
  page,
  browser,
}) => {
  await page.goto('/')
  await page.getByTestId('btn-next').click()

  // (а) Pitfall 4: enter/exit kit-тултипа под reduce — animation-name === none
  // (паттерн теста 1 :94-98, расширен на kit-компонент)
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

  // (в) «края»: после bce станции несут числа (тест 13) — доводим прогон до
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
  await touchPage.goto('/')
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
  await page.goto('/')
  const frame = page.locator('g[data-frame="n1"]')
  const title = frame.locator('.g-frame-title-hit')
  await expect(frame).not.toHaveAttribute('data-collapsed')

  // пер-point ассерт конечного состояния (Pitfall 5, D-50): коллапс доводит
  // до детерминированного кадра — члены скрыты (exit доигран и unmount),
  // блок несёт живое значение; reducedMotion эмуляция — transform мгновенный,
  // проверяется логика пути (плавность — скрин-ревью 03-05)
  await frame.locator('.g-frame-box').dblclick({ position: { x: 6, y: 6 } })
  await expect(frame).toHaveAttribute('data-collapsed', 'true')
  await expect(page.locator('g[data-node="op:matvec"]'), 'exit доигран — члены unmount').toHaveCount(0)
  await expect(page.getByTestId('frame-block'), 'блок-нейрон приезжает').toBeVisible()

  // interrupt-restart: повторный dblclick немедленно (в середине перехода)
  // перебивает анимацию и доводит до противоположного конечного состояния —
  // без очередей и блокировки ввода
  await frame.locator('.g-frame-box').dblclick({ position: { x: 6, y: 6 } })
  await frame.locator('.g-frame-box').dblclick({ position: { x: 6, y: 6 } })
  await expect(frame).toHaveAttribute('data-collapsed', 'true')
  await expect(page.locator('g[data-node="op:matvec"]'), 'после тройного переключения — члены снова скрыты').toHaveCount(0)

  // финальное раскрытие: члены видимы, числа живые (station-value в DOM),
  // блок ушёл; шаги продолжают исполняться (ввод не блокировался)
  await title.click()
  await expect(frame).not.toHaveAttribute('data-collapsed')
  await expect(page.locator('g[data-node="op:matvec"]'), 'члены снова видны').toBeVisible()
  await expect(page.getByTestId('frame-block')).toHaveCount(0)
  for (let i = 0; i < 2; i++) await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 3')
  const station = page.locator('g[data-node="op:matvec"] [data-testid="station-value"]')
  await expect(station, 'живое значение члена после цикла коллапсов').not.toHaveText('н/д')
})

test('20) точки 1/3: travel-гало ленты совпадает с активной пилюлей; каскад волны --flow-i', async ({ page }) => {
  await page.goto('/')

  // точка 1: гало-оверлей существует и стоит на активной пилюле (позиция =
  // f(структуры); под reduce transition отключён — координаты точные)
  const band = page.getByTestId('step-band')
  const halo = band.locator('.step-halo')
  await expect(halo).toBeAttached()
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
  // пин эталон-константы (02-09, межраннеровый мостик): z = W·x = 1·(−4) = −4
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
  ).toBe(22)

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
  ).toBe(2)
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
  await expect(panel.getByTestId('sample-row'), 'таблица несёт датасет урока 1').toHaveCount(10)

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
  await expect(page.getByTestId('scatter-point'), 'счёт точек = датасет спирали (50)').toHaveCount(50)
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

  // гало стоит на точке текущего примера (пер-поинт ассерт конечного
  // состояния; под reduce transition погашен — координаты точные)
  const halo = page.getByTestId('sample-scatter-halo')
  await expect(halo).toBeAttached()
  const assertHaloOnPoint = async (n: number, label: string): Promise<void> => {
    const dot = page.getByTestId('scatter-point').nth(n)
    await expect(dot).toBeVisible()
    const h = await halo.evaluate((el) => el.getBoundingClientRect())
    const d = await dot.evaluate((el) => el.getBoundingClientRect())
    expect(Math.abs(h.x + h.width / 2 - (d.x + d.width / 2)), `${label}: центр гало = центр точки`).toBeLessThanOrEqual(1)
    expect(Math.abs(h.y + h.height / 2 - (d.y + d.height / 2)), `${label}: центр гало = центр точки (Y)`).toBeLessThanOrEqual(1)
  }
  await assertHaloOnPoint(0, 'пример 1')

  // живое ŷ/вердикт: пример 1 пройден (8 оп) — ŷ = 1 против y = 2, MSE-вердикт
  // |ŷ−y| = 1 > 0.5 → ✗ (порог апрува 04-01 «ж», пер-loss предикат 04-05)
  for (let i = 0; i < 8; i++) await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 2 · шаг 1')
  await assertHaloOnPoint(1, 'гало переехало на пример 2')

  // тултип точки: метка «пример N», координаты моно, цель y, живое ŷ + вердикт
  await page.locator('circle.scatter-dot-hit').nth(0).hover()
  const hint = page.getByTestId('number-hint')
  await expect(hint).toBeVisible()
  await expect(hint).toContainText('пример 1')
  await expect(hint).toContainText(/x\s*=\s*[-−]4/)
  await expect(hint).toContainText(/y\s*=\s*2/)
  await expect(hint, 'живое ŷ пройденного примера').toContainText(/ŷ\s*=\s*1/)
  await expect(hint, 'вердикт MSE per-loss: |1 − 2| > 0.5 → ✗').toContainText('✗')
  expect(await hint.evaluate((el) => el.closest('svg')), 'тултип в портале (не внутри SVG)').toBeNull()

  // таблица и scatter подсвечивают ОДИН пример: гало строки = пример 2
  await page.getByTestId('samples-modes').getByRole('tab', { name: 'Таблица' }).click()
  await expect(page.getByTestId('samples-table-view')).toBeVisible()
  await expect(page.locator('[data-index="1"]'), 'текущая строка таблицы — пример 2').toHaveClass(/sample-row-current/)
  await page.getByTestId('samples-modes').getByRole('tab', { name: 'График' }).click()
  await assertHaloOnPoint(1, 'после возврата в «График» гало на том же примере')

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
