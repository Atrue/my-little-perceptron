import { expect, test, type Frame, type Locator, type Page } from 'playwright/test'
import { mkdirSync, rmSync } from 'node:fs'
import { formatKey } from '../src/format'
import { PAD_X, PITCH_X } from '../src/ui/graph/geometry'
import { GRID_N } from '../src/ui/dataset/boundaryPlane'
import { ETALON_LESSON1_SAMPLE_1 } from '../src/run/etalon-constants'
import { LESSON1_SCENARIO, LESSON2_SCENARIO, LESSON_CATALOG, SPIRAL_SCENARIO, type ScenarioModel } from '../src/run/scenario'

/**
 * Полная e2e на трёх уроках библиотеки (DOCS-03) — набор регенерирован под
 * каркас D-64 (фаза 4.1, планы 01–06; полный редизайн и сквозная нумерация —
 * план 4.1-07). Объёмы носителей читаются из спеков (сэмплы/опы/узлы), пины
 * чисел — из эталон-констант (межраннеровый мостик vitest ↔ playwright).
 *
 * УРОК 1 «Прямая: y = 2x + 10» (goto('/lesson-1-line'); 10 сэмплов × 9 кликов
 * цепочки презентации — каноническая цепочка владельца 2026-12-18, план
 * 4.1-19: «∂» (№4) — ПОСЛЕДНИЙ FORWARD-шаг (лосс исполняется молча в клике),
 * backward начинается с прихода ∂ŷ на ŷ (№5); hop-шаги №3/№5/№8 движок не
 * вызывают; веер №7 горит «·»+b₁ без значений W/x; walk 7 оп — без
 * активации + MSE, D-64 п.4; backward-опа слоя расщеплена на
 * add-grad/matvec-grad — UAT 2026-12-03 №8) — базовые проверки
 * живого цикла:
 * (1) первый «Шаг»: интерактивная формула z = W·x (п.8) символами op-sym,
 *     число движка в тултипе символа — пин ETALON_LESSON1_SAMPLE_1
 *     (сэмпл 1: x = −4 → z = 1·(−4) = −4), индикатор «шаг 2», drill;
 *     Kbd-чип «Шага» ВНУТРИ кнопки СПРАВА от текста (вердикт владельца
 *     2026-12-18, блок 6.3 — суперседит «под кнопкой» плана 16), Esc на
 *     «← к шагу» — внутри drill-кнопки;
 * (2) полная эпоха 1 пошагово (10 × 9 кликов цепочки): DOM без
 *     NaN/Infinity/undefined, клик №4 = «∂» — последний forward-шаг (лосс
 *     исполнен молча — число в графике «Лосс»; backward — с клика №5),
 *     в конце граница эпохи бесшовна — панель остаётся на update, экрана нет;
 * (3) эквивалентность числом: тихий прыжок «Следующая эпоха» — сразу
 *     walkthrough эпохи 2 (экран эпохи удалён — ревью 2026-12-15); dot эпохи 1
 *     на лосс-чарте, LOSS-метрика = lossAfter пошагово завершённой эпохи
 *     (тест 2);
 * (4) «Следующая эпоха» из walkthrough — тихий прыжок сразу в walkthrough
 *     эпохи 2 (любая граница бесшовна — экрана эпохи нет);
 * (5) «Следующий пример» — тихий прыжок к первой опе следующего примера
 *     (лосс-чарт непрерывен), не блокируется — на последнем сэмпле ведёт
 *     в эпоху 2 (№9);
 * (6) честный reload: корень '/' канонизирован в /lesson-1-line ДО первого
 *     рендера (DOCS-04 — дефолт библиотеки), те же числа первого шага
 *     (DOCS-05); lecture-toggle без URL — после reload default;
 * (7) легаси-хэш #scenario=xor клампится к дефолту: контент урока 1, URL
 *     канонизирован, 404 нет (D-55/T-04-02);
 * (8–10) UX-02 клавиатура: → / Space / PgDn исполняют шаг вперёд; Space на
 *     сфокусированной кнопке футера — ровно один нативный click (без дубля:
 *     после add индикатор = 3 — лосс-шаг следующий, UAT №7);
 * (11) UX-02 «назад» отсутствует by design (ревью R3): ← / Backspace / PgUp
 *     не меняют позицию;
 * (12) граф: «н/д»-слоты на позиции значения (слот не прыгает — п.9); рамки
 *     «Лосс» нет — станций «−»/«²» на графе нет (ревью 2026-12-15); после
 *     кликов 2–4 станция «∂» несёт ∂L/∂ŷ — ключ записи (пин эталона), клик
 *     «∂» → drill; клик №5 — приход ∂ŷ на ŷ, №6 — «+»-hop, №7 — веер
 *     («·»+b₁; ∂b₁ под b₁, W/x ещё «н/д» — канон 2026-12-18), №8 — приход
 *     (∂w₁,₁/∂x): все узлы графа несут числа; клик №9 — sgd, граница сэмпла
 *     бесшовна;
 * (13) граф: значения НАД узлами (bbox-гейт), однохопные рёбра backward-шагов
 *     (mse-grad, hop- и arrival-соединения — data-edge-списки), автоскролл к
 *     якорю при зуме 150% (геометрия ×
 *     zoom, п.12), y-узел с числом метки, тултипов на графе нет (блок 2.3
 *     re-ревью 2026-12-15, план 14): ни слоя рёберных подписей, ни
 *     number-hint порталов — hover ребра/узла ничего не открывает; 9-й клик
 *     sgd — веса обновились, рёбер нет (update без анимации — п.3);
 * (15) «Результ» удалён (п.10): LOSS-метрика шапки «Лосса» — «LOSS н/д» до
 *     шагов, число = lossAfter сводки после тихого прыжка; футер —
 *     индикатор + контролы, LR-метрик нет.
 *
 * УРОК 2 «Плоскость: z = 10·x₁ + x₂» (goto('/lesson-2-plane'); 9 сэмплов ×
 * 9 кликов цепочки — walk 7 оп, зеркало урока 1) — таблица «Примеров» и
 * учебные числа:
 * (14) samples-panel: колонки-переменные x₁|x₂|z|ŷ (вердикт удалён —
 *     ревью 2026-12-15), текущий помечен; тихие прыжки по примерам +
 *     пошагово последний; reset → карточка сброшена, история сессии жива
 *     (loss-dot и разделитель прогонов переживают сброс);
 * (28) MSE-числа первого сэмпла (ŷ = −3, L = 64): ŷ — тултип символа
 *     результата, L — LOSS-метрика шапки «Лосса» (лосс — молча в клике «∂»,
 *     hop лосс не исполняет);
 * (29) учебный момент нулевого входа: на (0, 0) веса не двигаются
 *     (∂L/∂W = 0 — тултипы символов формулы; панель — цель-именованные
 *     ∂b1/∂w1,1, веер построчно — блок 5.2 re-ревью 2026-12-15).
 *
 * УРОК 3 «Спираль: два класса» (goto('/lesson-3-spiral'); 50 сэмплов × 33 шага
 * цепочки (21 оп; приход-шаги вертикалей — gap-цикл 4, ревью владельца
 * 2026-12-18: волна доходит до каждой вертикали значений отдельным шагом —
 * forward s3/s5/s8/s10/s13/s15, backward ∂z s19/s24/s29, «∂» — s16 последний
 * forward-шаг; числа вертикалей — на шаге прихода), 2-(3-3)-1
 * tanh/tanh/sigmoid + BCE) — рамки-нейроны и тихие прыжки:
 * (16) семь рамок нейронов (D-36; рамка «Лосс» удалена — ревью 2026-12-15):
 *     члены нейронов — веса и «·»/«+»; двойной клик — коллапс в блок с живым
 *     числом (z), подсветка активного шага — представитель группы (план 14),
 *     заголовок раскрывает;
 * (17) пилот D-40: radix Tooltip — enter/exit kit-тултипа под reduce
 *     (animation-name === none, Pitfall 4); ховеры СИМВОЛОВ ПАНЕЛИ — живой
 *     контракт (D-64 п.8); тултипов на графе нет (2.3, план 14) — «дождь» и
 *     «края» по узлам канвы — absence-гейты портала number-hint; touch-тап →
 *     drill без тултипа;
 * (18) коллапс прерываем (точка 2 D-47, движок D-50 = motion): per-point
 *     ассерты конечных состояний (Pitfall 5), interrupt-restart тройным
 *     dblclick, живые значения после цикла коллапсов, ввод не блокируется;
 * (30) «Следующая эпоха» с середины сэмпла исполняет 1050 оп тихо без NaN —
 *     сразу walkthrough эпохи 2, dot эпохи 1 на лосс-чарте (числа сценарного
 *     гейта 04-02 покрыты юнитами), плоскость перерисована (version растёт);
 * (31) видимый прогресс: серия тихих прыжков (клик = эпоха) до 100 — лосс
 *     конца эпохи ниже эпохи 1 (гейт 04-02 покрыт сценарными юнитами — порог
 *     не ослаблен), dot — по каждой эпохе, границы бесшовны; подложка
 *     плоскости обученной сети двухцветная;
 * (32) scatter-гало текущего примера (карточка «График» видна всегда);
 *     тихие прыжки по сэмплам — гало и таблица на последнем примере;
 * (33) прямая ссылка + reload = тот же детерминированный старт (DOCS-04/05).
 *
 * НЕЗАВИСИМЫЕ ОТ НОСИТЕЛЯ:
 * (19) точки 1/3: travel-гало ленты совпадает с активной пилюлей (x/width,
 *     функция структуры), переезжает по шагам; лента — все 9 пилюль цепочки
 *     (модель-цепочка, ревью 2026-12-15); каскад волны — индексы --flow-i
 *     0..k-1 на активных рёбрах, анимация погашена reduce-гейтом; якорное
 *     кольцо шага центрировано на якоре группы; лента урока 3 (33 пилюли,
 *     цепочка 4.1-24) без скролла (ответ владельца п.2 2026-12-18):
 *     вертикального скролла нет никогда (overflow-y hidden), горизонтальный
 *     скроллбар невидим (scrollbar-width none — дискреция «что проще»),
 *     пилюли целиком видны (вместимость scrollHeight ≤ clientHeight+1),
 *     автоскролл жив;
 * (20) урок 1 по прямой ссылке /lesson-1-line (DOCS-04);
 * (21) переключатель уроков (D-57): 3 пункта, текущий aria-checked, выбор
 *     урока 3 — pushState без перезагрузки (window-маркер жив), LOSS нового
 *     урока — «н/д»;
 * (22) честный сброс D-59: смена урока и возврат — прогон с нуля (история
 *     сессии старого урока умирает);
 * (23) popstate: назад/вперёд браузером переключают уроки (D-55) тем же
 *     кодовым путём;
 * (24) клавиатурный приоритет: открытое меню глотает → (T-04-12);
 * (25) «Примеры» — только таблица (режимы D-60..D-63 разобраны): таблица
 *     сразу, строки описания датасета нет (UAT 2026-12-03 №4 — поле
 *     описания datasetMeta (note) удалено с последним потребителем);
 * (26) «График»: scatter-карточка видна всегда — 9 точек урока 2, 50 у
 *     спирали, классы pos/neg 25/25; разделяющая плоскость модели под
 *     точками (линия / boundary-grid 24×24, data-boundary-version);
 *     канва от контейнера и умещается в карточку без переполнения
 *     (UAT 2026-12-03 №1); кадры scatter в baseline;
 * (27) гало scatter и текущая строка таблицы — ОДИН пример: переезд по
 *     «Шаг»; тултип точки (живое ŷ, вердикта ✗ нет — ревью 2026-12-15); клик
 *     по точке НЕ выбирает пример (forward-only, D-62);
 * (34) публичные закладки после удаления носителей хэш-эпохи (D-54): бывшие
 *     пути /neuron, /xor, невалидное и легаси-хэши — кламп к уроку 1 без 404
 *     (T-04-17);
 * (35–37) смена урока меню / назад браузером / дестрой по ключу урока
 *     (04-08, WINDOWS #6–8): таблицы урока во всех слоях следуют за уроком,
 *     шаги за пределами цепочки урока 1 не роняют страницу — trackPageErrors
 *     во всех проверках смены состояния урока; зум и коллапс рамки —
 *     локальное состояние поддерева, смена урока его сбрасывает (D-59);
 * (38) канонизация адреса (WINDOWS #8): query-string и хэш снимаются на
 *     валидном пути — URL несёт только урок (DOCS-04);
 * (39) интерактивная формула (WINDOWS #6 + п.8; блоки 5.1/5.2 re-ревью
 *     2026-12-15): op-sym-якоря — hover ŷ-входа mse-grad (значение +
 *     градиент), результата ∂ŷ (подстановка + итог, aria), ∂b1 add-grad и
 *     ∂w1,1 matvec-grad (формулы подстановки), W sgd-шага — число после
 *     update + .value-changed; формулы построчно + строка подстановки
 *     (substitution-line) под каждой — числа эталона; identity-записей нет
 *     (п.4);
 * (40) разделяющая плоскость (4.1-06, п.11 — супрессия D-62 отменена D-64):
 *     урок 1 — линия видна сразу, движется с «Шагом» и тихим прыжком
 *     (data-boundary-version растёт, концы — конечные числа; точная
 *     геометрия — юнит-гейт boundaryPlane.test.ts (г)); урок 2 — линия,
 *     version растёт с шагами;
 * (41) сводный гейт каркаса и селекторной гигиены (план 4.1-07; каркас —
 *     ревизия UAT 2026-12-03 №2/№3): умершие селекторы формулы-хребта,
 *     звеньевого слоя, «Результ», режимов «Примеров» и ряда-обёртки
 *     history-zone — absence-ассерты одним тестом; нотация η — «LR» нет во
 *     всём DOM; плоская сетка main 12×2 — граф и панель одним треком
 *     (top/height), ряд трёх карточек (Лосс | График | Примеры) на всю
 *     ширину, «Примеры» на вертикали панели; высота граф-карточки стабильна
 *     при появлении чисел (п.9); ∂ под узлом; непрерывность лосс-истории
 *     после тихих прыжков и reset; лекционные кадры baseline (возвращены —
 *     deferred #3); футер 48px — по высоте кнопки + паддинги (ответ
 *     владельца п.5 2026-12-18, суперседит 72px плана 16) с Kbd-чипами
 *     ВНУТРИ кнопок справа и бейджем
 *     в левом краю,
 *     ряд нижних карточек xl:h-[300px] (блоки 6.1/6.3 re-ревью 2026-12-15;
 *     композиция чипа — ревью 2026-12-18).
 * (42) клавиши контролов футера (план 4.1-09, №6): N — следующий пример
 *     (на последнем сэмпле — тихое добивание до эпохи N+1 пример 1),
 *     E — следующая эпоха, R — сброс, L — лекционный режим (те же методы
 *     фасада, что клики); Ctrl/Cmd-комбо прогона не двигают (T-4.1-03).
 * (43) drill-ownership (план 4.1-20; блок 2.2 ревью 2026-12-18 + ответы
 *     владельца п.3): кликабельно ВСЁ — ВСЕГДА (стартовый экран до первого
 *     шага: «·» → полный разбор из спека со значением «н/д» + структура
 *     подстановки с «н/д»; y → константа сэмпла с числом, без формулы);
 *     исторические числа собственного шага («·» = −4 «z = W · x» на дальнем
 *     шаге, подстановка из замороженной записи); параметр W — живое значение
 *     + формула update-шага (операнды «н/д» до update, «до → после» после);
 *     строки «Число не найдено…» и «точное значение» в основной ветке drill
 *     нет (абсенс-пины).
 * (44) таблица «Примеров» — колонный грид (план 4.1-22; блок 8.2 ревью
 *     владельца 2026-12-18): th/td первой строки одной ширины ±0.5px
 *     (урок 2 — 4 колонки, урок 1 — 3, спираль — 4); ширины стабильны
 *     при появлении ŷ — до/после прохода сэмпла идентичны ±0px (fixed
 *     layout — функция структуры); выравнивание всех th и td первой
 *     строки — ЕДИНОобразно left (gap-цикл 4, блок 4 приёмки 2026-12-18:
 *     DOM-ширины колонок равны — дельта ≤ 0.04px, а неровность была
 *     ВИДИМАЯ: смешанное выравнивание без вертикальных границ колонок
 *     кластеризует числа; выбор владельца — все влево; computed
 *     text-align = 'left' на трёх уроках — гейт класса «смешанное
 *     выравнивание», требование владельца «сверься при проверке на e2e»);
 *     1024px — 4 колонки спирали видны без
 *     горскролла (scrollWidth ≤ clientWidth), узкое окно (320px) —
 *     горскролл есть (требование 4); hover ячейки — kit-тултип полного
 *     числа через NumberHint (политика владельца п.4: один вариант сделать
 *     одну вещь), нативного title на ячейках нет (absence).
 *
 * Скриншот-self-check (baseline 14): перед записью директория очищается
 * rmSync-блоком; op-кадры сэмпла 1 урока 1 (9 кадров = шаги цепочки — op-шаги
 * и hop-шаги полноценные кадры, ревью 2026-12-15; канон 2026-12-18), кадры
 * scatter с плоскостью
 * (урок 2 / спираль), шаг 1 спирали
 * (граф 70 узлов / 7 рамок — детерминизм растеризации плотной сети) и
 * лекционный набор (walkthrough + бесшовная граница эпохи в лекционном
 * режиме — панель на update, экрана эпохи нет; план 4.1-07). Эталон-значения —
 * импортом констант из src/run/etalon-constants.ts
 * (plain-TS, общий для vitest и playwright — без чтения JSON и без
 * vitest-зависимости).
 *
 * R5 (план 01.1-04): ВСЕ тесты идут под emulateMedia({ reducedMotion:
 * 'reduce' }) — единый рычаг детерминизма скриншотов (финальный кадр,
 * флаков ноль) и одновременно живая проверка того, что reduced-motion-путь
 * реально работает. Двойной прогон бит-идентичен (DPR2 — 01.1-04). Носитель
 * каждого теста открывается ГОТО по явному пути (чистый прогон урока).
 * Таблицы графа — не модульные константы урока открытия: с 04-08 они
 * собираются из спека ПРОГОНА в контексте ScenarioProvider (ключ урока),
 * поэтому проверки 35–37 меняют урок без перезагрузки. Дефолт корня —
 * урок 1 (D-54 исполнен: реестр и URL — ровно три урока).
 */

/** Носители e2e — три урока библиотеки (DOCS-03): объёмы читаются из спеков. */
const L1: ScenarioModel = LESSON1_SCENARIO
const L2: ScenarioModel = LESSON2_SCENARIO
const L3: ScenarioModel = SPIRAL_SCENARIO

/** Урок 1: цепочка презентации = 9 кликов «Шаг» на сэмпл (канон владельца
 *  2026-12-18 — план 4.1-19: «∂» — последний forward-шаг, backward с прихода
 *  ∂ŷ; hop-шаги №3/№5/№8 движок не вызывают, лосс молча в клике «∂»), 10
 *  примеров в эпохе (спек). */
const L1_SAMPLES = L1.samples.length
const L1_CLICKS = L1.render.steps.length
const L2_CLICKS = L2.render.steps.length
/** 1-based номер клика первого backward-шага цепочки («∂» — лосс молча). */
const backwardClickOf = (spec: ScenarioModel): number => spec.render.steps.findIndex((s) => s.phase === 'backward') + 1
const L1_BACKWARD_CLICK = backwardClickOf(L1)
/** 1-based номер клика станции «∂» — последний forward-шаг (канон 2026-12-18). */
const gradClickOf = (spec: ScenarioModel): number => spec.render.steps.findIndex((s) => s.anchor === 'op:mse-grad') + 1
const L1_GRAD_CLICK = gradClickOf(L1)
const L1_NODES = L1.render.nodes.length
const L1_GRAD_NODES = L1.render.nodes.filter((n) => n.grad !== undefined).length
/** Рамки урока 1 (нейрон) и узлы спирали — таблицы после смены урока (04-08). */
const L1_FRAMES = L1.render.frames.length
const L3_NODES = L3.render.nodes.length

/** Урок 3: 33 шага цепочки/сэмпла (канон 2026-12-18 + gap-цикл 4 — ревью
 *  владельца 2026-12-18: приход-шаги вертикалей forward s3/s5/s8/s10/s13/s15,
 *  backward ∂z s19/s24/s29; «∂» — s16 последний forward-шаг; числа вертикалей
 *  — на шаге прихода), 50 примеров в эпохе, 7 рамок нейронов (рамка «Лосс»
 *  удалена) — спек. */
const L3_OPS = L3.ops.length
const L3_CLICKS = L3.render.steps.length
const L3_SAMPLES = L3.samples.length
const L3_FRAMES = L3.render.frames.length

// Baseline скриншотов регенерируем: pnpm e2e пересоздаёт весь набор (14)
rmSync('e2e/screenshots', { recursive: true, force: true })
mkdirSync('e2e/screenshots', { recursive: true })

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
})

/** lossAfter пошагово завершённой эпохи 1 (тест 2) — носитель численной
 *  эквивалентности тихого прыжка (тесты 3/15): сравнение чисел, не текста. */
let stepwiseLossAfter: number | null = null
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

test('1) первый «Шаг» исполняет matvec движка: интерактивная формула z = W·x (урок 1)', async ({ page }) => {
  await page.goto('/lesson-1-line')
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 1')
  await expect(page.getByTestId('architecture-diagram'), 'до первого шага потока нет').not.toHaveAttribute('data-flow')
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 2')
  // формула шага — интерактивные символы (D-64 п.8): текст формулы на месте,
  // числа панелью больше не рендерятся — они в тултипах символов и drill
  const panel = await page.getByTestId('step-panel').textContent()
  expect(panel, 'matvec: формула шага интерактивными символами').toMatch(/z\s*=\s*W\s*·\s*x/)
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

  // R5 (01.1-04) + п.8: tier-1 тултип — hover на ПЕРВЫЙ СИМВОЛ формулы
  // (результат z): значение + фрагмент формулы с подстановкой +
  // aria-describedby; Escape закрывает; клик после тултипа по-прежнему
  // открывает полный NumberDrilldown (tier 2)
  const firstSymbol = page.getByTestId('step-panel').locator('[data-testid^="op-sym-"]').first()
  await firstSymbol.hover()
  const hint = page.getByTestId('number-hint')
  await expect(hint).toBeVisible()
  await expect(hint, 'число эталона в тултипе символа — пин ETALON_LESSON1_SAMPLE_1').toContainText(formatKey(lesson1Out(0)))
  await expect(hint, 'формула с подстановкой из экспандеров (символы урока 1)').toContainText('W[0,0]')
  const describedBy = await firstSymbol.getAttribute('aria-describedby')
  expect(describedBy, 'a11y: якорь связан с тултипом aria-describedby').toBeTruthy()
  await page.keyboard.press('Escape')
  await expect(hint).toBeHidden()
  await firstSymbol.click()
  await expect(page.getByTestId('drill-panel')).toBeVisible()
  // Kbd-чип — ВНУТРИ кнопки, СПРАВА от текста (вердикт владельца
  // 2026-12-18, блок 6.3: «внутрь кнопки, но справа от текста (как в кнопку
  // к шагу)»; суперседит «под кнопкой» плана 16): узловой состав кнопки
  // «← к шагу Esc» — лейбл → Kbd; Esc с открытого drill закрывает
  // (глобальный хендлер футера)
  await expect(page.getByTestId('btn-next'), 'кнопка «Шаг» несёт чип Space ВНУТРИ (6.3 ревью 2026-12-18)').toContainText('Space')
  const btnNextNodes = await page
    .getByTestId('btn-next')
    .evaluate((el) => [...el.children].map((child) => child.tagName))
  expect(btnNextNodes, 'узловой состав кнопки «Шаг» = лейбл → Kbd (паттерн «← к шагу Esc»)').toEqual(['SPAN', 'KBD'])
  const chipLayout = await page.getByTestId('btn-next').evaluate((btn) => {
    const label = btn.querySelector('span')
    const chip = btn.querySelector('kbd')
    if (label === null || chip === null) return { labelRight: -1, chipLeft: 0 }
    return { labelRight: label.getBoundingClientRect().right, chipLeft: chip.getBoundingClientRect().left }
  })
  expect(chipLayout.labelRight, 'чип клавиши СПРАВА от лейбла (rect-гейт структуры)').toBeLessThan(chipLayout.chipLeft)
  await expect(page.getByTestId('drill-back'), '«← к шагу» несёт Kbd-чип Esc').toContainText('Esc')
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('drill-panel')).toBeHidden()
})

test('2) полная эпоха 1 пошагово (10 × 9 кликов): без NaN, граница эпохи бесшовна (панель на update)', async ({ page }) => {
  await page.goto('/lesson-1-line')
  expect([L1_SAMPLES, L1_CLICKS], 'объём эпохи урока 1 из спека: 10 сэмплов × 9 шагов цепочки (канон 2026-12-18)').toEqual([10, 9])
  for (let i = 1; i <= L1_SAMPLES * L1_CLICKS; i++) {
    await page.getByTestId('btn-next').click()
    if (i === L1_GRAD_CLICK) {
      // клик №4 = «∂» — последний forward-шаг (лосс исполнен молча внутри
      // клика; анимация/подсветка ещё прямые — канон 2026-12-18)
      await expect(page.getByTestId('architecture-diagram')).toHaveAttribute('data-flow', 'forward')
    }
    if (i === L1_BACKWARD_CLICK) {
      // клик №5 = приход ∂ŷ на ŷ — НАЧАЛО backward (реверс потока)
      await expect(page.getByTestId('architecture-diagram')).toHaveAttribute('data-flow', 'backward')
    }
    if (i === L1_CLICKS) {
      // sgd — update-фаза: потока нет
      await expect(page.getByTestId('architecture-diagram')).not.toHaveAttribute('data-flow')
    }
    if (i <= L1_CLICKS) {
      // baseline: 9 op-кадров сэмплов 1 (каждый шаг цепочки — один клик;
      // hop-шаги — полноценные кадры; приход — новый кадр, канон 2026-12-18)
      await page.screenshot({ path: `e2e/screenshots/op-${String(i).padStart(2, '0')}.png` })
    }
  }
  await expect(page.getByTestId('step-indicator')).toHaveText(`Эпоха 1 · пример ${String(L1_SAMPLES)} · шаг ${String(L1_CLICKS)}`)
  const body = await page.locator('body').textContent()
  expect(body, 'DOM-скан: нигде нет не-числовых артефактов вычислений').not.toMatch(/NaN|Infinity|undefined/)

  // бесшовная граница эпохи (ревью 2026-12-15): экрана нет — панель остаётся
  // на update; LOSS-метрика = lossAfter завершённой эпохи (численный носитель
  // эквивалентности для тестов 3/15)
  await expect(page.getByTestId('epoch-summary'), 'экрана эпохи нет (бесшовно)').toHaveCount(0)
  const lossMetric = page.getByTestId('loss-metric')
  await expect(lossMetric, 'LOSS-метрика после эпохи — lossAfter').toHaveText(/^LOSS [-−\d.]+/)
  stepwiseLossAfter = parseKey(((await lossMetric.textContent()) ?? '').replace(/^LOSS\s*/, ''))

  // последняя пилюля (sgd) на границе эпохи — done с записанным update:
  // stepInSample клампится к 9, done-флаг — sampleCompleted прогона
  // (ревью CodeRabbit PR #5: ранее пилюля навсегда active, число скрыто).
  // Число пилюли = «после» записи sgd ДЕСЯТОГО сэмпла — сверяем со строкой
  // подстановки панели (та же замороженная запись, без литералов)
  const lastPill = page.locator('.step-pill[data-step="9"]')
  await expect(lastPill, 'последняя пилюля — done на границе эпохи').toHaveClass(/step-pill-done/)
  const subAfter = ((await page.getByTestId('step-panel').locator('[data-testid="substitution-line"]').first().textContent()) ?? '')
    .split('=')
    .at(-1)!
    .trim()
  await expect(lastPill.locator('.step-pill-value'), 'sgd «после» = итогу подстановки панели').toHaveText(subAfter)

  // №9: «Шаг» присутствует всегда — клик ведёт в следующую эпоху (бесшовно);
  // «Следующая эпоха» не меняет вариант (quiet), «Шаг» — primary
  await expect(page.getByTestId('btn-next'), '«Шаг» не пропадает на границе эпохи (№9)').toBeVisible()
  await expect(page.getByTestId('btn-next'), '«Шаг» — единственный primary').toHaveAttribute('data-variant', 'default')
  await expect(
    page.getByTestId('btn-epoch-next'),
    '«Следующая эпоха» quiet (№9 — не меняет цвет)',
  ).toHaveAttribute('data-variant', 'quiet')
  await expect(page.getByTestId('btn-sample-next'), '«Следующий пример» не блокируется (№9)').toBeEnabled()
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('step-indicator'), 'клик «Шага» на границе эпохи — эпоха 2 пример 1').toHaveText(
    'Эпоха 2 · пример 1 · шаг 1',
  )
})

test('3) эквивалентность: тихий прыжок «Следующая эпоха» даёт те же числа эпохи, что пошаговый проход', async ({ page }) => {
  await page.goto('/lesson-1-line')
  // тихий прыжок НЕ открывает экран эпохи — сразу walkthrough эпохи 2 (план 01)
  await page.getByTestId('btn-epoch-next').click()
  await expect(page.getByTestId('epoch-summary'), 'экрана эпохи нет').toHaveCount(0)
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 2 · пример 1 · шаг 1')
  // эквивалентность ЧИСЛОМ, не текстом сводки: dot завершённой эпохи на
  // лосс-чарте, LOSS-метрика = lossAfter пошагово завершённой эпохи (тест 2)
  await expect(page.getByTestId('loss-dot'), 'dot эпохи 1 на лосс-чарте').toHaveCount(1)
  expect(stepwiseLossAfter, 'шаговый прогон зафиксировал lossAfter (тест 2)').not.toBeNull()
  await expect(page.getByTestId('loss-metric'), 'LOSS-метрика = lossAfter сводки').toHaveText(
    `LOSS ${formatKey(stepwiseLossAfter!)}`,
  )
})

test('4) «Следующая эпоха» из walkthrough — тихий прыжок сразу в walkthrough эпохи 2', async ({ page }) => {
  await page.goto('/lesson-1-line')
  await step(page, L1_CLICKS)
  await page.getByTestId('btn-epoch-next').click()
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 2 · пример 1 · шаг 1')
  await expect(
    page.getByTestId('epoch-summary'),
    'экран эпохи открывается только пошаговым завершением (клик «Следующая эпоха» — тихий прыжок)',
  ).toHaveCount(0)
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 2 · пример 1 · шаг 2')
})

test('5) «Следующий пример» — тихий прыжок к первой опе следующего примера; на последнем сэмпле не блокируется и ведёт в эпоху 2 (№9)', async ({
  page,
}) => {
  await page.goto('/lesson-1-line')
  await step(page, 2)
  await page.getByTestId('btn-sample-next').click()
  await expect(page.getByTestId('step-indicator'), 'первая опа примера 2 (тихий FF остатка примера 1)').toHaveText(
    'Эпоха 1 · пример 2 · шаг 1',
  )
  // лосс-чарт получил точку примера 1: линия текущей эпохи непуста
  // (история лосса непрерывна — план 01), точек завершённых эпох ещё нет
  await expect(page.getByTestId('loss-line'), 'лосс-точка примера 1 на графике').not.toHaveAttribute('points', '')
  await expect(page.getByTestId('loss-dot')).toHaveCount(0)
  // кнопка не блокируется ни на одном сэмпле (№9); на последнем прыжок
  // продолжает прогон: тихое добивание → эпоха 2 пример 1, без экрана эпохи
  await expect(page.getByTestId('btn-sample-next')).toBeEnabled()
  for (let i = 0; i < L1_SAMPLES - 2; i++) await page.getByTestId('btn-sample-next').click()
  await expect(page.getByTestId('step-indicator')).toHaveText(`Эпоха 1 · пример ${String(L1_SAMPLES)} · шаг 1`)
  await expect(page.getByTestId('btn-sample-next'), 'последний сэмпл — кнопка жива (№9)').toBeEnabled()
  await page.getByTestId('btn-sample-next').click()
  await expect(page.getByTestId('step-indicator'), 'последний сэмпл → первый пример эпохи 2 (границы Task 1)').toHaveText(
    'Эпоха 2 · пример 1 · шаг 1',
  )
  await expect(page.getByTestId('epoch-summary'), 'экрана эпохи нет — прыжок тихий').toHaveCount(0)
})

test('6) честный reload: индикатор на первой операции, те же числа первого шага; корень → канонический путь урока 1', async ({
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
  await expect(
    page.getByTestId('toggle-lecture'),
    'лекционный режим включён кликом (icon-toggle в футере, aria-pressed)',
  ).toHaveAttribute('aria-pressed', 'true')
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

test('7) легаси-хэш #scenario=xor клампится: контент дефолтного урока, URL канонизирован, 404 нет', async ({ page }) => {
  await page.goto('/#scenario=xor')
  await expect(page.locator('h1'), 'легаси-хэш не выбирает носитель — кламп к дефолту (D-55, T-04-02/T-04-17)').toHaveText(
    'Урок 1 · Прямая: y = 2x + 10',
  )
  expect(page.url(), 'URL заменён на канонический путь дефолта — без 404 и без хэша').toMatch(/\/lesson-1-line$/)
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 1')
  await page.getByTestId('btn-next').click()
  // число первого шага — в тултипе символа формулы (п.8): панель рендерит
  // формулу, числа живут в тултипах — пин ETALON_LESSON1_SAMPLE_1
  await page.getByTestId('step-panel').locator('[data-testid^="op-sym-"]').first().hover()
  await expect(page.getByTestId('number-hint'), 'первый шаг дефолтного урока — пин ETALON_LESSON1_SAMPLE_1').toContainText(
    formatKey(lesson1Out(0)),
  )
})

test('8) UX-02: ArrowRight исполняет шаг вперёд (шаг 1 → 2)', async ({ page }) => {
  await page.goto('/lesson-1-line')
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 1')
  await page.keyboard.press('ArrowRight')
  await expect(page.getByTestId('step-indicator'), 'клавиша → исполняет операцию движка').toHaveText(
    'Эпоха 1 · пример 1 · шаг 2',
  )
})

test('9) UX-02: Space на body — шаг; Space на сфокусированной кнопке футера — один нативный click (без дубля)', async ({ page }) => {
  await page.goto('/lesson-1-line')
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 1')
  await page.keyboard.press('Space')
  await expect(page.getByTestId('step-indicator'), 'Space (фокус на body) исполняет операцию движка').toHaveText(
    'Эпоха 1 · пример 1 · шаг 2',
  )
  // фокус на кнопке футера + Space: нативный click обрабатывает прогон,
  // глобальный хендлер не дублирует (Space-кламп на BUTTON) — шаг исполнился
  // ровно один: после add индикатор = 3 (лосс-шаг следующий — UAT 2026-12-03
  // №7; дубль дал бы 4)
  await page.getByTestId('btn-next').focus()
  await page.keyboard.press('Space')
  await expect(page.getByTestId('step-indicator'), 'без дубля: ровно один шаг').toHaveText('Эпоха 1 · пример 1 · шаг 3')
})

test('10) UX-02: PageDown исполняет шаг вперёд (шаг 1 → 2)', async ({ page }) => {
  await page.goto('/lesson-1-line')
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 1')
  await page.keyboard.press('PageDown')
  await expect(page.getByTestId('step-indicator'), 'PgDn исполняет операцию движка').toHaveText('Эпоха 1 · пример 1 · шаг 2')
})

test('11) UX-02 «назад» отсутствует: ← / Backspace / PgUp инертны', async ({ page }) => {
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

test('12) граф: «н/д»-слоты стабильны, станция «∂» несёт ∂L/∂ŷ (пин эталона), клик «∂» → drill; рамки лосса нет', async ({ page }) => {
  const indicator = page.getByTestId('step-indicator')
  await page.goto('/lesson-1-line')

  // клик 1 = «·» (s1): значение z появляется на станции; станция «∂» — «н/д»
  // на ПОЗИЦИИ значения (D-64 п.9: слот не прыгает)
  await page.getByTestId('btn-next').click()
  await expect(indicator, 'клик 1 — шаг 2').toHaveText('Эпоха 1 · пример 1 · шаг 2')
  const dStation = page.locator('g[data-node="op:mse-grad"] [data-testid="station-value"]')
  await expect(dStation, 'до «∂» станция — «н/д»').toHaveText('н/д')
  const slotY = await dStation.getAttribute('y')

  // рамка «Лосс» удалена (ревью 2026-12-15): станций «−»/«²» на графе нет
  await expect(page.locator('g[data-node="op:loss-sub"]')).toHaveCount(0)
  await expect(page.locator('g[data-node="op:loss-sq"]')).toHaveCount(0)

  // клик по узлу параметра b[0] на графе — полный drill числа (tier 2)
  await page.getByRole('button', { name: /^Биас b\[0\]/ }).click()
  await expect(page.getByTestId('drill-panel')).toBeVisible()

  // клики 2–4 = «+», hop copy('ŷ'), «∂» (лосс молча): значение ŷ — после
  // copy-шага; станция «∂» несёт ∂L/∂ŷ — пин эталон-константы (∂L/∂ŷ = −2);
  // слот — та же позиция, что у «н/д»
  await step(page, 3)
  await expect(indicator, 'клики 2–4 — шаг 5').toHaveText('Эпоха 1 · пример 1 · шаг 5')
  await expect(page.locator('g[data-node="ŷ"] [data-testid="station-value"]'), 'ŷ — после copy-шага').toHaveText(
    formatKey(lesson1Out(1)),
  )
  await expect(dStation, '∂L/∂ŷ — пин ETALON_LESSON1_SAMPLE_1').toHaveText(formatKey(lesson1Out(3)))
  expect(await dStation.getAttribute('y'), '«н/д»-слот стабилен: позиция не меняется').toBe(slotY)

  // клик по станции «∂» → drill числа ∂L/∂ŷ (инвариант «граф = движок»:
  // то же число, что на станции); drill-клик не двигает прогон
  await page.locator('g[data-node="op:mse-grad"] .diag-hit').click()
  await expect(page.getByTestId('drill-panel')).toBeVisible()
  await expect(indicator, 'drill-клик не двигает прогон — шаг 5').toHaveText('Эпоха 1 · пример 1 · шаг 5')
  await expect(page.getByTestId('drill-panel'), 'drill ∂L/∂ŷ — то же число движка').toContainText(formatKey(lesson1Out(3)))

  // клик 5 = hop прихода ∂ŷ на ŷ; клик 6 = «+»-hop (горит «+», веер — следующий
  // шаг); клик 7 = веер («·»+b₁ горят, ∂b₁ под b₁ — БЕЗ значений W/x, канон
  // 2026-12-18); клик 8 = приход (∂w₁,₁/∂x под узлами) — все станции несут
  // числа; клик 9 = sgd — граница сэмпла бесшовна (пример 2, шаг 1)
  await page.getByTestId('btn-next').click()
  await expect(indicator, 'клик 5 — шаг 6').toHaveText('Эпоха 1 · пример 1 · шаг 6')
  await expect(page.locator('g[data-node="ŷ"] [data-testid="node-grad"]'), 'после прихода ∂L/∂ŷ под прогнозом').toBeVisible()
  await page.getByTestId('btn-next').click()
  await expect(indicator, 'клик 6 — шаг 7').toHaveText('Эпоха 1 · пример 1 · шаг 7')
  await expect(
    page.locator('g[data-node="b[0]"] [data-testid="node-grad"]'),
    'после «+»-hop ∂L/∂b ещё не показан (веер — следующий шаг)',
  ).toHaveCount(0)
  await page.getByTestId('btn-next').click()
  await expect(indicator, 'клик 7 — шаг 8').toHaveText('Эпоха 1 · пример 1 · шаг 8')
  await expect(
    page.locator('g[data-node="b[0]"] [data-testid="node-grad"]'),
    'веер: ∂L/∂b под b₁ (потребитель градиента — с числом)',
  ).toBeVisible()
  await expect(
    page.locator('g[data-node="W[0]"] [data-testid="node-grad"]'),
    'веер: ∂w₁,₁ на веере НЕ появляется (приход — следующий шаг, канон 2026-12-18)',
  ).toHaveCount(0)
  await expect(
    page.locator('g[data-node="x[0]"] [data-testid="node-grad"]'),
    'веер: ∂x на веере НЕ появляется (приход — следующий шаг)',
  ).toHaveCount(0)
  await page.getByTestId('btn-next').click()
  await expect(indicator, 'клик 8 — шаг 9').toHaveText('Эпоха 1 · пример 1 · шаг 9')
  const stations = page.getByTestId('station-value')
  await expect(stations, 'все узлы графа со значениями (x, W, b, ŷ, y, «∂» + оп · +)').toHaveCount(L1_NODES)
  await expect(stations.filter({ hasText: 'н/д' }), 'после прихода все узлы несут числа').toHaveCount(0)
  await expect(page.locator('g[data-node="W[0]"] [data-testid="node-grad"]'), 'после прихода ∂L/∂W под весом').toBeVisible()
  await expect(page.locator('g[data-node="x[0]"] [data-testid="node-grad"]'), 'после прихода ∂L/∂x под входом').toBeVisible()
  await expect(page.getByTestId('update-station'), 'update-узла на графе нет (2.1-01, расширение D-32)').toHaveCount(0)
  await page.getByTestId('btn-next').click()
  await expect(indicator, 'клик 9 — граница сэмпла бесшовна: пример 2, шаг 1').toHaveText('Эпоха 1 · пример 2 · шаг 1')
})

test('13) граф: значения НАД узлами, однохопные рёбра backward-шагов, автоскролл к якорю, тултипов нет, sgd без рёбер', async ({
  page,
}) => {
  await page.goto('/lesson-1-line')

  // зум 150% ДО шагов: якорь шага 1 (оп «·», col 2) остаётся в кадре —
  // автоскролл молчит (детерминированная точка отсчёта; reduce — instant)
  await page.getByTestId('graph-zoom-in').click()
  await page.getByTestId('graph-zoom-in').click()
  await expect(page.getByTestId('graph-zoom-reset')).toHaveText('150%')
  const scrollLeftBefore = await page.locator('.graph-scroll').evaluate((el) => el.scrollLeft)

  // клик №4 = «∂»: якорь «∂» (col 7 × zoom 1.5) вне вьюпорта —
  // автоскролл к центру (D-64 п.12: цель = геометрия инвентаря × zoom)
  await step(page, L1_GRAD_CLICK)
  const expectedLeft = await page
    .locator('.graph-scroll')
    .evaluate(
      (el, { padX, pitchX, zoom }) => {
        const cx = (padX + 7 * pitchX) * zoom
        const target = cx - el.clientWidth / 2
        return Math.max(0, Math.min(target, el.scrollWidth - el.clientWidth))
      },
      { padX: PAD_X, pitchX: PITCH_X, zoom: 1.5 },
    )
  expect(scrollLeftBefore, 'якорь «∂» был правее вьюпорта').toBeLessThan(expectedLeft)
  await expect
    .poll(() => page.locator('.graph-scroll').evaluate((el) => el.scrollLeft), 'автоскролл к якорю шага (мгновенно под reduce)')
    .toBeCloseTo(expectedLeft, 0)

  // backward mse-grad: «∂» — последний forward-шаг (канон 2026-12-18) —
  // data-flow корня forward; активные рёбра = входы станции «∂»
  await expect(page.getByTestId('architecture-diagram')).toHaveAttribute('data-flow', 'forward')
  await expect(page.getByTestId('phase-badge'), 'бейдж фазы на «∂» — forward (канон 2026-12-18)').toHaveText('forward')
  // нарратив «∂» — без «тихо»: ∂ŷ назван явно, запись L в график «Лосс»
  const dagradPanel = await page.getByTestId('step-panel').textContent()
  expect(dagradPanel, 'нарратив «∂» называет ∂ŷ').toContain('∂ŷ')
  expect(dagradPanel, 'нарратив «∂» называет запись лосса в график «Лосс»').toContain('«Лосс»')
  expect(dagradPanel, 'формулировка «исполняется тихо» удалена (замечание владельца 2026-12-18)').not.toContain('тихо')
  const gradEdges = await page.locator('.diag-edge-g.active').evaluateAll((els) => els.map((el) => el.getAttribute('data-edge')))
  expect([...gradEdges].sort(), 'mse-grad: рёбра ŷ→∂ и y→∂').toEqual(['y->op:mse-grad', 'ŷ->op:mse-grad'].sort())

  // y-узел: число метки сэмпла 1 (пин спека y)
  await expect(page.locator('g[data-node="y"] [data-testid="station-value"]'), 'y = метка сэмпла на графе').toHaveText(
    formatKey(L1.samples[0]!.y),
  )

  // клик №5 — hop прихода ∂ŷ: активное ребро — соединение ŷ→∂ (волна идёт
  // назад по графу, значение появляется под ŷ); бейдж фазы — backward
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('architecture-diagram'), 'hop прихода — backward-поток').toHaveAttribute('data-flow', 'backward')
  await expect(page.getByTestId('phase-badge'), 'бейдж фазы с прихода ∂ŷ — backward').toHaveText('backward')
  const hopEdges = await page.locator('.diag-edge-g.active').evaluateAll((els) => els.map((el) => el.getAttribute('data-edge')))
  expect([...hopEdges], 'hop прихода: одно соединение ŷ→∂').toEqual(['ŷ->op:mse-grad'])

  // y-узел: число метки сэмпла 1 (пин спека y)
  await expect(page.locator('g[data-node="y"] [data-testid="station-value"]'), 'y = метка сэмпла на графе').toHaveText(
    formatKey(L1.samples[0]!.y),
  )

  // клик №6 — «+»-hop (один сдвиг за раз, ревью 2026-12-15): горит «+»,
  // активное ребро — соединение «+»—ŷ; градиентов W/x ещё нет
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('architecture-diagram'), '«+»-hop — backward-поток').toHaveAttribute('data-flow', 'backward')
  const addHopEdges = await page.locator('.diag-edge-g.active').evaluateAll((els) => els.map((el) => el.getAttribute('data-edge')))
  expect([...addHopEdges], '«+»-hop: одно соединение «+»—ŷ').toEqual(['op:add->ŷ'])

  // клик №7 — веер: соединения «+»—«·» и «+»—b
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('architecture-diagram'), 'веер — backward-поток').toHaveAttribute('data-flow', 'backward')
  const fanEdges = await page.locator('.diag-edge-g.active').evaluateAll((els) => els.map((el) => el.getAttribute('data-edge')))
  expect([...fanEdges].sort(), 'веер: соединения «·»—«+» и b—«+»').toEqual(
    ['op:matvec->op:add', 'b[0]->op:add'].sort(),
  )
  // веер горит «·»+b₁ БЕЗ значений W/x (канон 2026-12-18): ∂b₁ под b₁ есть,
  // ∂w₁,₁/∂x появятся только на приходе — «значения не обгоняют волну»
  await expect(page.locator('g[data-node="b[0]"] [data-testid="node-grad"]'), 'веер: ∂L/∂b под b₁').toBeVisible()
  await expect(page.locator('g[data-node="W[0]"] [data-testid="node-grad"]'), 'веер: ∂w₁,₁ не на веере').toHaveCount(0)
  await expect(page.locator('g[data-node="x[0]"] [data-testid="node-grad"]'), 'веер: ∂x не на веере').toHaveCount(0)

  // клик №8 — приход ∂w₁,₁/∂x: активные рёбра — В «·» (реверс при backward)
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('architecture-diagram'), 'приход — backward-поток').toHaveAttribute('data-flow', 'backward')
  const arrivalEdges = await page.locator('.diag-edge-g.active').evaluateAll((els) => els.map((el) => el.getAttribute('data-edge')))
  expect([...arrivalEdges].sort(), 'приход: рёбра x→«·» и W→«·»').toEqual(
    ['x[0]->op:matvec', 'W[0]->op:matvec'].sort(),
  )

  // значения НАД узлами (п.2): bbox текста значения выше bbox узла —
  // оп-круг и квадрат, детерминированно по data-node-группам
  const aboveBox = (nodeId: string, selector: string): Promise<number | null> =>
    page
      .locator(`g[data-node="${nodeId}"]`)
      .evaluate((g, sel) => {
        const shape = g.querySelector(sel)
        const value = g.querySelector('[data-testid="station-value"]')
        if (shape === null || value === null) return null
        return value.getBoundingClientRect().bottom - shape.getBoundingClientRect().top
      }, selector)
  expect(await aboveBox('op:matvec', 'circle'), 'значение над оп-кругом').toBeLessThan(0)
  expect(await aboveBox('W[0]', '.g-node-box'), 'значение над квадратом').toBeLessThan(0)
  expect(await aboveBox('b[0]', '.g-node-box'), 'значение над квадратом биаса').toBeLessThan(0)

  // 8 кликов = вся backward-цепочка (до прихода): под узлами появляются
  // градиенты ∂L/∂· (параметры, промежуточные значения)
  const grads = page.getByTestId('node-grad')
  await expect(grads, 'градиенты под узлами после backward (все узлы графа урока 1)').toHaveCount(L1_GRAD_NODES)
  // подписи ∂ именуются целью (блок 2.4 ревью 2026-12-15, план 14): под
  // параметром — ∂w1,1 (субскрипт-рендер метки), не безымянное «∂ =»
  await expect(grads.filter({ hasText: '∂w1,1 =' }).first(), 'под весом — цель-именованная подпись ∂w1,1').toBeVisible()

  // тултипы сняты с графа (замечание 2.3 ревью 2026-12-15, план 14): слоя
  // рёберных тултипов не существует, hover ребра ничего не открывает —
  // числа только НАД/ПОД узлами и в drill по клику
  const tooltipErrors = trackPageErrors(page)
  await expect(page.getByTestId('g-tip-layer'), 'слоя тултипов рёбер нет (план 14)').toHaveCount(0)
  await page.locator('.diag-edge-g').first().hover()
  await expect(page.getByTestId('number-hint'), 'hover ребра ничего не открывает').toHaveCount(0)
  expect(tooltipErrors(), 'снятие тултипов не роняет страницу').toEqual([])

  // 9-й клик — sgd: update-узла на графе нет (2.1-01), параметры подсвечены
  // и обновились живым прогоном (W[0]); рёбер потока нет — update
  // без анимации (D-64 п.3)
  const w0Value = page.locator('g[data-node="W[0]"] [data-testid="station-value"]')
  const before = ((await w0Value.textContent()) ?? '').trim()
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('update-station'), 'update-узла на графе нет (2.1-01)').toHaveCount(0)
  await expect(page.locator('.diag-edge-g.active'), 'update: подсветка параметров без анимации рёбер (D-64 п.3)').toHaveCount(0)
  await expect(page.locator('g[data-node="W[0]"]'), 'параметр W[0] подсвечен амбером на sgd-шаге').toHaveClass(/active/)
  const after = ((await w0Value.textContent()) ?? '').trim()
  expect(after, 'вес W[0] обновился на sgd-шаге').not.toBe(before)
  // пин: W после sgd = 1 − 0.02·8 = 0.84 (ETALON_LESSON1_SAMPLE_1: sgd-выход
  // — пара «до → после»; станция графа несёт значение после обновления)
  expect(after, 'W[0] после sgd — пин ETALON_LESSON1_SAMPLE_1').toBe(formatKey(lesson1SgdAfter()))
})

test('14) samples-panel урока 2: колонки-переменные x₁|x₂|z|ŷ (вердикт удалён — ревью 2026-12-15); текущий помечен; reset сохраняет историю', async ({
  page,
}) => {
  await page.goto('/lesson-2-plane')
  const panel = page.getByTestId('samples-panel')
  await expect(panel).toBeVisible()
  // лента урока 2 — зеркало урока 1: пилюль = шаги цепочки (8; ревью 2026-12-15)
  await expect(page.getByTestId('step-band').locator('.step-pill')).toHaveCount(L2_CLICKS)
  // таблица-датасет: колонки = переменные урока (UI-SPEC: L2 — x₁ | x₂ | z | ŷ;
  // ✓-колонка удалена вместе с вердиктом — ревью 2026-12-15)
  await expect(panel.locator('thead th'), 'колонки = переменные урока 2').toHaveText(['x1', 'x2', 'z', 'ŷ'])
  await expect(panel.getByTestId('sample-row'), '9 примеров сетки 3×3').toHaveCount(L2.samples.length)
  await expect(panel.locator('.sample-row-current'), 'текущий пример помечен (до прохода — первый)').toHaveCount(1)
  await expect(panel.locator('[data-index="0"]')).toHaveClass(/sample-row-current/)
  await expect(panel.locator('.sample-verdict-ok, .sample-verdict-miss'), 'вердикт-классов нет вовсе (ревью 2026-12-15)').toHaveCount(0)
  // первый пример — (−1, −1) → −11: целевые значения как в спеке
  await expect(panel.locator('[data-index="0"] td'), 'строка 1: входы и цель').toHaveText(['-1', '-1', '-11', '·'])

  // эпоха 1: тихие прыжки по примерам + пошагово последний — ŷ каждой строки
  // живой (пример 9 заполнен числом движка), границы бесшовны
  for (let i = 0; i < L2.samples.length - 1; i++) await page.getByTestId('btn-sample-next').click()
  await step(page, L2_CLICKS)
  await expect(page.getByTestId('step-indicator'), 'граница эпохи бесшовна — панель на update').toHaveText(
    `Эпоха 1 · пример ${String(L2.samples.length)} · шаг ${String(L2_CLICKS)}`,
  )
  const lastRow = panel.locator(`[data-index="${String(L2.samples.length - 1)}"] td`).last()
  await expect(lastRow, 'ŷ последнего примера — число движка (не «·»)').not.toContainText('·')

  // reset = перезапуск прогона: samples-panel сброшен к текущему=1, но
  // история сессии (точки эпох, разделители прогонов) живёт до reload
  await page.getByTestId('btn-reset').click()
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 1')
  await expect(panel.locator('.sample-row-current'), 'после reset текущий — снова первый').toHaveCount(1)
  await expect(panel.locator('[data-index="0"]')).toHaveClass(/sample-row-current/)
  await expect(panel.locator('.sample-verdict-ok, .sample-verdict-miss'), 'вердикты новой эпохи пусты').toHaveCount(0)
  await expect(page.getByTestId('loss-dot'), 'reset сохраняет лосс-точки сессии (dot эпохи жив)').toHaveCount(1)
  await expect(page.getByTestId('run-dividers').locator('line'), 'разделитель прогона на графике жив').toHaveCount(1)
})

test('15) «Результ» нет (п.10): LOSS-метрика шапки «Лосса» — «н/д» до шагов, число = lossAfter после тихого прыжка', async ({
  page,
}) => {
  await page.goto('/lesson-1-line')
  // LOSS-метрика — CardAction шапки карточки «Лосс»: до первого шага «н/д»
  await expect(page.getByTestId('loss-metric')).toHaveText('LOSS н/д')
  // футер: слева — ФАЗНЫЙ БЕЙДЖ, самый первый элемент (блок 6.3 re-ревью
  // 2026-12-15 — вторая перевозка бейджа), индикатор позиции — следом;
  // LR-метрик нет нигде
  await expect(page.locator('footer > *').first()).toHaveAttribute('data-testid', 'phase-badge')
  await expect(page.locator('footer')).not.toContainText('LR')
  // фазный бейдж (№5) — в футере, левый край; в шапке его больше нет
  await expect(page.getByTestId('phase-badge'), 'бейдж фазы — в футере').toHaveText('forward')
  await expect(page.locator('header [data-testid="phase-badge"]'), 'в шапке бейджа нет (№5)').toHaveCount(0)
  const badgeLayout = await page.evaluate(() => {
    const box = (el: Element | null | undefined): DOMRect | undefined => el?.getBoundingClientRect()
    return {
      badge: box(document.querySelector('[data-testid="phase-badge"]')),
      step: box(document.querySelector('[data-testid="btn-next"]')),
    }
  })
  expect(badgeLayout.badge && badgeLayout.step, 'бейдж и «Шаг» на экране').toBeTruthy()
  expect(
    badgeLayout.badge!.right,
    'бейдж левее «Шага» (№5/6.3 — левый край футера, кнопки справа)',
  ).toBeLessThanOrEqual(badgeLayout.step!.left + 1)
  const centerYOf = (box: DOMRect): number => box.top + box.height / 2
  expect(
    Math.abs(centerYOf(badgeLayout.badge!) - centerYOf(badgeLayout.step!)),
    'бейдж в одной строке футера с «Шагом» (центры совпадают)',
  ).toBeLessThanOrEqual(2)
  // тихий прыжок: LOSS-метрика — конечное число (lossAfter завершённой эпохи;
  // «н/д» до шагов — проверено выше)
  await page.getByTestId('btn-epoch-next').click()
  const metric = ((await page.getByTestId('loss-metric').textContent()) ?? '').replace(/^LOSS\s*/, '')
  expect(Number.isFinite(parseKey(metric)), `LOSS после тихого прыжка — число (получено «${metric}»)`).toBe(true)
  await expect(page.getByTestId('loss-metric')).toHaveText(/^LOSS [-−\d.]+/)
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 2 · пример 1 · шаг 1')
})

/** Члены рамки n1 спирали (первый нейрон слоя 1): веса W1[0..1], биас, «·»/«+». */
const N1_MEMBERS = ['W1[0]', 'W1[1]', 'b1[0]', 'op:matvec1[0]', 'op:add1[0]'] as const

test('16) рамки спирали: 7 нейронов (рамка «Лосс» удалена — ревью 2026-12-15); двойной клик сворачивает в блок (z), заголовок раскрывает; значение живое', async ({
  page,
}) => {
  await page.goto('/lesson-3-spiral')
  const svg = page.getByTestId('architecture-diagram')
  await expect(svg.locator('g[data-frame]'), 'рамок семь — нейроны 1–7 (рамка «Лосс» удалена, ревью 2026-12-15)').toHaveCount(L3_FRAMES)
  // лента спирали — все 33 шага цепочки (канон 2026-12-18 + цикл 4 — план
  // 4.1-24: приход-шаги вертикалей; лосс внутри клика «∂» — forward)
  await expect(page.getByTestId('step-band').locator('.step-pill'), 'пилюль = шаги цепочки').toHaveCount(L3_CLICKS)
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

  // канон прихода (цикл 4, ревью владельца 2026-12-18 — ключевой поведенческий
  // пин): число z1,1 появляется на шаге ПРИХОДА s3, не на шаге операции «+»
  // (s2): после двух кликов вертикаль — «н/д»; после s3 — все три z1 разом
  // (приход вертикали = ОДИН шаг)
  await expect(svg.locator('g[data-node="z1[0]"] [data-testid="station-value"]'), 's2 исполнен: z1,1 — «н/д» (не на шаге операции)').toHaveText('н/д')
  await expect(svg.locator('g[data-node="z1[2]"] [data-testid="station-value"]'), 's2 исполнен: z1,3 — «н/д»').toHaveText('н/д')
  await page.getByTestId('btn-next').click()
  await expect(svg.locator('g[data-node="z1[0]"] [data-testid="station-value"]'), 's3 (приход z1): число под z1,1').not.toHaveText('н/д')
  await expect(svg.locator('g[data-node="z1[1]"] [data-testid="station-value"]'), 's3: z1,2 разом').not.toHaveText('н/д')
  await expect(svg.locator('g[data-node="z1[2]"] [data-testid="station-value"]'), 's3: z1,3 разом — вертикаль одним шагом').not.toHaveText('н/д')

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
  // рамки лосс-цепи нет вовсе (ревью 2026-12-15)
  await expect(svg.locator('g[data-frame="loss"]')).toHaveCount(0)
})

test('17) пилот D-40: radix Tooltip — enter/exit kit-тултипа под reduce (animation-name), touch-тап → drill без тултипа; тултипов на графе нет (2.3, план 14) — «дождь» и «края» по узлам канвы как absence-гейты', async ({
  page,
  browser,
}) => {
  await page.goto('/lesson-1-line')
  await page.getByTestId('btn-next').click()

  // (а) Pitfall 4: enter/exit kit-тултипа под reduce — animation-name === none
  // (паттерн теста 1, расширен на kit-компонент); якорь — символ формулы (п.8)
  const firstSymbol = page.getByTestId('step-panel').locator('[data-testid^="op-sym-"]').first()
  await firstSymbol.hover()
  const hint = page.getByTestId('number-hint')
  await expect(hint).toBeVisible()
  expect(
    await hint.evaluate((el) => getComputedStyle(el).animationName),
    'reduced-motion: enter kit-тултипа погашен',
  ).toBe('none')
  await page.keyboard.press('Escape')
  await expect(hint).toBeHidden()

  // (б) «дождь» — absence-гейт (2.3, план 14): курсор по узлам графа подряд
  // не открывает НИКАКИХ всплывающих слоёв — портал number-hint от узлов
  // канвы не появляется (ховеры символов панели — отдельный контракт, п.8)
  const rainErrors = trackPageErrors(page)
  const nodeHits = page.locator('svg .g-node .diag-hit, svg .g-op .diag-hit')
  const hitCount = await nodeHits.count()
  expect(hitCount).toBeGreaterThanOrEqual(3)
  for (let i = 0; i < 3; i++) await nodeHits.nth(i).hover()
  await page.getByTestId('step-indicator').hover()
  await expect(page.getByTestId('number-hint'), 'дождь: узлы графа не открывают тултипов').toHaveCount(0)
  expect(rainErrors(), 'absence-гейт «дождя» без ошибок страницы').toEqual([])

  // (в) «края» — absence-гейт у правого края (2.3, план 14): после mse
  // станции несут числа (тест 13) — доводим прогон до шага 5 и берём самый
  // правый узел с живым значением: и он не открывает портала
  while (!(await page.getByTestId('step-indicator').textContent()).includes('шаг 5')) {
    await page.getByTestId('btn-next').click()
  }
  const edgeErrors = trackPageErrors(page)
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
  await expect(page.getByTestId('number-hint'), 'края: портал number-hint не появляется от узлов графа').toHaveCount(0)
  expect(edgeErrors(), 'absence-гейт «краёв» без ошибок страницы').toEqual([])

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
  await touchPage.getByTestId('step-panel').locator('[data-testid^="op-sym-"]').first().tap()
  await expect(touchPage.getByTestId('drill-panel'), 'тап ведёт в drill (tier 2)').toBeVisible()
  await expect(touchPage.getByTestId('number-hint'), 'тултип на touch не показывается').toHaveCount(0)
  await touchCtx.close()
})

test('18) плавный коллапс рамки-нейрона прерываем (точка 2 D-47, движок D-50=motion)', async ({ page }) => {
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

test('19) точки 1/3: travel-гало ленты совпадает с активной пилюлей; каскад волны --flow-i; лента урока 3 без скролла (ответ владельца п.2 2026-12-18)', async ({ page }) => {
  await page.goto('/lesson-1-line')

  // точка 1: гало-оверлей существует и стоит на активной пилюле (позиция =
  // f(структуры); под reduce transition отключён — координаты точные)
  const band = page.getByTestId('step-band')
  const halo = band.locator('.step-halo')
  await expect(halo).toBeAttached()
  // лента — все 9 пилюль цепочки сэмпла (каноническая цепочка владельца
  // 2026-12-18, план 4.1-19; backward расщеплён — UAT 2026-12-03 №8)
  await expect(band.locator('.step-pill'), 'пилюль = все шаги цепочки (ревью 2026-12-15)').toHaveCount(L1_CLICKS)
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
  // после 1 клика активна пилюля №2 (add) — walked-ордер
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

  // Лента без скролла (ответ владельца п.2 2026-12-18, урок 3: «под шапкой
  // на линии параметров появляется скролл, из-за чего совсем не видно
  // параметров»): вертикального скролла нет НИКОГДА, горизонтальный
  // скроллбар невидим (дискреция владельца «невидимый или всплывает при
  // наведении — что проще»), пилюли целиком видны — скроллбар больше не
  // съедает часть полосы. 33 пилюли спирали (цепочка 4.1-24) — гарантированный
  // горизонтальный перелив (гейт осмыслен)
  const pageErrors = trackPageErrors(page)
  await page.goto('/lesson-3-spiral')
  const band3 = page.getByTestId('step-band')
  await expect(band3.locator('.step-pill'), 'спираль: пилюль = шаги цепочки (33)').toHaveCount(L3_CLICKS)
  const bandGate = await band3.evaluate((el) => {
    const style = getComputedStyle(el)
    const bb = el.getBoundingClientRect()
    const pills = [...el.querySelectorAll<HTMLElement>('.step-pill')]
    const inside = (r: DOMRect): boolean => r.top >= bb.top - 0.5 && r.bottom <= bb.bottom + 0.5
    return {
      overflowY: style.overflowY,
      scrollbarWidth: style.scrollbarWidth,
      verticalFit: el.scrollHeight <= el.clientHeight + 1,
      firstPillInside: inside(pills[0]!.getBoundingClientRect()),
      lastPillInside: inside(pills[pills.length - 1]!.getBoundingClientRect()),
      overflowsHorizontally: el.scrollWidth > el.clientWidth,
    }
  })
  expect(bandGate.overflowsHorizontally, 'урок 3: лента горизонтально переполнена (33 пилюли × ≥108px)').toBe(true)
  expect(bandGate.overflowY, 'вертикального скролла нет никогда (overflow-y hidden)').toBe('hidden')
  expect(bandGate.scrollbarWidth, 'горизонтальный скроллбар невидим (scrollbar-width none)').toBe('none')
  expect(bandGate.verticalFit, 'вертикальная вместимость: скроллбар не съедает полосу (scrollHeight ≤ clientHeight+1)').toBe(true)
  expect(bandGate.firstPillInside, 'первая пилюля — вертикально целиком внутри полосы (регрессия «совсем не видно параметров»)').toBe(true)
  expect(bandGate.lastPillInside, 'последняя пилюля — вертикально целиком внутри полосы').toBe(true)
  // автоскролл жив при скрытом скроллбаре: активная пилюля уходит за
  // середину скроллпорта — scrollLeft растёт (scrollIntoView inline:center;
  // под reduce — мгновенно). 8 кликов: центрирование пилюль 2–6 клампится
  // к 0 (они уже в видимой середине полосы ~1248px), пилюля №9 (~896px от
  // старта) требует реальной прокрутки
  const scrollLeftOf = (): Promise<number> => band3.evaluate((el) => el.scrollLeft)
  expect(await scrollLeftOf(), 'старт урока 3: полоса не прокручена').toBe(0)
  await step(page, 8)
  await expect.poll(scrollLeftOf, 'автоскролл к активной пилюле жив (scrollLeft вырос после «Шагов»)').toBeGreaterThan(0)
  expect(pageErrors(), 'pageerror: смены шагов со скрытым скроллбаром').toEqual([])
})

test('20) урок 1 по прямой ссылке /lesson-1-line: h1 имени урока, первый «Шаг» — числа движка', async ({ page }) => {
  await page.goto('/lesson-1-line')
  await expect(page.locator('h1'), 'прямая ссылка-путь открывает урок 1 без регистрации (DOCS-04)').toHaveText(
    'Урок 1 · Прямая: y = 2x + 10',
  )
  expect(page.url(), 'валидный слаг каноничен — replaceState не срабатывает').toMatch(/\/lesson-1-line$/)
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 1')
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 2')
  const panel = await page.getByTestId('step-panel').textContent()
  // формула шага интерактивными символами (п.8); числа панели — в тултипах
  expect(panel, 'matvec: формула шага символами').toMatch(/z\s*=\s*W\s*·\s*x/)
  expect(panel).not.toContain('NaN')
  await page.getByTestId('step-panel').locator('[data-testid^="op-sym-"]').first().hover()
  await expect(page.getByTestId('number-hint'), 'пин ETALON_LESSON1_SAMPLE_1 (display-минус U+2212)').toContainText(
    formatKey(lesson1Out(0)),
  )
})

test('21) переключатель уроков (D-57): 3 пункта, текущий aria-checked; выбор урока 3 — pushState без перезагрузки', async ({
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
  await expect(page.getByTestId('loss-metric'), 'LOSS-метрика нового урока — «н/д»').toHaveText('LOSS н/д')
  expect(
    await page.evaluate(() => (window as unknown as { e2eSamePage?: boolean }).e2eSamePage === true),
    'страница та же — смена урока без reload (DOCS-04)',
  ).toBe(true)
})

test('22) смена урока = честный сброс (D-59): история сессии старого урока умирает', async ({ page }) => {
  await page.goto('/lesson-1-line')
  // данные истории урока 1: тихий прыжок «Следующая эпоха» → dot лосса
  await page.getByTestId('btn-epoch-next').click()
  await expect(page.getByTestId('loss-dot'), 'точка лосса завершённой эпохи').toHaveCount(1)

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
})

test('23) popstate: назад/вперёд браузером переключают уроки тем же кодовым путём (D-55)', async ({ page }) => {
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

test('24) клавиатурный приоритет: открытое меню глотает →; после Esc — → исполняет шаг', async ({ page }) => {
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

test('25) «Примеры» — только таблица (режимы D-60..D-63 разобраны; описание удалено UAT 2026-12-03 №4): таблица сразу, строки описания датасета нет', async ({
  page,
}) => {
  await page.goto('/lesson-1-line')
  const panel = page.getByTestId('samples-panel')
  await expect(panel).toBeVisible()
  // таблица видна сразу, без кликов (absence-гейт вкладок режимов — сводный тест 41)
  await expect(panel.getByTestId('sample-row'), 'таблица несёт датасет урока 1').toHaveCount(L1_SAMPLES)
  // колонки = переменные урока (UI-SPEC: L1 — x | y | ŷ; ✓ удалён — ревью 2026-12-15)
  await expect(panel.locator('thead th')).toHaveText(['x', 'y', 'ŷ'])
  // строки описания датасета под шапкой нет (замечание владельца
  // UAT 2026-12-03 №4: формула — в названии урока; бывшая мета-строка
  // datasetMeta (note) умерла вместе с полем контракта)
  await expect(panel, 'описания диапазона в карточке нет').not.toContainText('10 точек: x от −4 до 5')

  // спираль: та же карточка-таблица; описания генерации тоже нет
  await page.goto('/lesson-3-spiral')
  const spiralPanel = page.getByTestId('samples-panel')
  await expect(spiralPanel.getByTestId('sample-row')).toHaveCount(L3_SAMPLES)
  await expect(spiralPanel, 'описания генерации спирали в карточке нет').not.toContainText('спираль TF: r = i/n·5')
})

test('26) «График»: scatter-карточка рендерит датасет (9/50), оси с целыми тиками, классы pos/neg спирали; разделяющая плоскость под точками', async ({ page }) => {
  await page.goto('/lesson-2-plane')
  // scatter — отдельная карточка каркаса: видна сразу, без переключения режимов
  const scatter2 = page.getByTestId('samples-scatter')
  await expect(scatter2, 'scatter виден сразу (п.10)').toBeVisible()
  await expect(page.getByTestId('scatter-point'), 'счёт точек = датасет урока 2 (9)').toHaveCount(9)
  await expect(page.locator('.scatter-axis'), 'перекрестие x=0/y=0 (ноль в границах)').toHaveCount(2)
  await expect(page.locator('.scatter-tick'), 'тиковые подписи целых шагов').toHaveCount(10)
  await expect(page.locator('.scatter-tick').filter({ hasText: '0' }).first(), 'ноль тикуется').toBeVisible()
  // разделяющая плоскость (п.11): линия модели одного нейрона в плоскости x1/x2
  await expect(page.getByTestId('boundary-line'), 'линия w1·x1 + w2·x2 + b = 0 под точками').toBeVisible()
  await expect(scatter2, 'e2e-якорь перерисовки — version прогона').toHaveAttribute('data-boundary-version', '0')
  // канва от контейнера (UAT 2026-12-03 №1): не фикс 320px и умещается в
  // экран карточки без обрезки/скролла (viewBox-квадрат вписан целиком)
  await expect(scatter2, 'viewBox квадратной канвы сохранён').toHaveAttribute('viewBox', '0 0 320 320')
  const fit = await scatter2.evaluate((svg) => {
    const s = svg.getBoundingClientRect()
    const screen = svg.parentElement?.getBoundingClientRect()
    return { w: s.width, h: s.height, screenW: screen?.width ?? 0, screenH: screen?.height ?? 0 }
  })
  expect(fit.w, 'ширина канвы — от контейнера (не фикс 320)').toBeGreaterThan(320)
  expect(fit.w, 'канва не шире экрана карточки').toBeLessThanOrEqual(fit.screenW + 0.5)
  expect(fit.h, 'канва не выше экрана карточки (без обрезки/скролла)').toBeLessThanOrEqual(fit.screenH + 0.5)
  // baseline: кадр scatter урока 2 с линией плоскости (детерминизм растеризации)
  await page.screenshot({ path: 'e2e/screenshots/scatter-lesson2.png' })

  await page.goto('/lesson-3-spiral')
  const scatter3 = page.getByTestId('samples-scatter')
  await expect(scatter3).toBeVisible()
  await expect(page.getByTestId('scatter-point'), 'счёт точек = датасет спирали (50)').toHaveCount(L3_SAMPLES)
  await expect(page.locator('.scatter-axis'), 'обе оси нулей у спирали').toHaveCount(2)
  await expect(page.locator('.scatter-tick')).toHaveCount(10)
  // классы точек различаются (Okabe-Ito pos/neg по y; класс продублирован
  // атрибутом — не только цветом); скоуп на circle — тайлы boundary-grid
  // несут тот же атрибут (п.11)
  await expect(page.locator('circle[data-class="pos"]'), 'рукав pos — 25 точек').toHaveCount(25)
  await expect(page.locator('circle[data-class="neg"]'), 'рукав neg — 25 точек').toHaveCount(25)
  await expect(page.locator('circle[data-class="neutral"]'), 'нейтральных точек у спирали нет').toHaveCount(0)
  // coarse-сетка 24×24 под точками (п.11): тайлы с классом знака σ
  await expect(page.getByTestId('boundary-grid'), 'граница-сетка глубокой сети').toBeVisible()
  await expect(page.getByTestId('boundary-grid').locator('rect'), 'сетка GRID_N×GRID_N = 576 тайлов').toHaveCount(GRID_N * GRID_N)
  await expect(scatter3, 'aria-label канвы — константная строка (описание удалено UAT 2026-12-03 №4)').toHaveAttribute(
    'aria-label',
    'график датасета урока · разделяющая плоскость модели',
  )
  // baseline: кадр scatter (растеризация квадратной канвы/точек — доказательство
  // детерминизма двойных прогонов для нового вида)
  await page.screenshot({ path: 'e2e/screenshots/scatter-spiral.png' })
})

test('27) гало scatter и текущая строка таблицы — ОДИН пример: переезд по «Шаг», тултип точки; клик не выбирает (D-62)', async ({
  page,
}) => {
  await page.goto('/lesson-1-line')
  // scatter-карточка видна всегда — переключать режимы не нужно (п.10)
  await expect(page.getByTestId('samples-scatter')).toBeVisible()

  // гало стоит на точке текущего примера (пер-поинт ассерт конечного состояния)
  await expect(page.getByTestId('sample-scatter-halo')).toBeAttached()
  await expectScatterHaloOn(page, 0, 'пример 1')

  // живое ŷ/вердикт: пример 1 пройден (6 кликов) — ŷ = 1 против y = 2, MSE-вердикт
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
  await expect(hint, 'вердикта в тултипе нет (удалён — ревью 2026-12-15)').not.toContainText('✗')
  expect(await hint.evaluate((el) => el.closest('svg')), 'тултип в портале (не внутри SVG)').toBeNull()

  // таблица и scatter подсвечивают ОДИН пример — обе карточки видны всегда
  await expect(page.locator('[data-index="1"]'), 'текущая строка таблицы — пример 2').toHaveClass(/sample-row-current/)
  await expectScatterHaloOn(page, 1, 'scatter и таблица согласованы')

  // клик по точке НЕ выбирает пример (D-62 — forward-only): точка 7 (x = 2)
  // в верхней половине канвы — не под футером; индикатор не меняется
  const before = await page.getByTestId('step-indicator').textContent()
  await page.locator('circle.scatter-dot-hit').nth(6).click()
  await expect(page.getByTestId('step-indicator'), 'клик по точке — не навигация').toHaveText(before ?? '')
})

test('28) урок 2: MSE-числа первого сэмпла (ŷ = −3, L = 64) — тултип результата и LOSS-метрика; вердикт per-loss', async ({
  page,
}) => {
  await page.goto('/lesson-2-plane')
  const first = L2.samples[0]!
  // ожидаемые числа — из данных спека: ŷ = W·x + b, L = (ŷ − y)² (числа гейтов 04-02)
  const w1 = L2.startWeights.w1 as number[][]
  const yhat0 = first.x.reduce((acc, xi, i) => acc + w1[0]![i]! * xi, L2.startWeights.b1[0] as number)
  const loss0 = (yhat0 - first.y) ** 2
  expect([yhat0, loss0], 'константы апрува 04-01 Task 1: ŷ = −3, L = 64').toEqual([-3, 64])

  // LOSS-метрика до шагов — «н/д» (лосс-оп первого сэмпла ещё не исполнена)
  await expect(page.getByTestId('loss-metric')).toHaveText('LOSS н/д')

  // 2 клика (matvec, add): прогноз ŷ = z = 2·(−1) + 1·(−1) + 0 уже вычислен —
  // тултип символа результата формулы (п.8); identity-шага нет (D-64 п.4)
  await step(page, 2)
  const panel = page.getByTestId('step-panel')
  await expect(panel, 'панель add: формула шага символами').toContainText('ŷ = z + b')
  await panel.locator('[data-testid="op-sym-z"]').first().hover()
  await expect(page.getByTestId('number-hint'), 'тултип результата: прогноз ŷ = z').toContainText(formatKey(yhat0))
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('number-hint')).toBeHidden()

  // клик №3 = hop copy('ŷ') (ревью 2026-12-15): LOSS-метрика ещё «н/д» —
  // лосс исполняется молча в клике «∂» (клик №4)
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('loss-metric'), 'hop лосс не исполняет — LOSS ещё «н/д»').toHaveText('LOSS н/д')

  // клик №4 = «∂»: L = (−3 − (−11))² = 64 — LOSS-метрика шапки карточки
  // «Лосс» (последняя лосс-точка текущей эпохи, п.10)
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('loss-metric'), 'LOSS = 64 — то же число, что на лосс-чарте').toHaveText(
    `LOSS ${formatKey(loss0)}`,
  )

  // остаток сэмпла (приход, «+»-hop, веер, sgd): живое ŷ в таблице
  await step(page, L2_CLICKS - 4)
  await expect(page.locator('[data-index="0"]'), 'живое ŷ в таблице').toContainText(formatKey(yhat0))
})

test('29) урок 2: учебный момент нулевого входа — на (0, 0) веса не двигаются (∂L/∂W = 0)', async ({ page }) => {
  await page.goto('/lesson-2-plane')
  const zero = L2.samples[1]!
  expect(zero.x, 'второй сэмпл эпохи — нулевой вход').toEqual([0, 0])
  // сэмпл 1 полностью (9 кликов) + 6 кликов сэмпла 2: исполнен «+»-hop
  // (6-й клик сэмпла = биас-градиент; лосс молча в клике №4, канон 2026-12-18);
  // индикатор — номер следующего шага (7-й = веер)
  await step(page, L2_CLICKS + 6)
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 2 · шаг 7')
  const panel = page.getByTestId('step-panel')
  // биас-градиент — выход add-grad записи: цель-именованный символ ∂b1
  // («∂L/» из имён убран — блок 5.2 re-ревью 2026-12-15)
  await expect(panel, '6-й клик — биас-градиент («+»-hop)').toContainText('∂b1 = ∂z')
  const hint = page.getByTestId('number-hint')
  await panel.locator('[data-testid="op-sym-db1"]').first().hover()
  await expect(hint, 'биас всё же шагает (∂L/∂z ≠ 0)').toContainText(/∂L\/∂b\s*=\s*[-−](?!=)\d/)
  await page.keyboard.press('Escape')
  await expect(hint).toBeHidden()
  // клик №7 — веер (matvec-grad): нулевой вход ∂L/∂w₁ = ∂L/∂z · x₁ = ∂L/∂z · 0 —
  // формулы ПОСТРОЧНО (блок 5.2), обе заканчиваются входящим ∂z
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('step-indicator'), 'следующий шаг — приход (шаг 8)').toHaveText('Эпоха 1 · пример 2 · шаг 8')
  await expect(panel, '7-й клик — веер: строка 1 (канон «локальная · входящий»)').toContainText('∂w1,1 = x · ∂z')
  await expect(panel, '7-й клик — веер: строка 2 заканчивается входящим ∂z').toContainText('∂x = W · ∂z')
  const fanLines = panel.locator('[data-testid="step-formula-line"]')
  await expect(fanLines, 'два блочных элемента — по строке на формулу').toHaveCount(2)
  await panel.locator('[data-testid="op-sym-dw11"]').first().hover()
  await expect(hint, 'нулевой вход: ∂L/∂W = 0').toContainText('∂L/∂W = 0')
  await page.keyboard.press('Escape')
  await expect(hint).toBeHidden()
  await expect(panel, 'нарратив учебного момента').toContainText('оба входа нулевые')
})

test('30) спираль: тихий прыжок «Следующая эпоха» с середины сэмпла исполняет 1050 оп без NaN — сразу walkthrough эпохи 2', async ({
  page,
}) => {
  await page.goto('/lesson-3-spiral')
  expect([L3_SAMPLES, L3_OPS], 'объём эпохи спирали из спека (backward расщеплён — UAT №8)').toEqual([50, 21])
  // baseline: шаг 1 спирали — граф 70 узлов / 7 рамок (растеризация плотной сети)
  await page.getByTestId('btn-next').click()
  await page.screenshot({ path: 'e2e/screenshots/spiral-step-01.png' })
  await page.reload()
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 1')

  // с середины сэмпла (шаг 1): остаток эпохи исполнен тихо — сразу walkthrough
  // эпохи 2 (числа сценарного гейта 04-02 эпохи 1 — юниты 04-02)
  const boundaryVersionBefore = await page.getByTestId('samples-scatter').getAttribute('data-boundary-version')
  await page.getByTestId('btn-epoch-next').click()
  await expect(page.getByTestId('step-indicator'), 'сразу walkthrough эпохи 2').toHaveText('Эпоха 2 · пример 1 · шаг 1')
  await expect(page.getByTestId('epoch-summary'), 'экран эпохи не открывается').toHaveCount(0)
  // boundary-grid перерисован: version прогона вырос с тихим прыжком (п.11)
  const boundaryVersionAfter = await page.getByTestId('samples-scatter').getAttribute('data-boundary-version')
  expect(Number(boundaryVersionAfter), 'data-boundary-version вырос после FF эпохи').toBeGreaterThan(Number(boundaryVersionBefore))
  await expect(page.getByTestId('boundary-grid').locator('rect'), 'сетка на месте после перерисовки').toHaveCount(GRID_N * GRID_N)
  const body = await page.locator('body').textContent()
  expect(body, 'DOM-скан после 1050 оп: нигде нет не-числовых артефактов').not.toMatch(/NaN|Infinity|undefined/)
  await expect(page.getByTestId('loss-dot'), 'dot эпохи 1 на лосс-чарте — история непрерывна').toHaveCount(1)
})

test('31) спираль: видимый прогресс обучения — серия тихих прыжков (клик = эпоха): лосс падает в окне, dot по каждой эпохе', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await page.goto('/lesson-3-spiral')

  /** LOSS-метрика шапки «Лосса» → число (лосс последней лосс-точки прогона). */
  const lossMetricOf = async (): Promise<number> =>
    parseKey(((await page.getByTestId('loss-metric').textContent()) ?? '').replace(/^LOSS\s*/, ''))

  // эпоха 1 исполнена тихо → LOSS-метрика = lossAfter эпохи 1 (бесшовно —
  // экрана эпохи нет, ревью 2026-12-15)
  await page.getByTestId('btn-epoch-next').click()
  const firstLoss = await lossMetricOf()

  expect(firstLoss, 'лосс конца эпохи 1 — конечное положительное число').toBeGreaterThan(0)

  // окно сходимости: тихий прыжок = целая эпоха (границы бесшовны); гейт
  // 04-02 (loss ≤ 0.19 / acc ≥ 95% в окне 50–100) покрыт сценарными юнитами —
  // e2e проверяет ВИДИМЫЙ прогресс: лосс конца эпохи 50 ниже эпохи 1
  for (let e = 2; e <= 50; e++) await page.getByTestId('btn-epoch-next').click()
  const loss50 = await lossMetricOf()
  expect(loss50, `лосс конца эпохи 50 ниже эпохи 1 (${String(firstLoss)})`).toBeLessThan(firstLoss)
  // эпохи 51–100
  for (let e = 51; e <= 100; e++) await page.getByTestId('btn-epoch-next').click()
  const lastLoss = await lossMetricOf()
  expect(lastLoss, 'лосс конца эпохи ниже, чем в эпохе 1').toBeLessThan(firstLoss)
  await expect(page.getByTestId('step-indicator'), 'границы бесшовны: после 100 прыжков — эпоха 101, шаг 1').toHaveText(
    'Эпоха 101 · пример 1 · шаг 1',
  )
  await expect(page.getByTestId('loss-dot'), 'точка на графике — по каждой завершённой эпохе').toHaveCount(100)
  const [firstCy, lastCy] = await page.getByTestId('loss-dot').evaluateAll((els) => [
    Number(els[0]!.getAttribute('cy')),
    Number(els[els.length - 1]!.getAttribute('cy')),
  ])
  expect(lastCy, 'SVG-y растёт вниз: точка эпохи 100 ниже точки эпохи 1').toBeGreaterThan(firstCy)
  // разделяющая плоскость обученной сети (п.11): сетка на месте, знак σ меняется
  // по пространству — подложка двухцветная (у необученной — один класс всюду)
  await expect(page.getByTestId('boundary-grid').locator('rect'), 'сетка 24×24 после 100 эпох').toHaveCount(GRID_N * GRID_N)
  const tileClasses = await page
    .getByTestId('boundary-grid')
    .locator('rect')
    .evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute('data-class')))])
  expect(tileClasses.includes('pos') && tileClasses.includes('neg'), 'обученная сеть: подложка двухцветная').toBe(true)
})

test('32) спираль: scatter-гало текущего примера — карточка «График» видна всегда; тихие прыжки по сэмплам (D-62)', async ({
  page,
}) => {
  await page.goto('/lesson-3-spiral')
  await expect(page.getByTestId('samples-scatter')).toBeVisible()
  await expect(page.getByTestId('sample-scatter-halo')).toBeAttached()
  await expectScatterHaloOn(page, 0, 'пример 1')

  // тихие прыжки по примерам: текущий — последний (50-й), гало переехало
  for (let i = 0; i < L3_SAMPLES - 1; i++) await page.getByTestId('btn-sample-next').click()
  await expect(page.getByTestId('step-indicator')).toHaveText(`Эпоха 1 · пример ${String(L3_SAMPLES)} · шаг 1`)
  await expectScatterHaloOn(page, L3_SAMPLES - 1, 'после тихих прыжков — гало на последнем примере эпохи')
  // таблица и scatter подсвечивают один пример (обе карточки видны всегда)
  await expect(page.locator('[data-index="49"]'), 'текущая строка таблицы — пример 50').toHaveClass(/sample-row-current/)
})

test('33) спираль по прямой ссылке: шаги → reload → тот же детерминированный старт (DOCS-04/05)', async ({ page }) => {
  await page.goto('/lesson-3-spiral')
  await expect(page.locator('h1'), 'прямая ссылка открывает урок 3').toHaveText('Урок 3 · Спираль: два класса')
  expect(page.url(), 'валидный слаг каноничен').toMatch(/\/lesson-3-spiral$/)

  /** Срез прогона после первых трёх операций (панель операции + LOSS-метрика). */
  const snapshot = async (): Promise<string> => {
    await step(page, 3)
    await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 4')
    return `${await page.getByTestId('step-panel').textContent()}|${await page.getByTestId('loss-metric').textContent()}`
  }
  const before = await snapshot()
  expect(before).not.toMatch(/NaN|undefined/)

  // тихий прыжок: эпоха 1 исполнена, dot на чарте; reload = честный сброс
  await page.getByTestId('btn-epoch-next').click()
  await expect(page.getByTestId('loss-dot')).toHaveCount(1)
  await page.reload()
  await expect(page.getByTestId('step-indicator'), 'reload = честный сброс к первой операции').toHaveText(
    'Эпоха 1 · пример 1 · шаг 1',
  )
  await expect(page.getByTestId('epoch-summary'), 'прогон не переносится (DOCS-05)').toHaveCount(0)
  expect(page.url(), 'URL несёт только урок').toMatch(/\/lesson-3-spiral$/)
  expect(await snapshot(), 'тот же детерминированный старт: те же числа первых шагов').toBe(before)
})

test('34) публичные закладки: бывшие пути /neuron и /xor, невалидное и легаси-хэши клампятся к уроку 1 без 404 (T-04-17)', async ({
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
    // число первого шага — в тултипе символа формулы (п.8)
    await page.getByTestId('step-panel').locator('[data-testid^="op-sym-"]').first().hover()
    await expect(page.getByTestId('number-hint'), `${path}: первый шаг урока 1 — пин ETALON_LESSON1_SAMPLE_1`).toContainText(
      formatKey(lesson1Out(0)),
    )
  }

  // легаси-хэш с бывшими значениями сценария: формат умер, закладка жива
  for (const hash of ['#scenario=neuron', '#scenario=xor', '#scenario=bogus']) {
    const response = await page.goto(`/${hash}`)
    expect(response?.status(), `${hash}: 200 — экрана 404 нет`).toBe(200)
    expect(page.url(), `${hash}: хэш снят, URL — канонический путь урока 1`).toMatch(/\/lesson-1-line$/)
    await expect(page.locator('h1'), `${hash}: открыт урок 1`).toHaveText('Урок 1 · Прямая: y = 2x + 10')
  }
})

test('35) смена урока меню (WINDOWS #7): урок 1 → урок 3, шаги за пределами урока 1 — без pageerror; таблицы спирали во всех слоях', async ({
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

  // 9 «Шагов» цепочки — за пределами сэмпла урока 1; следующая операция —
  // дальше по цепочке спирали. Порядок ассертов: сначала проход с проверкой
  // pageerror — на протухших таблицах «Шаг» роняет корень React, и это и есть
  // доказательство краха
  await step(page, L1_CLICKS)
  await expect(band).toHaveAttribute('aria-label', `Лента шагов сэмпла: ${String(L1_CLICKS + 1)} из ${String(L3_CLICKS)}`)
  await page.getByTestId('btn-next').click()
  await settleFrames(page)
  expect(pageErrors(), 'pageerror: «Шаг» спирали после смены урока меню — таблицы страницы следуют за уроком').toEqual([])
  await expect(page.getByTestId('step-indicator')).toHaveText(`Эпоха 1 · пример 1 · шаг ${String(L1_CLICKS + 2)}`)
  await expect(band).toHaveAttribute('aria-label', `Лента шагов сэмпла: ${String(L1_CLICKS + 2)} из ${String(L3_CLICKS)}`)
  await expect(page.getByTestId('step-panel'), 'панель операции — объём спирали').toContainText(`шаг ${String(L1_CLICKS + 1)}/${String(L3_CLICKS)}`)

  // таблицы спирали: граф (62 узла / 7 рамок), заголовок канонической формы
  await expect(svg.locator('g[data-node]'), 'граф = граф спирали').toHaveCount(L3_NODES)
  await expect(svg.locator('g[data-frame]'), 'рамки спирали: 3 + 3 скрытых + выходной').toHaveCount(L3_FRAMES)
  await expect(page.getByTestId('diagram-slot').locator('h2'), 'заголовок графа — каноническая метка формы').toHaveText(
    'Граф вычислений 2-3-3-1',
  )
  await expect(svg).toHaveAttribute('aria-label', /^Граф вычислений 2-3-3-1:/)
  expect(pageErrors(), 'pageerror за весь сценарий').toEqual([])
})

test('36) назад браузером (popstate): таблицы следуют за уроком в обе стороны — шаги за пределами старого урока и возврат без pageerror', async ({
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
  // шаги за пределами цепочки урока 1 не роняют страницу
  await page.goBack()
  await expect(page.locator('h1')).toHaveText(L3.title)
  await step(page, L1_CLICKS + 1)
  await settleFrames(page)
  expect(pageErrors(), 'pageerror: «назад» на спираль + 7 «Шагов»').toEqual([])
  await expect(page.getByTestId('step-indicator')).toHaveText(`Эпоха 1 · пример 1 · шаг ${String(L1_CLICKS + 2)}`)
  await expect(svg.locator('g[data-node]'), 'граф = граф спирали').toHaveCount(L3_NODES)
  await expect(svg.locator('g[data-frame]')).toHaveCount(L3_FRAMES)

  // ещё раз «назад» → урок 1: граф урока 1 (11 узлов, 2 рамки), 6 кликов
  await page.goBack()
  await expect(page.locator('h1')).toHaveText(L1.title)
  await expect(svg.locator('g[data-node]'), 'граф = граф урока 1').toHaveCount(L1_NODES)
  await expect(svg.locator('g[data-frame]'), 'рамка урока 1 одна').toHaveCount(L1_FRAMES)
  await step(page, L1_CLICKS)
  await settleFrames(page)
  expect(pageErrors(), 'pageerror: возврат на урок 1 кнопкой «назад» + 5 «Шагов»').toEqual([])
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 2 · шаг 1')
  await expect(page.getByTestId('diagram-slot').locator('h2'), 'заголовок графа — каноническая метка формы').toHaveText(
    'Граф вычислений 1-1-1',
  )
  expect(pageErrors(), 'pageerror за весь сценарий').toEqual([])
})

test('37) дестрой по ключу урока (04-08): зум и коллапс рамки — локальное состояние поддерева; смена урока его сбрасывает (D-59)', async ({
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

test('38) канонизация адреса (WINDOWS #8): query и хэш снимаются на валидном пути — URL несёт только урок (DOCS-04)', async ({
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

test('39) интерактивная формула (WINDOWS #6 + п.8; блоки 5.1/5.2 re-ревью 2026-12-15): hover ŷ-входа mse-grad (значение + градиент), результата ∂ŷ (подстановка + итог, aria), ∂b1 add-grad и ∂w1,1 matvec-grad (формулы подстановки) и W sgd-шага (число после update, changed-акцент); формулы построчно + строка подстановки из записи под каждой; identity-записей нет (D-64 п.4)', async ({
  page,
}) => {
  await page.goto('/lesson-1-line')
  const hint = page.getByTestId('number-hint')
  const formula = page.getByTestId('hint-formula')
  const panel = page.getByTestId('step-panel')
  // привязка литералов к эталон-константам сэмпла 1 (x = −4 → y = 2):
  // ŷ = эталон[1] (add), L = эталон[2] (mse), ∂L/∂ŷ = эталон[3],
  // ∂L/∂b = эталон[4] (add-grad), ∂L/∂W = эталон[5] (matvec-grad),
  // sgd «после» = эталон[6]
  const db = (ETALON_LESSON1_SAMPLE_1[4]!.outputs as number[])[0]!
  const dW = (ETALON_LESSON1_SAMPLE_1[5]!.outputs as number[][])[0]![0]!
  const dx = (ETALON_LESSON1_SAMPLE_1[5]!.grads!['∂L/∂x'] as number[])[0]!
  const sgdBefore = (ETALON_LESSON1_SAMPLE_1[6]!.outputs as number[])[0]!
  expect([
    lesson1Out(1),
    L1.samples[0]!.y,
    lesson1Out(2),
    lesson1Out(3),
    db,
    L1.samples[0]!.x[0],
    dW,
    lesson1SgdAfter(),
  ]).toEqual([1, 2, 1, -2, -2, -4, 8, 0.84])

  /** Hover символа формулы панели (op-sym-<ascii>) → тултип; затем уход. */
  const hoverSymbol = async (ascii: string): Promise<void> => {
    await page.getByTestId(`op-sym-${ascii}`).first().hover()
    await expect(hint, `op-sym-${ascii}: тултип символа`).toBeVisible()
  }
  /** Строка подстановки шага: видима, текст = расшифровка из записи (5.1). */
  const expectSubstitution = async (expected: string): Promise<void> => {
    const line = panel.locator('[data-testid="substitution-line"]')
    await expect(line.first(), 'строка подстановки видима следующей за формулой строкой (блок 5.1)').toBeVisible()
    await expect(line.first()).toHaveText(expected)
  }

  // клик №4 — mse-grad (лосс-шаг — клик №3, UAT №7): ŷ — вход записи
  // (∂L/∂ŷ) несёт значение ŷ = 1 и градиент ∂L/∂ŷ = −2 (тултип без формулы:
  // ŷ — вход, не выход)
  await step(page, L1_GRAD_CLICK)
  await hoverSymbol('yhat')
  await expect(hint).toContainText(`ŷ = ${formatKey(lesson1Out(1))}`)
  await expect(hint, 'градиент входа — пин эталона (∂L/∂ŷ = −2)').toContainText(
    `∂L/∂ŷ = ${formatKey(lesson1Out(3))}`,
  )
  await page.keyboard.press('Escape')
  await expect(hint).toBeHidden()
  // строка подстановки — числа записи (эталон-константы, display-минус)
  await expectSubstitution(`∂ŷ = 2 · (${formatKey(lesson1Out(1))} − ${formatKey(L1.samples[0]!.y)}) = ${formatKey(lesson1Out(3))}`)

  // результат формулы (∂ŷ) — подстановка чисел + итог (п.8, aria-контракт;
  // ascii-контракт моста нотации: «∂ŷ» → dyhat, план 4.1-15)
  await hoverSymbol('dyhat')
  await expect(page.getByTestId('op-sym-dyhat').first(), 'результат — aria «подстановка и итог»').toHaveAttribute(
    'aria-label',
    'результат — подстановка и итог',
  )
  await expect(formula, 'подстановка 2(ŷ − y) с числами записи').toHaveText('2·(ŷ[0] − y[0]) = 2·(1 − 2) = −2')
  await page.keyboard.press('Escape')
  await expect(hint).toBeHidden()

  // клик №5 — hop прихода ∂ŷ (движок молчит — формула шага-источника та же,
  // подстановка — из записи опы-источника);
  // клик №6 — add-grad (биас-шаг, ревью 2026-12-15): символ ∂b1 → формула-лист,
  // называющая восходящий градиент (∂L/∂b = ∂L/∂z = −2)
  await page.getByTestId('btn-next').click()
  await expectSubstitution(`∂ŷ = 2 · (${formatKey(lesson1Out(1))} − ${formatKey(L1.samples[0]!.y)}) = ${formatKey(lesson1Out(3))}`)
  await page.getByTestId('btn-next').click()
  await hoverSymbol('db1')
  await expect(hint).toContainText(`∂L/∂b = ${formatKey(db)}`)
  await expect(formula, 'лист add-grad: формула называет вход ∂L/∂z').toHaveText('∂L/∂b[0] = ∂L/∂z[0] = −2')
  await page.keyboard.press('Escape')
  await expect(hint).toBeHidden()
  await expectSubstitution(`∂b1 = ${formatKey(db)} = ${formatKey(db)}`)

  // клик №7 — matvec-grad (веер): символ ∂w1,1 → формула с подстановкой;
  // ПОСТРОЧНОСТЬ (блок 5.2): две строки формулы, подстановка под каждой,
  // обе заканчиваются входящим ∂z (канон «локальная · входящий»)
  await page.getByTestId('btn-next').click()
  const fanLines = panel.locator('[data-testid="step-formula-line"]')
  await expect(fanLines, 'веер — ровно две строки формулы').toHaveCount(2)
  await expect(fanLines.nth(0)).toContainText('∂w1,1 = x · ∂z')
  await expect(fanLines.nth(1)).toContainText('∂x = W · ∂z')
  await expect(fanLines.nth(0).locator('[data-testid="substitution-line"]')).toHaveText(
    `∂w1,1 = ${formatKey(L1.samples[0]!.x[0])} · ${formatKey(db)} = ${formatKey(dW)}`,
  )
  await expect(fanLines.nth(1).locator('[data-testid="substitution-line"]')).toHaveText(
    `∂x = W · ${formatKey(db)} = ${formatKey(dx)}`,
  )
  await hoverSymbol('dw11')
  await expect(hint).toContainText(`∂L/∂W = ${formatKey(dW)}`)
  await expect(formula).toHaveText('∂L/∂z[0]·x[0] = −2·−4 = 8')
  await page.keyboard.press('Escape')
  await expect(hint).toBeHidden()

  // клик №8 — приход ∂w₁,₁/∂x (hop — формула шага-источника та же,
  // подстановка — из записи опы-источника); клик №9 — sgd: символ W — число
  // ПОСЛЕ update (номер шага ленты) — пин эталона (пара «до → после» 1 → 0.84);
  // изменившийся символ формулы несёт .value-changed (акцент перенесён с строк
  // параметров на формулу, п.8); строка подстановки sgd — та же пара
  // «до → после» (блок 5.1)
  await page.getByTestId('btn-next').click()
  await expect(panel, '8-й клик — приход: формулы веера повторены шагом-источником').toContainText('∂w1,1 = x · ∂z')
  await page.getByTestId('btn-next').click()
  await hoverSymbol('W')
  await expect(hint, 'результат sgd — значение после update (пин эталона[6])').toContainText(formatKey(lesson1SgdAfter()))
  await page.keyboard.press('Escape')
  await expect(hint).toBeHidden()
  // RHS W (второе вхождение) — снапшот входа «до» = 1: выбор статьи по
  // вхождению, строка подстановки и кнопки согласованы (ревью CodeRabbit PR #5)
  await page.getByTestId('op-sym-W').nth(1).hover()
  await expect(hint, 'RHS W — «до» из записи (по вхождению)').toContainText(formatKey(sgdBefore))
  await page.keyboard.press('Escape')
  await expect(hint).toBeHidden()
  await expectSubstitution(
    `W = ${formatKey(sgdBefore)} − ${formatKey(L1.lr)} · ${formatKey(dW)} = ${formatKey(lesson1SgdAfter())}`,
  )
  await expect(page.getByTestId('op-sym-W').first(), 'изменившийся символ sgd — tertiary-тинт (.value-changed)').toHaveClass(
    /value-changed/,
  )
  await expect(page.getByTestId('op-sym-eta'), 'η не менялась — без акцента').not.toHaveClass(/value-changed/)
})

test('40) разделяющая плоскость (4.1-06, п.11): линия движется с «Шагом» и тихим прыжком — data-boundary-version растёт, концы конечны', async ({
  page,
}) => {
  await page.goto('/lesson-1-line')
  const scatter = page.getByTestId('samples-scatter')
  await expect(page.getByTestId('boundary-line'), 'линия ŷ = w·x + b видна сразу (стартовые веса прогона)').toBeVisible()
  await expect(scatter, 'e2e-якорь перерисовки — version прогона').toHaveAttribute('data-boundary-version', '0')

  /** Концы линии как числа (NaN у attr → Number() = NaN → ассерт конечности). */
  const lineEnds = (): Promise<number[]> =>
    page
      .getByTestId('boundary-line')
      .evaluate((el) => ['x1', 'y1', 'x2', 'y2'].map((a) => Number(el.getAttribute(a))))

  const beforeEnds = await lineEnds()
  for (const [i, v] of beforeEnds.entries()) {
    expect(Number.isFinite(v), `конец ${String(i)} линии — конечное число с первого кадра`).toBe(true)
  }
  // сэмпл 1 (9 кликов цепочки = walk 7 оп): sgd сдвинул веса — линия перерисована
  await step(page, L1_CLICKS)
  await expect(scatter, 'version растёт с шагами').toHaveAttribute('data-boundary-version', String(L1_CLICKS))
  const afterSteps = await lineEnds()
  expect(afterSteps, 'линия движется с «Шагом» (координаты по весам после sgd)').not.toEqual(beforeEnds)
  // тихий прыжок «Следующая эпоха»: FF остатка — геометрия по весам после
  // эпохи (точная геометрия — юнит-гейт boundaryPlane.test.ts (г))
  await page.getByTestId('btn-epoch-next').click()
  const versionAfterFF = Number(await scatter.getAttribute('data-boundary-version'))
  expect(versionAfterFF, 'version вырос с тихим прыжком эпохи').toBeGreaterThan(L1_CLICKS)
  const afterFF = await lineEnds()
  expect(afterFF, 'линия перерисована по весам после эпохи').not.toEqual(afterSteps)
  for (const [i, v] of afterFF.entries()) {
    expect(Number.isFinite(v), `после FF конец ${String(i)} — число, не NaN`).toBe(true)
  }

  // урок 2: линия w1·x1 + w2·x2 + b = 0, version растёт с шагами
  await page.goto('/lesson-2-plane')
  await expect(page.getByTestId('boundary-line'), 'линия одного нейрона в плоскости x1/x2').toBeVisible()
  await expect(page.getByTestId('samples-scatter')).toHaveAttribute('data-boundary-version', '0')
  await step(page, 2)
  await expect(page.getByTestId('samples-scatter'), 'data-boundary-version растёт с шагами').toHaveAttribute(
    'data-boundary-version',
    '2',
  )
})

test('41) сводный гейт каркаса и селекторной гигиены (4.1-07; сетка UAT 2026-12-03 №2/№3): умершие селекторы — absence, нотация η без «LR», граф/панель одним треком, ряд на всю ширину, стабильная высота над графом, ∂ под узлом, лекционные кадры', async ({
  page,
}) => {
  await page.goto('/lesson-1-line')

  // Селекторная гигиена (D-64 п.1/7/10): зоны формулы-хребта, звеньевого
  // слоя, «Результ» и режимов «Примеров» — единый absence-гейт одним тестом
  // (гнейты планов 02/05 собраны здесь; живые зоны проверяются позитивно)
  await expect(page.locator('[data-testid="formula-strip"]'), 'формула-хребет удалён (п.1)').toHaveCount(0)
  await expect(
    page.locator('[data-testid^="formula-sym-"]'),
    'символов формулы-строки нет — формула шага живёт в панели (op-sym, п.8)',
  ).toHaveCount(0)
  await expect(page.getByTestId('link-panel'), 'панели звена нет (п.1)').toHaveCount(0)
  await expect(page.getByTestId('link-history'), 'истории звена нет (п.1, UX-06 инвалидирован D-64)').toHaveCount(0)
  await expect(page.getByTestId('link-value'), 'звеньевых чисел нет').toHaveCount(0)
  await expect(page.getByTestId('link-sparkline'), 'звеньевых спарклайнов нет').toHaveCount(0)
  await expect(page.getByTestId('result-zone'), 'зоны «Результат» нет (п.10)').toHaveCount(0)
  await expect(page.getByTestId('result-verdict'), 'вердикта-зоны нет (вердикт — в таблице «Примеров», п.10)').toHaveCount(0)
  await expect(page.getByTestId('btn-epoch'), 'fast-forward «Запустить эпоху» ушёл из UI (btn-epoch-next жив, п.7)').toHaveCount(0)
  await expect(page.getByTestId('samples-modes'), 'режимов «Примеров» нет (п.10)').toHaveCount(0)
  await expect(page.getByTestId('samples-formula'), 'панели формулы режимов нет').toHaveCount(0)
  await expect(
    page.getByTestId('history-zone'),
    'ряда-обёртки нет (UAT 2026-12-03 №3: три карточки — прямые ячейки main)',
  ).toHaveCount(0)
  // живые зоны на месте: футер-контролы и лекционный icon-toggle (п.7)
  await expect(page.getByTestId('btn-reset')).toBeVisible()
  await expect(page.getByTestId('btn-sample-next')).toBeVisible()
  await expect(page.getByTestId('btn-epoch-next')).toBeVisible()
  await expect(page.getByTestId('toggle-lecture')).toBeVisible()
  // Футер после ревью владельца 2026-12-18 (блок 6.3, суперседит «под
  // кнопкой» плана 16): фазный бейдж — САМЫЙ ПЕРВЫЙ элемент левого края
  // (вторая перевозка: шапка → рядом с «Шагом» 4.1-09 → левый край),
  // Kbd-чипы ВНУТРИ кнопок СПРАВА от текста (паттерн «← к шагу Esc»),
  // отступ контролов от границы футера, лекция — высота кнопок (единый ряд
  // одной высоты). Цикл 4 (блок 3 приёмки цикла 19–23, 2026-12-18:
  // «слишком большой по высоте, оставить в том же виде, что был до фазы
  // 4.1»): бейдж — компактная пилюля естественной высоты (h-10 40px снят,
  // .phase-badge padding 2px 8px), self-center — по вертикали ряда
  await expect(page.locator('header [data-testid="phase-badge"]'), 'бейдж фазы не в шапке (№5)').toHaveCount(0)
  const footerBox = await page.locator('footer').evaluate((el) => el.getBoundingClientRect().height)
  expect(footerBox, 'высота футера — по высоте кнопки + паддинги (48px на xl, ответ владельца п.5 2026-12-18)').toBeCloseTo(48, 0)
  const footerLayout = await page.locator('footer').evaluate((footer) => {
    const badge = footer.querySelector('[data-testid="phase-badge"]')
    const indicator = footer.querySelector('[data-testid="step-indicator"]')
    const next = footer.querySelector('[data-testid="btn-next"]')
    const lecture = footer.querySelector('[data-testid="toggle-lecture"]')
    if (badge === null || indicator === null || next === null || lecture === null) {
      throw new Error('футер: не найдены бейдж/индикатор/кнопки')
    }
    const fb = footer.getBoundingClientRect()
    const bb = badge.getBoundingClientRect()
    const ib = indicator.getBoundingClientRect()
    const nb = next.getBoundingClientRect()
    const label = next.querySelector('span')
    const labelBox = label?.getBoundingClientRect() ?? null
    const chip = next.querySelector('kbd')
    const kb = chip?.getBoundingClientRect() ?? null
    const lb = lecture.getBoundingClientRect()
    const group = next.closest('[role="group"]')
    const gb = group?.getBoundingClientRect() ?? null
    return {
      badgeFirst: footer.firstElementChild === badge,
      badgeLeftOfIndicator: bb.left < ib.left,
      badgeHeight: bb.height,
      badgeCenterVsRow: Math.abs((bb.top + bb.bottom) / 2 - (ib.top + ib.bottom) / 2),
      kbdInsideButton: chip !== null,
      kbdRightOfLabel: labelBox !== null && kb !== null && labelBox.right <= kb.left,
      lectureHeightEqualsButtons: Math.abs(lb.height - nb.height) <= 0.5,
      groupTopGap: gb === null ? -1 : gb.top - fb.top,
      groupBottomGap: gb === null ? -1 : fb.bottom - gb.bottom,
    }
  })
  expect(footerLayout.badgeFirst, 'бейдж фазы — самый первый элемент футера (блок 6.3)').toBe(true)
  expect(footerLayout.badgeLeftOfIndicator, 'бейдж — левый край, левее индикатора позиции').toBe(true)
  // Компактная высота бейджа (цикл 4, блок 3 приёмки 2026-12-18): h-10
  // (40px, высота ряда кнопок, 4.1-16) снят — пилюля контентной высоты
  // (.phase-badge padding 2px 8px + ui-label 12px × 1.2); факт прогона
  // 18.39px — пин ±0.5px (прецедент фикс-величин 4.1-21/22); self-center
  // держит пилюлю на центральной линии ряда (факт 1.5px — допуск 3px)
  expect(footerLayout.badgeHeight, 'бейдж — компактная пилюля естественной высоты (h-10 снят, цикл 4; факт 18.4px)').toBeCloseTo(18.39, 0)
  expect(footerLayout.badgeCenterVsRow, 'бейдж — по вертикали ряда футера (self-center, цикл 4)').toBeLessThanOrEqual(3)
  expect(footerLayout.kbdInsideButton, 'Kbd-чип — ВНУТРИ кнопки (6.3 ревью 2026-12-18)').toBe(true)
  expect(footerLayout.kbdRightOfLabel, 'чип клавиши — СПРАВА от лейбла (rect-гейт)').toBe(true)
  expect(footerLayout.lectureHeightEqualsButtons, 'лекция — та же высота, что кнопки контролов (блок 6.3)').toBe(true)
  expect(footerLayout.groupTopGap, 'отступ контролов от верхней границы футера').toBeGreaterThanOrEqual(2)
  expect(footerLayout.groupBottomGap, 'отступ контролов от нижней границы футера (не сливаются с краем)').toBeGreaterThanOrEqual(2)

  // Каркас (UAT 2026-12-03 №2/№3): плоская сетка main — 12 колонок × 2 трека
  // (grid-template-rows: minmax(0,1fr) auto). (а) граф и панель — ячейки
  // одной строки: top/height идентичны (общий grid-трек, ручных высот нет),
  // left различаются; (б) три карточки нижнего трека — прямые ячейки на всю
  // ширину (по xl 4): top идентичны, высота ряда xl:h-[300px], левый край «Примеров»
  // — вертикаль панели, левый край «Лосса» — край контента main, ширина
  // каждой = треть трека (контент main минус два межколонных зазора)
  const rowTitles = ['Лосс по сэмплам', 'График', 'Примеры']
  for (const text of rowTitles) {
    await expect(
      page.locator('main h2', { hasText: text }),
      `карточка «${text}» — прямая ячейка main (без ряда-обёртки)`,
    ).toHaveCount(1)
  }
  const grid = await page.locator('main').evaluate((main) => {
    const rectOf = (el: Element): { top: number; left: number; width: number; height: number } => {
      const r = el.getBoundingClientRect()
      return { top: r.top, left: r.left, width: r.width, height: r.height }
    }
    const cardOf = (title: string): Element => {
      const h2 = [...main.querySelectorAll('h2')].find((el) => el.textContent?.includes(title))
      if (h2 === undefined) throw new Error(`карточка «${title}» не найдена`)
      const card = h2.closest('[data-slot="card"]')
      if (card === null) throw new Error(`карточка «${title}» вне kit Card`)
      return card
    }
    const style = getComputedStyle(main)
    const mainRect = rectOf(main)
    const padL = parseFloat(style.paddingLeft)
    const padR = parseFloat(style.paddingRight)
    const gap = parseFloat(style.columnGap)
    return {
      contentLeft: mainRect.left + padL,
      trackWidth: mainRect.width - padL - padR - 2 * gap,
      diagram: rectOf(main.querySelector('[data-testid="diagram-slot"]')!),
      panel: rectOf(main.querySelector('section[aria-label="Панель шага"]')!),
      loss: rectOf(cardOf('Лосс по сэмплам')),
      chart: rectOf(cardOf('График')),
      samples: rectOf(cardOf('Примеры')),
    }
  })
  // (а) выравнивание граф/панель общим треком (допуск 0.5px)
  expect(grid.diagram.top, 'граф и панель — один top (общий трек ряда)').toBeCloseTo(grid.panel.top, 0)
  expect(grid.diagram.height, 'граф и панель — одна высота (общий трек ряда)').toBeCloseTo(grid.panel.height, 0)
  expect(grid.diagram.left, 'левые края граф/панель различаются (8+4, не стек)').not.toBeCloseTo(grid.panel.left, 0)
  // (б) нижний трек — три карточки на всю ширину (допуск 0.5px)
  const rowCards = [
    ['Лосс', grid.loss],
    ['График', grid.chart],
    ['Примеры', grid.samples],
  ] as const
  for (const [name, box] of rowCards) {
    expect(box.top, `карточка «${name}» в одной строке с соседними`).toBeCloseTo(grid.loss.top, 0)
    expect(box.height, `карточка «${name}» — фиксированная высота ряда xl:h-[300px] (±0.5px, прецедент 4.1-08)`).toBeGreaterThanOrEqual(299.5)
    expect(box.height, `карточка «${name}» — не выше ряда xl:h-[300px]`).toBeLessThanOrEqual(300.5)
    expect(box.width, `карточка «${name}» — треть трека нижнего ряда`).toBeCloseTo(grid.trackWidth / 3, 0)
  }
  expect(grid.samples.left, 'левый край «Примеров» — вертикаль панели').toBeCloseTo(grid.panel.left, 0)
  expect(grid.loss.left, 'левый край «Лосса» — левый край контента main').toBeCloseTo(grid.contentLeft, 0)

  // Таблица «Примеров» (блоки 8.1/8.2 re-ревью 2026-12-15, план 4.1-17):
  // нижней обводки ячеек нет; колонная сетка — ячейки одной колонки на
  // одной вертикали во всех строках (±0.5px, прецедент 4.1-08)
  const samplesGrid = await page.locator('[data-testid="samples-panel"]').evaluate((panel) => {
    const td = panel.querySelector('.samples-table tbody td')
    const rows = [...panel.querySelectorAll('.samples-table tbody tr')]
    const lefts = (tr: Element): number[] => [...tr.querySelectorAll('td')].map((c) => c.getBoundingClientRect().left)
    return {
      tdBorderBottom: td === null ? '' : getComputedStyle(td).borderBottomWidth,
      rowA: lefts(rows[0]!),
      rowB: lefts(rows[4]!),
    }
  })
  expect(samplesGrid.tdBorderBottom, 'обводки снизу ячеек нет (блок 8.1)').toBe('0px')
  expect(samplesGrid.rowA.length, 'урок 1: колонки x|y|ŷ').toBe(3)
  for (const [col, a] of samplesGrid.rowA.entries()) {
    expect(
      Math.abs(a - samplesGrid.rowB[col]!),
      `колонка ${String(col)}: ячейки строк 1 и 5 на одной вертикали ±0.5px (блок 8.2)`,
    ).toBeLessThanOrEqual(0.5)
  }

  // Высота зоны над графом стабильна (п.9): габариты граф-карточки до
  // появления чисел и после (значения над узлами + градиенты под) —
  // идентичны; единственный допустимый сдвиг top — контент ЛЕНТЫ шагов
  // (значения в пилюлях появляются с первым шагом), не зона графа.
  // Фикс-высота пилюль (блок 2.1 re-ревью 2026-12-15): offsetHeight пилюли
  // ДО первого значения и ПОСЛЕ идентичны ±0px (детерминированная функция
  // структуры — фикс-высота .step-pill), высота полосы не меняется вовсе
  const bandHeight = (): Promise<number> => page.locator('.step-nav').evaluate((el) => el.getBoundingClientRect().height)
  const cardRect = (): Promise<{ width: number; height: number; top: number }> =>
    page.getByTestId('diagram-slot').evaluate((el) => {
      const r = el.getBoundingClientRect()
      return { width: r.width, height: r.height, top: r.top }
    })
  const pillHeight = (): Promise<number> =>
    page.locator('.step-pill[data-step="1"]').evaluate((el) => (el as HTMLElement).offsetHeight)
  const [rectBefore, bandBefore, pillBefore] = [await cardRect(), await bandHeight(), await pillHeight()]
  await page.getByTestId('btn-next').click()
  const [rectAfter, bandAfter, pillAfter] = [await cardRect(), await bandHeight(), await pillHeight()]
  expect(pillAfter, 'фикс-высота пилюли: появление первого значения не меняет высоту ±0px (блок 2.1)').toBe(pillBefore)
  expect(bandAfter, 'полоса ленты — одна фиксированная строка: высота не зависит от содержимого').toBe(bandBefore)
  expect(rectAfter.height, 'высота граф-карточки не прыгнула от появления значений').toBe(rectBefore.height)
  expect(rectAfter.width, 'ширина граф-карточки не прыгнула').toBe(rectBefore.width)
  expect(
    rectAfter.top - rectBefore.top,
    'сдвиг граф-карточки — ровно дельта высоты ленты (значения на графе ничего не двигают, п.9)',
  ).toBeCloseTo(bandAfter - bandBefore, 3)

  // клики 2–8 = add + hop + «∂» (лосс молча) + приход + «+»-hop + веер +
  // приход W/x: градиенты под узлами (п.2) — bbox «∂L/∂·» ниже bbox квадрата
  // параметра
  await page.getByTestId('btn-next').click()
  await page.getByTestId('btn-next').click()
  await page.getByTestId('btn-next').click()
  await page.getByTestId('btn-next').click()
  await page.getByTestId('btn-next').click()
  await page.getByTestId('btn-next').click()
  await page.getByTestId('btn-next').click()
  const gradOffset = await page
    .locator('g[data-node="W[0]"]')
    .evaluate((g) => {
      const box = g.querySelector('.g-node-box')
      const grad = g.querySelector('[data-testid="node-grad"]')
      if (box === null || grad === null) return null
      return grad.getBoundingClientRect().top - box.getBoundingClientRect().bottom
    })
  expect(gradOffset, 'градиент ∂L/∂W отрисован под квадратом веса').not.toBeNull()
  expect(gradOffset!, 'зазор «узел → ∂ под ним» неотрицателен (п.2)').toBeGreaterThanOrEqual(0)

  // клик 9 = sgd: нотация η (п.6) — формула шага несёт η, «LR» нет во всём DOM
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('step-panel'), 'sgd-формула несёт η').toContainText('η')
  const body = await page.locator('body').textContent()
  expect(body, 'нотация η: метки LR нет нигде на экране (п.6)').not.toMatch(/\bLR\b/)

  // лекционный кадр baseline (возвращён — deferred #3): walkthrough в
  // лекционном режиме
  await page.getByTestId('toggle-lecture').click()
  await expect(page.getByTestId('toggle-lecture')).toHaveAttribute('aria-pressed', 'true')
  await page.screenshot({ path: 'e2e/screenshots/op-05.lecture.png' })

  // Непрерывность лосс-истории (п.7): тихий прыжок эпохи даёт dot; «Следующий
  // пример» из середины сэмпла эпохи 2 продолжает линию, dot сохраняется
  await page.getByTestId('btn-epoch-next').click()
  await expect(page.getByTestId('loss-dot'), 'dot эпохи 1 после тихого прыжка').toHaveCount(1)
  await page.getByTestId('btn-next').click()
  await page.getByTestId('btn-next').click()
  await page.getByTestId('btn-sample-next').click()
  await expect(page.getByTestId('loss-line'), 'лосс-линия эпохи 2 продолжилась точкой сэмпла 1').not.toHaveAttribute('points', '')
  await expect(page.getByTestId('loss-dot'), 'dot эпохи 1 пережил тихий прыжок по сэмплу').toHaveCount(1)

  // reset = перезапуск прогона, история сессии жива (D-26): dot и разделитель
  // прогонов на месте, позиция — с чистого листа
  await page.getByTestId('btn-reset').click()
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 1')
  await expect(page.getByTestId('loss-dot'), 'reset сохраняет loss-dot').toHaveCount(1)
  await expect(page.getByTestId('run-dividers').locator('line'), 'reset сохраняет run-dividers').toHaveCount(1)

  // второй лекционный кадр: граница эпохи бесшовна (ревью 2026-12-15) —
  // завершение эпохи 1 в лекционном режиме: панель на update, LOSS = lossAfter
  for (let i = 0; i < L1_SAMPLES - 1; i++) await page.getByTestId('btn-sample-next').click()
  await step(page, L1_CLICKS)
  await expect(page.getByTestId('epoch-summary'), 'экрана эпохи нет — граница бесшовна').toHaveCount(0)
  await expect(page.getByTestId('loss-metric'), 'LOSS-метрика несёт lossAfter эпохи').toHaveText(/^LOSS [-−\d.]+/)
  // Полилиния непрерывна (блок 7.2 re-ревью 2026-12-15, план 4.1-17): точки
  // завершённых эпох — вершины единственной polyline «loss-line» (линия не
  // рвётся на стыке эпох и не исчезает после прыжка); пины loss-dot живы
  const dotCount = await page.getByTestId('loss-dot').count()
  expect(dotCount, 'сессия несёт точки завершённых эпох').toBeGreaterThanOrEqual(2)
  const dotCoords = await page.getByTestId('loss-dot').evaluateAll((dots) =>
    dots.map((d) => `${d.getAttribute('cx')},${d.getAttribute('cy')}`),
  )
  const vertices = ((await page.getByTestId('loss-line').getAttribute('points')) ?? '').split(' ')
  expect(vertices.length, 'полилиния несёт вершины всей лосс-истории').toBeGreaterThanOrEqual(dotCount)
  for (const [k, c] of dotCoords.entries()) {
    expect(vertices, `точка эпохи ${String(k + 1)} — вершина непрерывной полилинии (линия не рвётся)`).toContain(c)
  }
  // Доскролл к активной строке (блок 8.3 re-ревью 2026-12-15, план 4.1-17):
  // граница эпохи вернула current к примеру 1 — лента доскроллила вверх,
  // активная строка в видимой области скроллера карточки (rect-ассерт
  // конечного состояния; смена состояния — без pageerror)
  const scrollErrors = trackPageErrors(page)
  await expect(async () => {
    const visible = await page.locator('[data-testid="samples-panel"]').evaluate((panel) => {
      const scroller = panel.querySelector('.overflow-auto')
      const row = panel.querySelector('.sample-row-current')
      if (scroller === null || row === null) return false
      const s = scroller.getBoundingClientRect()
      const r = row.getBoundingClientRect()
      return r.top >= s.top - 0.5 && r.bottom <= s.bottom + 0.5
    })
    expect(visible, 'активная строка (пример 1) видима после доскролла на границе эпохи').toBe(true)
  }).toPass({ timeout: 5_000 })
  expect(scrollErrors(), 'доскролл границы эпохи — без pageerror').toEqual([])
  await page.screenshot({ path: 'e2e/screenshots/epoch-end.lecture.png' })

  // Доскролл вперёд (8.3 — сценарий владельца): «Следующий пример» до конца
  // эпохи — активная строка (последняя) доскроллила в видимую область.
  // Панель стоит на завершённом сэмпле эпохи 2 — первый клик бесшовно
  // стартует эпоху 3 (nextSampleStart), дальнейшие — тихие прыжки по сэмплам
  for (let i = 0; i < L1_SAMPLES; i++) await page.getByTestId('btn-sample-next').click()
  await expect(page.locator('[data-testid="samples-panel"] .sample-row-current'), 'current — последний пример').toHaveAttribute('data-index', String(L1_SAMPLES - 1))
  await expect(async () => {
    const visible = await page.locator('[data-testid="samples-panel"]').evaluate((panel) => {
      const scroller = panel.querySelector('.overflow-auto')
      const row = panel.querySelector('.sample-row-current')
      if (scroller === null || row === null) return false
      const s = scroller.getBoundingClientRect()
      const r = row.getBoundingClientRect()
      return r.top >= s.top - 0.5 && r.bottom <= s.bottom + 0.5
    })
    expect(visible, 'активная строка (последний пример) видима после доскролла вперёд').toBe(true)
  }).toPass({ timeout: 5_000 })
  expect(scrollErrors(), 'доскролл вперёд — без pageerror').toEqual([])
})

test('42) клавиши контролов футера (№6): N — следующий пример (на последнем сэмпле → эпоха N+1), E — следующая эпоха, R — сброс, L — лекция; Ctrl/Cmd-комбо прогона не двигают (T-4.1-03)', async ({
  page,
}) => {
  await page.goto('/lesson-1-line')
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 1 · шаг 1')
  // модификатор-guard (T-4.1-03): Cmd/Ctrl+N — браузерные шорткаты, прогон не двигается
  await page.keyboard.press('Control+n')
  await expect(page.getByTestId('step-indicator'), 'Ctrl+N — не клавиша прогона').toHaveText('Эпоха 1 · пример 1 · шаг 1')
  await page.keyboard.press('Meta+n')
  await expect(page.getByTestId('step-indicator'), 'Cmd+N — не клавиша прогона').toHaveText('Эпоха 1 · пример 1 · шаг 1')
  // N — тот же метод фасада, что клик «Следующий пример»: первая опа примера 2
  await page.keyboard.press('n')
  await expect(page.getByTestId('step-indicator'), 'N — тихий прыжок к примеру 2').toHaveText('Эпоха 1 · пример 2 · шаг 1')
  // E — тихий прыжок «Следующая эпоха»: сразу walkthrough эпохи 2 (экрана нет)
  await page.keyboard.press('e')
  await expect(page.getByTestId('step-indicator'), 'E — следующая эпоха').toHaveText('Эпоха 2 · пример 1 · шаг 1')
  await expect(page.getByTestId('epoch-summary'), 'E — тихий прыжок, экран эпохи не открыт').toHaveCount(0)
  // N на последнем сэмпле (№9): границы продолжают прогон — эпоха 3 пример 1
  for (let i = 0; i < L1_SAMPLES - 1; i++) await page.getByTestId('btn-sample-next').click()
  await expect(page.getByTestId('step-indicator')).toHaveText(`Эпоха 2 · пример ${String(L1_SAMPLES)} · шаг 1`)
  await page.keyboard.press('n')
  await expect(page.getByTestId('step-indicator'), 'N на последнем сэмпле → первый пример эпохи 3').toHaveText(
    'Эпоха 3 · пример 1 · шаг 1',
  )
  // R — сброс: перезапуск прогона с чистого листа (позиция шаг 1)
  await page.keyboard.press('r')
  await expect(page.getByTestId('step-indicator'), 'R — сброс к шагу 1').toHaveText('Эпоха 1 · пример 1 · шаг 1')
  // L — лекционный режим: тот же toggle, что клик (aria-pressed)
  await page.keyboard.press('l')
  await expect(page.getByTestId('toggle-lecture'), 'L включает лекционный режим').toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('l')
  await expect(page.getByTestId('toggle-lecture'), 'повторная L выключает').toHaveAttribute('aria-pressed', 'false')
})

test('43) drill-ownership (план 4.1-20; блок 2.2 ревью 2026-12-18 + ответы владельца п.3): кликабельно всё — всегда (стартовый экран), «н/д»-разбор до исполнения, исторические числа собственного шага, константа y, параметр W «до → после»; «Число не найдено…» и «точного значения» нет', async ({
  page,
}) => {
  const pageErrors = trackPageErrors(page)
  await page.goto('/lesson-1-line')
  const startW = (L1.startWeights.w1 as number[][])[0]![0]!
  const sgdBefore = (ETALON_LESSON1_SAMPLE_1[ETALON_LESSON1_SAMPLE_1.length - 1]!.outputs as number[])[0]!
  const dW = (ETALON_LESSON1_SAMPLE_1[ETALON_LESSON1_SAMPLE_1.length - 2]!.outputs as number[][])[0]![0]!

  // (а) СТАРТОВЫЙ ЭКРАН ДО ПЕРВОГО ШАГА: кликабельно всё — всегда (ответ
  // владельца 3: «некликабельно ничего» — баг). Клик «·» → полный разбор из
  // спека со значением «н/д», формулы собственного шага (s1)
  await page.locator('g[data-node="op:matvec"] .diag-hit').click()
  await expect(page.getByTestId('drill-panel')).toBeVisible()
  await expect(page.getByTestId('drill-heading'), 'до исполнения — значение «н/д»').toContainText('н/д')
  await expect(page.getByTestId('drill-formula'), 'формулы собственного шага — из спека').toHaveText('z = W · x')
  await expect(page.getByTestId('drill-substitution'), 'структура подстановки с «н/д» вместо операндов').toHaveText(
    'z = н/д · н/д = н/д',
  )
  await expect(page.getByTestId('drill-panel'), 'ошибки «Число не найдено…» нет (ветка удалена)').not.toContainText(
    'Число не найдено',
  )

  // клик y — константа активного сэмпла: значение всегда известно, формулы нет
  await page.locator('g[data-node="y"] .diag-hit').click()
  await expect(page.getByTestId('drill-heading'), 'y = 2 — константа сэмпла (данные спека)').toHaveText(
    `y = ${formatKey(L1.samples[0]!.y)}`,
  )
  await expect(page.getByTestId('drill-formula'), 'константа — без формулы').toHaveCount(0)

  // (б) ИСТОРИЧЕСКИЕ ЧИСЛА СОБСТВЕННОГО ШАГА: шаг 1 («·»), 5 шагов вперёд —
  // клик «·» на ДАЛЬНЕМ шаге показывает −4 и «z = W · x» (пин эталона —
  // symptom-fix «клик * на дальнем шаге показывает 1»)
  await page.keyboard.press('Escape')
  await page.getByTestId('btn-next').click()
  await step(page, 4)
  await expect(page.getByTestId('step-indicator'), 'дальний шаг — 6-й (5 кликов)').toHaveText('Эпоха 1 · пример 1 · шаг 6')
  await page.locator('g[data-node="op:matvec"] .diag-hit').click()
  await expect(page.getByTestId('drill-heading'), 'историческое число «·» — z = −4 (эталон)').toHaveText(
    `z = ${formatKey(lesson1Out(0))}`,
  )
  await expect(page.getByTestId('drill-formula')).toHaveText('z = W · x')
  await expect(page.getByTestId('drill-substitution'), 'подстановка — из замороженной записи «·»').toHaveText(
    `z = ${formatKey(startW)} · ${formatKey(L1.samples[0]!.x[0]!)} = ${formatKey(lesson1Out(0))}`,
  )
  await expect(page.getByTestId('drill-exact'), 'точного значения в основной ветке нет (значение в заголовке)').toHaveCount(0)

  // (в) ПАРАМЕТР W ДО UPDATE: живое стартовое значение + формула update,
  // подстановка — структура с «н/д» (операнды не исполнены)
  await page.locator('g[data-node="W[0]"] .diag-hit').click()
  await expect(page.getByTestId('drill-heading'), 'значение — живой движок (стартовый вес)').toHaveText(
    `W = ${formatKey(startW)}`,
  )
  await expect(page.getByTestId('drill-formula'), 'формула update-шага всегда').toHaveText('W = W − η · ∂w1,1')
  await expect(page.getByTestId('drill-substitution'), 'до update — операнды «н/д»').toHaveText('W = н/д − н/д · н/д = н/д')

  // (г) ПОСЛЕ UPDATE (клик №9 — граница сэмпла бесшовна, панель на update):
  // подстановка «до → после» от замороженной записи update, значение живое
  await page.keyboard.press('Escape')
  await step(page, 4) // 5 → 9 кликов: sgd, граница сэмпла бесшовна
  await expect(page.getByTestId('step-indicator')).toHaveText('Эпоха 1 · пример 2 · шаг 1')
  await page.locator('g[data-node="W[0]"] .diag-hit').click()
  await expect(page.getByTestId('drill-heading'), 'после update — живое значение (sgd «после» из эталона)').toHaveText(
    `W = ${formatKey(lesson1SgdAfter())}`,
  )
  await expect(page.getByTestId('drill-formula')).toHaveText('W = W − η · ∂w1,1')
  await expect(page.getByTestId('drill-substitution'), 'подстановка «до → после» — из записи update').toHaveText(
    `W = ${formatKey(sgdBefore)} − ${formatKey(L1.lr)} · ${formatKey(dW)} = ${formatKey(lesson1SgdAfter())}`,
  )
  await expect(page.getByTestId('drill-panel')).not.toContainText('Число не найдено')
  await expect(page.getByTestId('drill-exact'), 'drill-exact в основной ветке нет (терминальная ∂L/∂x — вне гейта)').toHaveCount(0)

  expect(pageErrors(), 'drill-сценарии — без pageerror').toEqual([])
})

test('44) таблица «Примеров» — колонный грид (план 4.1-22; блок 8.2 ревью 2026-12-18): колонки равны ±0.5px, ширины стабильны при появлении ŷ (±0px), выравнивание всех ячеек ЕДИНОобразно left (цикл 4, блок 4 — смешанное выравнивание невозможно), 1024px — 4 колонки без горскролла, узкое окно — горскролл есть; hover ячейки — kit-тултип полного числа, нативного title нет (политика владельца п.4)', async ({
  page,
}) => {
  /** Ширины rect всех элементов локатора — один замер (прецедент 4.1-08/16). */
  const widthsOf = (locator: Locator): Promise<number[]> =>
    locator.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width))
  /** Равенство ширин с допуском rect-гейта (±0.5px). */
  const expectEqualWidths = (widths: number[], label: string): void => {
    expect(Math.max(...widths) - Math.min(...widths), label).toBeLessThanOrEqual(0.5)
  }
  /** computed text-align всех элементов локатора — один замер (getComputedStyle). */
  const alignsOf = (locator: Locator): Promise<string[]> =>
    locator.evaluateAll((els) => els.map((el) => getComputedStyle(el).textAlign))
  /** Гейт класса «смешанное выравнивание» (цикл 4, блок 4): ВСЕ значения = 'left' —
   *  единообразие + конкретное значение (возврат к right/центру исключён по построению). */
  const expectUniformLeft = (aligns: string[], label: string): void => {
    expect(aligns.length > 0 && aligns.every((a) => a === 'left'), label).toBe(true)
  }

  // (а) РАВЕНСТВО КОЛОНОК (требование 1): th и td первой строки одной
  // ширины ±0.5px — fixed layout делит поровну без влияния содержимого
  await page.goto('/lesson-2-plane')
  const panel = page.getByTestId('samples-panel')
  await expect(panel).toBeVisible()
  // ожидаемый ŷ первого сэмпла — из данных спека (паттерн теста 28): ŷ = −3
  const first = L2.samples[0]!
  const w1 = L2.startWeights.w1 as number[][]
  const yhat0 = first.x.reduce((acc, xi, i) => acc + w1[0]![i]! * xi, L2.startWeights.b1[0] as number)

  const th = panel.locator('thead th')
  await expect(th, 'урок 2: 4 колонки (x₁|x₂|z|ŷ)').toHaveCount(4)
  expectEqualWidths(await widthsOf(th), 'требование 1: th одной ширины ±0.5px (fixed-grid)')
  expectEqualWidths(await widthsOf(panel.locator('[data-index="0"] td')), 'требование 1: td первой строки одной ширины ±0.5px')

  // (е) ЕДИНООБРАЗИЕ ВЫРАВНИВАНИЯ (gap-цикл 4, блок 4 приёмки 2026-12-18 —
  // вердикт «не ok»: «x шире чем y и ŷ, у всех должна быть одинаковая
  // ширина» + требование владельца «сверься при проверке на e2e тесте»).
  // Диагноз: DOM-ширины колонок РАВНЫ (±0.04px — fixed layout работает),
  // неровность ВИДИМАЯ — смешанное выравнивание (первый/последний столбец
  // влево, средние вправо) при отсутствии вертикальных границ кластеризует
  // числа (y и ŷ слипаются на общей границе, x висит у левого края).
  // Выбор владельца — ВСЕ ВЛЕВО (центр отклонён — formatKey переменной
  // разрядности: «0», «−4.000», e-нотация). Computed text-align ВСЕХ th и
  // td первой строки = 'left' на трёх уроках ниже — класс ошибки
  // «смешанное выравнивание» и возврат к right невозможны по построению
  expectUniformLeft(
    [...(await alignsOf(th)), ...(await alignsOf(panel.locator('[data-index="0"] td')))],
    'блок 4 цикла 4: text-align всех th и td первой строки (урок 2) = left',
  )

  // (б) СТАБИЛЬНОСТЬ LAYOUT (требование 6, «колонка ŷ не дышит»): ширины ДО
  // первого ŷ и ПОСЛЕ прохода сэмпла (появился rec.yhat) идентичны ±0px —
  // детерминированная функция структуры; замер в одном тесте до/после кликов
  const beforeTh = await widthsOf(th)
  const beforeTd = await widthsOf(panel.locator('[data-index="0"] td'))
  const pageErrors = trackPageErrors(page)
  await step(page, L2_CLICKS)
  await settleFrames(page)
  await expect(
    panel.locator('[data-index="0"] td').last(),
    'ŷ первого примера появился (rec.yhat записан на границе сэмпла)',
  ).toContainText(formatKey(yhat0))
  expect(pageErrors(), 'проход сэмпла — без pageerror').toEqual([])
  expect(await widthsOf(th), 'требование 6: ширины th после ŷ — те же ±0px (не «дышат»)').toEqual(beforeTh)
  expect(await widthsOf(panel.locator('[data-index="0"] td')), 'требование 6: ширины td после ŷ — те же ±0px').toEqual(beforeTd)

  // (д) HOVER ЯЧЕЙКИ — ПОЛНОЕ ЧИСЛО ЧЕРЕЗ KIT TOOLTIP (требование 2, hover,
  // политика владельца п.4: kit Tooltip — единственный вариант, NumberHint):
  // x/y — значения сэмпла из спека, ŷ — по записи (rec.yhat)
  const hint = page.getByTestId('number-hint')
  await panel.locator('[data-index="0"] td').nth(0).hover()
  await expect(hint, 'тултип x₁ — полное число из спека').toHaveText(`x1 = ${formatKey(first.x[0]!)}`)
  await page.keyboard.press('Escape')
  await expect(hint).toBeHidden()
  await panel.locator('[data-index="0"] td').nth(2).hover()
  await expect(hint, 'тултип цели z — полное число из спека').toHaveText(`z = ${formatKey(first.y)}`)
  await page.keyboard.press('Escape')
  await expect(hint).toBeHidden()
  await panel.locator('[data-index="0"] td').last().hover()
  await expect(hint, 'тултип ŷ — число движка (rec.yhat)').toHaveText(`ŷ = ${formatKey(yhat0)}`)
  await page.keyboard.press('Escape')
  await expect(hint).toBeHidden()

  // absence (политика п.4): нативного title на ячейках/шапке нет
  await expect(panel.locator('td[title], th[title]'), 'нативного title нет (kit Tooltip — единственный hover)').toHaveCount(0)

  // (а) равенство при другом числе колонок: урок 1 — 3 (x|y|ŷ)
  await page.goto('/lesson-1-line')
  const th1 = page.getByTestId('samples-panel').locator('thead th')
  await expect(th1, 'урок 1: 3 колонки').toHaveCount(3)
  expectEqualWidths(await widthsOf(th1), 'требование 1: th урока 1 (3 колонки) одной ширины ±0.5px')
  // (е) единообразие выравнивания — урок 1: все = 'left' (см. диагноз выше)
  expectUniformLeft(
    [
      ...(await alignsOf(th1)),
      ...(await alignsOf(page.getByTestId('samples-panel').locator('[data-index="0"] td'))),
    ],
    'блок 4 цикла 4: text-align всех th и td первой строки (урок 1) = left',
  )

  // (в)/(г) ПЕРЕПОЛНЕНИЕ — спираль (4 колонки): при 1024px таблица видна
  // целиком без горскролла (требование 5), в узком окне — горскролл есть
  // (требование 4); settleFrames после каждой смены вьюпорта
  await page.goto('/lesson-3-spiral')
  const spiralTh = page.getByTestId('samples-panel').locator('thead th')
  await expect(spiralTh, 'спираль: 4 колонки (x₁|x₂|y|ŷ)').toHaveCount(4)
  expectEqualWidths(await widthsOf(spiralTh), 'требование 1: th спирали (4 колонки) одной ширины ±0.5px')
  // (е) единообразие выравнивания — спираль: все = 'left' (см. диагноз выше)
  expectUniformLeft(
    [
      ...(await alignsOf(spiralTh)),
      ...(await alignsOf(page.getByTestId('samples-panel').locator('[data-index="0"] td'))),
    ],
    'блок 4 цикла 4: text-align всех th и td первой строки (спираль) = left',
  )
  const wrap = page.getByTestId('samples-panel').locator('.samples-table-wrap')
  await page.setViewportSize({ width: 1024, height: 800 })
  await settleFrames(page)
  const fit = await wrap.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }))
  expect(fit.scroll, 'требование 5 (1024px): таблица не шире контейнера — горскролла нет').toBeLessThanOrEqual(fit.client)
  const wrapRight = await wrap.evaluate((el) => el.getBoundingClientRect().right)
  const rights = await spiralTh.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().right))
  expect(Math.max(...rights), 'требование 5 (1024px): все 4 колонки видны целиком').toBeLessThanOrEqual(wrapRight + 0.5)
  await page.setViewportSize({ width: 320, height: 800 })
  await settleFrames(page)
  const overflow = await wrap.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }))
  expect(overflow.scroll, 'требование 4 (узкое окно): min-width колонок не влезает — горскролл есть').toBeGreaterThan(overflow.client)
})

test('45) спираль: приходы backward — числом своим шагом, веер-приходы без станций (s22/s27 — tanh чистый, s23/s28 — горит и считает), рёбра до выделенного (циклы 4–5, ревью владельца 2026-12-18, план 4.1-28)', async ({
  page,
}) => {
  const pageErrors = trackPageErrors(page)
  const svg = page.getByTestId('architecture-diagram')
  await page.goto('/lesson-3-spiral')
  const gradUnder = (id: string): Locator => svg.locator(`g[data-node="${id}"] [data-testid="node-grad"]`)
  /** Подсветка (класс .active) узла шага — lit-класс группы. */
  const litOn = (id: string): Locator => svg.locator(`g[data-node="${id}"].active`)
  /** Активные (анимируемые) рёбра шага. */
  const activeEdges = (): Locator => svg.locator('g[data-edge].active')

  // s19 (приход ∂z3): после sigmoid-grad (18 кликов) ∂z3 ЕЩЁ не на вертикали
  // (вычисляющая опа не показывает число — канон «на станции, куда пришла
  // волна»); клик s19 — ∂z3,1 под z3
  await step(page, 18)
  await expect(page.getByTestId('step-indicator'), '18 кликов — шаг 19 (sigmoid-grad исполнен)').toHaveText(
    'Эпоха 1 · пример 1 · шаг 19',
  )
  await expect(gradUnder('z3'), 'до s19: ∂z3 не на вертикали (не на шаге вычисляющей опы)').toHaveCount(0)
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('step-indicator'), 's19 — шаг 20').toHaveText('Эпоха 1 · пример 1 · шаг 20')
  await expect(gradUnder('z3'), 's19: ∂z3,1 под вертикалью z3').toBeVisible()

  // веер cycle 6 (план 4.1-30 — вердикт владельца «на спирале только *»):
  // s20 «+»3-grad — горит только «+»3, b3 чист (без подсветки и ∂);
  // клик s21 — веер = «·»+b3: оба горят, ∂b3 под b3, рёбра «·»→«+» и b→«+»
  // (зеркало s7 урока 1 — L1-веер пинен test 13, без регрессии)
  // клик s20 «+»3-grad
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('step-indicator'), '20 кликов — шаг 21 (s20 исполнен)').toHaveText(
    'Эпоха 1 · пример 1 · шаг 21',
  )
  await expect(litOn('op:add3'), 's20: горит только «+»3').toBeVisible()
  await expect(litOn('b3[0]'), 's20: b3 без подсветки до веера').toHaveCount(0)
  await expect(gradUnder('b3[0]'), 's20: ∂b3 не показан до веера').toHaveCount(0)
  // клик s21 веер L3
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('step-indicator'), '21 клик — шаг 22 (s21 исполнен)').toHaveText(
    'Эпоха 1 · пример 1 · шаг 22',
  )
  await expect(litOn('op:matvec3'), 's21: «·»3 горит').toBeVisible()
  await expect(litOn('b3[0]'), 's21: b3 горит — веер = «·»+b (канон cycle 6)').toBeVisible()
  await expect(gradUnder('b3[0]'), 's21: ∂b3 под b3').toBeVisible()
  await expect(svg.locator('g[data-edge="op:matvec3->op:add3"].active'), 's21: ребро «·»3→«+»3').toHaveCount(1)
  await expect(svg.locator('g[data-edge="b3[0]->op:add3"].active'), 's21: ребро b3→«+»3').toHaveCount(1)
  await expect(activeEdges(), 's21: анимация = 2 ребра веера (до выделенного)').toHaveCount(2)
  // клик s22 приход L3 (план 4.1-28): станции tanh2 чистые, ∂W3/∂a2 видны,
  // анимация — 6 веерных рёбер до W3/a2
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('step-indicator'), '22 клика — шаг 23 (s22 — приход L3 исполнен)').toHaveText(
    'Эпоха 1 · пример 1 · шаг 23',
  )
  for (const station of ['op:tanh2[0]', 'op:tanh2[1]', 'op:tanh2[2]']) {
    await expect(litOn(station), `s22: ${station} без подсветки`).toHaveCount(0)
    await expect(gradUnder(station), `s22: ${station} без посчитанного ∂`).toHaveCount(0)
  }
  await expect(gradUnder('W3[0]'), 's22: ∂W3 под весом виден').toBeVisible()
  await expect(gradUnder('a2[2]'), 's22: ∂a2 под a2-вертикалью виден').toBeVisible()
  for (const edge of ['a2[0]->op:matvec3', 'W3[1]->op:matvec3', 'a2[2]->op:matvec3']) {
    await expect(svg.locator(`g[data-edge="${edge}"].active`), `s22: веерное ребро ${edge} анимируется`).toHaveCount(1)
  }
  await expect(activeEdges(), 's22: анимация = 6 веерных рёбер (до выделенного)').toHaveCount(6)
  // s23 (tanh2-grad): станции горят и считают
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('step-indicator'), 's23 — шаг 24').toHaveText('Эпоха 1 · пример 1 · шаг 24')
  await expect(litOn('op:tanh2[1]'), 's23: станция tanh2 горит').toBeVisible()
  await expect(gradUnder('op:tanh2[1]'), 's23: ∂a2 посчитан на станции — её шаг').toBeVisible()
  await expect(activeEdges(), 's23: анимация = рёбра tanh2→a2 (конец на lit tanh2)').toHaveCount(3)

  // s24 (приход ∂z2): сейчас 23 клика (s23 исполнен) — ∂z2 ещё не на вертикали;
  // клик s24 — ∂z2 под z2
  await expect(gradUnder('z2[1]'), 'до s24: ∂z2 не на вертикали (tanh2-grad ∂z2 не считает)').toHaveCount(0)
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('step-indicator'), 's24 — шаг 25').toHaveText('Эпоха 1 · пример 1 · шаг 25')
  await expect(gradUnder('z2[1]'), 's24: ∂z2 под вертикалью z2').toBeVisible()

  // веер-приход L2 — зеркало L3: на s27 станции tanh1 чистые, ∂W2/∂a1 видны;
  // s28 — станции горят и считают
  await step(page, 3) // 24 → 27 кликов: s25 «+»2-grad, s26 веер L2, s27 приход L2
  await expect(page.getByTestId('step-indicator'), '27 кликов — шаг 28 (s27 — приход L2 исполнен)').toHaveText(
    'Эпоха 1 · пример 1 · шаг 28',
  )
  for (const station of ['op:tanh1[0]', 'op:tanh1[1]', 'op:tanh1[2]']) {
    await expect(litOn(station), `s27: ${station} без подсветки`).toHaveCount(0)
    await expect(gradUnder(station), `s27: ${station} без посчитанного ∂`).toHaveCount(0)
  }
  await expect(gradUnder('W2[4]'), 's27: ∂W2 под весом виден').toBeVisible()
  await expect(gradUnder('a1[1]'), 's27: ∂a1 под a1-вертикалью виден').toBeVisible()
  await expect(activeEdges(), 's27: анимация = 18 веерных рёбер W2/a1 (dense W2: W×3+a1×3 на «·»; до выделенного)').toHaveCount(18)
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('step-indicator'), 's28 — шаг 29').toHaveText('Эпоха 1 · пример 1 · шаг 29')
  await expect(litOn('op:tanh1[1]'), 's28: станция tanh1 горит').toBeVisible()
  await expect(gradUnder('op:tanh1[1]'), 's28: ∂a1 посчитан на станции — её шаг').toBeVisible()
  await expect(activeEdges(), 's28: анимация = рёбра tanh1→a1 (конец на lit tanh1)').toHaveCount(3)

  // s29 (приход ∂z1): сейчас 28 кликов (s28 исполнен) — ∂z1 ещё не на вертикали;
  // клик s29 — ∂z1 под z1
  await expect(gradUnder('z1[2]'), 'до s29: ∂z1 не на вертикали (tanh1-grad ∂z1 не считает)').toHaveCount(0)
  await page.getByTestId('btn-next').click()
  await expect(page.getByTestId('step-indicator'), 's29 — шаг 30').toHaveText('Эпоха 1 · пример 1 · шаг 30')
  await expect(gradUnder('z1[2]'), 's29: ∂z1 под вертикалью z1').toBeVisible()
  expect(pageErrors(), 'приходы ∂z — без pageerror').toEqual([])
})
