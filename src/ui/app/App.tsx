import { run, swapLesson } from '../../run/run'
import { useRunSlice } from '../../run/useRunSlice'
import { netShapeOf, type ScenarioModel } from '../../run/scenario'
import { canonicalRedirect, parsePath } from '../../run/url'
import { formatKey } from '../../format'
import { useEffect } from 'react'
import { MotionConfig } from 'motion/react'
import { useLocation, Router } from 'wouter'
import { ComputationGraph } from '../graph/ComputationGraph'
import { ExamplesPanel } from '../dataset/ExamplesPanel'
import { LossChart } from '../epoch/LossChart'
import { ScatterView } from '../dataset/ScatterView'
import { Card, CardAction, CardHeader, CardTitle } from '../kit'
import { NumberDrilldown } from '../numbers/NumberDrilldown'
import { OperationPanel } from '../operation/OperationPanel'
import { FooterControls, PhaseBadge } from '../stepper/FooterControls'
import { StepperBand } from '../stepper/StepperBand'
import { LessonMenu } from './LessonMenu'
import { ScenarioProvider } from '../scenario/ScenarioProvider'

/**
 * Воркбенч walkthrough (4.1, D-64 п.7/10; каркас main — ревизия владельца
 * UAT 2026-12-03 №2/№3, суперсеет схему «8+4» из D-64 п.10): шапка = h1 +
 * LessonMenu (бейдж фазы переехал в футер — UAT 2026-12-03 №5, левый край —
 * блок 6.3 re-ревью 2026-12-15; контролы прогона в футере с 4.1-05) → горизонтальная лента шагов (первая зона под шапкой) → main —
 * ПЛОСКАЯ сетка xl 12 колонок × 2 трека (grid-template-rows:
 * minmax(0,1fr) auto) без колонки-обёртки: верхний резиновый трек = карточка
 * «Граф вычислений» (xl 8; зум, канва, скролл) + секция «Панель шага»
 * (xl 4; операция / drill-down / экран эпохи) — выравнивание по вертикали
 * гарантирует ОБЩИЙ grid-трек (top/height ячеек идентичны, ручных высот и
 * синхронизации нет); нижний трек (auto) = три карточки по xl 4 на ВСЮ
 * ширину, высота ряда фиксированная (xl:h-[300px] — середина диапазона
 * ~288–320px блока 6.1 re-ревью 2026-12-15; ряд выше в ущерб высоте графа,
 * граф остаётся flex-1-резиновым; ТОЧНАЯ ЦИФРА утверждается владельцем на
 * UAT-приёмке — открытое подтверждение (в) re-ревью 2026-12-15,
 * корректировка = правка одной константы; внутренний скролл):
 * «Лосс по сэмплам» (CardAction — LOSS-метрика прогона) | «График»
 * (scatter-канва датасета) | «Примеры» (таблица); левый край «Примеров» —
 * на вертикали панели, левый край «Лосса» — на краю контента main.
 * md — 2 колонки, mobile — стек по DOM-порядку ячеек: граф → панель →
 * лосс → график → примеры. Футер измеримой высоты (xl:h-[48px] — высота
 * кнопки контролов 40px (kit min-h-10) + вертикальные паддинги; ответ
 * владельца п.5 2026-12-18: «уменьшаем на высоту чипа. Ориентируйся по
 * высоте кнопки» — суперседит 72px под колонку «кнопка + чип под ней»
 * плана 16, чип с ревью 2026-12-18 внутри кнопки; корректировка = правка
 * одной константы): слева
 * фазный бейдж — САМЫЙ ПЕРВЫЙ элемент (блок 6.3 re-ревью 2026-12-15),
 * затем индикатор позиции, справа FooterControls; Kbd-чипы — ВНУТРИ
 * кнопок справа от текста (ревью владельца 2026-12-18), hotkeys-строка
 * удалена. ФУТЕР ВНЕ КЛЮЧА
 * (фикс ревью плана 05): индикатор и контролы читают только useRunSlice/
 * фасад run — useScenario футеру не нужен, поэтому <footer> — сибил
 * keyed-поддерева урока: смена урока размонтирует поддерево, футер не
 * перемонтируется (фокус/нажатия контролов переживают смену).
 *
 * «Результат» удалён (п.10): LR/тренд/вердикт зоны умерли — LOSS-метрика
 * в шапке «Лосса», вердикты — в таблице «Примеров» (тот же предикат
 * per-loss движка). Режимы «Примеров» разобраны (D-60..D-63): ScatterView —
 * отдельная карточка, ExamplesPanel — только таблица.
 *
 * Корень обёрнут в <Router> wouter@3.13.0 — библиотека локации (D-56):
 * hook-подписки/навигация строятся на ней (04-04); init-канонизация URL —
 * наша синхронная до первого рендера (wouter читает уже канонический URL).
 *
 * Поддерево урока (04-08, решение владельца) живёт под ScenarioProvider с
 * КЛЮЧОМ УРОКА: спек провайдер получает из прогона, таблицы урока держит как
 * memo по спеку. Смена урока меню или кнопками браузера = новый прогон =
 * другой ключ → React размонтирует старое поддерево: таблицы и локальное
 * состояние урока (зум/коллапс графа, hover) уничтожаются стандартным
 * дестроем — семантика reload (D-59). Шапка с LessonMenu вне ключа и не
 * перемонтируется — фокус после выбора пункта возвращается на тот же триггер
 * (клавиатурная доступность); футер — тоже вне ключа (см. выше).
 *
 * URL (R3/D-55): путь /lesson-N-slug несёт только урок; корень, невалидное,
 * бывшие пути, ЛЮБОЙ хэш и query-string заменяются каноническим путём урока
 * через history.replaceState до первого рендера (роутинг — wouter@3.13.0
 * как библиотека локации; контракт и кламп — наш модуль url.ts).
 */

/** Семантика осей scatter-карточки «График» — per-урок из спека (RU-first):
 *  входы по размерности сэмпла, цель — datasetMeta.target (bce — классы). */
const scatterAxesLabel = (spec: ScenarioModel): string => {
  const twoInputs = (spec.samples[0]?.x.length ?? 1) > 1
  const target = spec.loss.kind === 'bce' ? 'классы' : (spec.datasetMeta?.target ?? 'y')
  return twoInputs ? `оси: x₁, x₂ → ${target}` : `оси: x → ${target}`
}

// URL-канонизация (R3/D-55): pathname + search + hash читаются при старте —
// модуль исполняется раньше createRoot; неканонический адрес (корень,
// невалидное и бывшие пути, ЛЮБОЙ хэш — включая легаси #scenario=… — и
// query-string, 04-08) заменяется каноническим путём урока через
// history.replaceState ДО первого рендера. Решение принимает чистый
// canonicalRedirect: в адрес замены попадает только путь белого списка,
// вход URL не интерполируется (T-04-16).
const canonicalPath = canonicalRedirect(window.location.pathname, window.location.search, window.location.hash)
if (canonicalPath !== null) {
  window.history.replaceState(null, '', canonicalPath)
}

export function App() {
  const [location] = useLocation()
  // урок — ТОЛЬКО из прогона (04-08): спек идентичен внутри урока и меняется
  // со сменой — он же ключ поддерева урока и источник таблиц ScenarioProvider
  const spec = useRunSlice((r) => r.scenario)
  const scenarioTitle = useRunSlice((r) => r.scenario.title)
  const epoch = useRunSlice((r) => r.epoch)
  const sampleNumber = useRunSlice((r) => r.sampleIndex + 1)
  const stepNumber = useRunSlice((r) => r.stepInSample)
  const mode = useRunSlice((r) => r.mode)
  const record = useRunSlice((r) => r.currentRecord)
  const drill = useRunSlice((r) => r.drill)
  const lossPoints = useRunSlice((r) => r.epochLossPoints)
  const summaries = useRunSlice((r) => r.completedEpochs)
  const runId = useRunSlice((r) => r.runId)
  // LOSS-метрика (п.10) — последнее число лосса прогона: текущая эпоха
  // (последняя точка) или конец последней завершённой (после тихого прыжка
  // «Следующая эпоха»/«Следующий пример» и на старте новой эпохи); до
  // первого шага — «н/д» (Empty, DESIGN.md §6). Fallback — ТОЛЬКО сводки
  // текущего прогона (runId): после Reset история сессии живёт (лосс-чарт),
  // но лосс прошлого прогона рядом со сброшенной моделью — неверная метрика
  // (ревью CodeRabbit PR #5).
  const runSummaries = summaries.filter((s) => s.runId === runId)
  const lastLoss =
    lossPoints.length > 0
      ? lossPoints[lossPoints.length - 1]!
      : runSummaries.length > 0
        ? runSummaries.at(-1)!.lossAfter
        : null

  // popstate-путь (D-55/D-59): URL — источник истины. wouter слушает history
  // (popstate + собственные pushState/replaceState-события), эта подписка —
  // единый кодовый путь «смена локации → смена урока»: parsePath клампит
  // невалидное (никогда не бросает, T-04-11), swapLesson меняет урок честным
  // сбросом, когда URL разошёлся с активным (выбор в меню уже сделал swap —
  // повтора не происходит). Guard сверяет урок ПРОГОНА, а не реестр (04-08):
  // UI-слой не спрашивает у реестра, какой урок активен. navigate здесь не
  // вызывается: URL уже изменён браузером; прямой window-listener popstate
  // не пишем — его слушает wouter.
  useEffect(() => {
    const { lesson } = parsePath(location)
    if (run.scenario.id !== lesson) swapLesson(lesson)
  }, [location])

  // document.title (UI-SPEC Copywriting): «<имя урока> — Backprop без магии»;
  // обновляется при смене урока (титул — срез живого прогона, RU-first из
  // данных спека).
  useEffect(() => {
    document.title = `${scenarioTitle} — Backprop без магии`
  }, [scenarioTitle])

  return (
    <Router>
      <MotionConfig reducedMotion="user">
        <div className={`flex min-h-screen flex-col bg-background font-sans text-on-surface xl:h-screen${mode === 'lecture' ? ' lecture' : ''}`}>
      {/* Шапка = h1 + LessonMenu (UAT 2026-12-03 №5): бейдж фазы — в футере
          (PhaseBadge, левый край — блок 6.3 re-ревью 2026-12-15); контролы
          прогона в футере */}
      <header className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-outline-variant px-4 py-2 xl:h-14">
        <div className="mr-auto flex min-w-0 items-center gap-1">
          <h1 className="app-heading min-w-0 shrink truncate">{scenarioTitle}</h1>
          <LessonMenu />
        </div>
      </header>

      {/* Поддерево урока — под провайдером таблиц с КЛЮЧОМ УРОКА (04-08):
          смена урока = новый спек прогона = другой ключ → React размонтирует
          старое поддерево (таблицы, зум/коллапс графа);
          провайдер DOM-узла не добавляет — раскладка без изменений */}
      <ScenarioProvider key={spec.id} spec={spec}>
        {/* Лента шагов — одна горизонтальная строка, первая зона под шапкой
            (testid step-band сохранён — e2e-контракт); автоскролл к активной
            пилюле. Формула-хребет и панель звена удалены (D-64 п.1) */}
        <nav aria-label="Лента шагов сэмпла" className="step-nav">
          <StepperBand />
        </nav>

        <main className="grid min-h-0 flex-1 grid-cols-1 gap-4 p-4 md:grid-cols-2 xl:[grid-template-rows:minmax(0,1fr)_auto] xl:grid-cols-12">
          {/* Верхний трек (UAT 2026-12-03 №2): карточка «Граф вычислений» и
              секция «Панель шага» — ячейки ОДНОЙ строки грида, вертикальное
              выравнивание гарантирует общий grid-трек (top/height идентичны
              без ручных высот). Карточка графа: зум/канва/скролл во
              flex-1-экране (п.10) */}
          <Card
            aria-label="Слот графа вычислений"
            data-testid="diagram-slot"
            className="min-h-0 md:col-span-1 xl:col-span-8"
          >
            <CardHeader>
              <span className="icon" aria-hidden="true">
                hub
              </span>
              {/* метка формы — канонические данные спека (D-53: «1-1-1»/
                  «2-2-1»/«2-3-3-1»), fallback netShapeOf — прецедент
                  LessonMenu 04-04 */}
              <CardTitle>Граф вычислений {spec.shapeLabel ?? netShapeOf(spec)}</CardTitle>
              <CardAction className="ui-label">живые значения и градиенты</CardAction>
            </CardHeader>
            <div className="screen min-h-0 flex-1">
              <ComputationGraph record={record} />
            </div>
          </Card>

          {/* Панель шага (п.10) — верхний трек, xl 4: операция / drill-down;
              экрана эпохи нет (ревью 2026-12-15, бесшовная граница);
              высота = карточке графа (общий трек ряда);
              мобильный тир — панель сразу под графом. Гейт ТОЛЬКО по drill
              (план 4.1-20, ответ владельца 3): drill открывается и до первого
              шага (record === null — «н/д»-разбор из спека), «кликабельно
              всё — всегда» с начального экрана */}
          <section aria-label="Панель шага" className="flex min-h-0 flex-col md:col-span-1 xl:col-span-4">
            {drill !== null ? (
              <NumberDrilldown record={record} drill={drill} />
            ) : (
              <OperationPanel record={record} />
            )}
          </section>

          {/* Нижний трек (UAT 2026-12-03 №3): три карточки — прямые ячейки
              main на всю ширину (по xl 4): левый край «Примеров» — на
              вертикали панели, левый край «Лосса» — на краю контента main.
              Высота ряда фиксированная (xl:h-[300px] — блок 6.1, середина
              диапазона ~288–320px; цифра утверждается владельцем на
              UAT-приёмке, корректировка = правка одной константы),
              содержимое со внутренним скроллом, графики во viewBox без
              обрезки */}
          <Card className="min-h-[160px] xl:col-span-4 xl:h-[300px]">
            <CardHeader>
              <span className="icon" aria-hidden="true">
                monitoring
              </span>
              <CardTitle>Лосс по сэмплам</CardTitle>
              {/* LOSS-метрика (п.10; ex-зона «Результат»): моно-метка
                  последнего числа лосса прогона; testid — e2e-контракт */}
              <CardAction data-testid="loss-metric" className="ui-label num">
                LOSS {lastLoss === null ? 'н/д' : formatKey(lastLoss)}
              </CardAction>
            </CardHeader>
            <div className="screen min-h-0 flex-1 overflow-auto">
              <LossChart />
            </div>
          </Card>
          <Card className="min-h-[160px] xl:col-span-4 xl:h-[300px]">
            <CardHeader>
              {/* глиф scatter_plot (UAT 2026-12-03 №1 «нет иконки»): прежнее
                  имя scatter_chart — лиатуры НЕТ в загруженном Material
                  Symbols, рендерился текстовый фолбэк (playwright-проба
                  measure 2026-12-03: span.icon 260px ≈ ширина строки
                  против 20px у рендерящихся глифов; scatter_plot/bubble_
                  chart/monitoring/hub/target — 20px). Зафиксировано: первый
                  кандидат scatter_plot рендерится — фолбэк bubble_chart не
                  потребовался */}
              <span className="icon" aria-hidden="true">
                scatter_plot
              </span>
              <CardTitle>График</CardTitle>
              <CardAction className="ui-label">{scatterAxesLabel(spec)}</CardAction>
            </CardHeader>
            <div className="screen min-h-0 flex-1 overflow-auto">
              <ScatterView />
            </div>
          </Card>
          <ExamplesPanel />
        </main>
      </ScenarioProvider>

      {/* Футер ВНЕ keyed-поддерева урока (фикс ревью плана 05):
          индикатор и контролы читают только useRunSlice/фасад run —
          useScenario футеру не нужен; смена урока размонтирует поддерево
          урока, футер не перемонтируется (фокус/нажатия контролов переживают
          смену). Слева — фазный бейдж (САМЫЙ ПЕРВЫЙ элемент, блок 6.3
          re-ревью 2026-12-15: вторая перевозка шапка → рядом с «Шагом»
          4.1-09 → левый край) и индикатор позиции (e2e-контракт), справа —
          FooterControls (кнопки с Kbd-чипом внутри справа, отступ от
          границы; высота футера xl:h-[48px] — по высоте кнопки + паддинги,
          ответ владельца п.5 2026-12-18, суперседит 72px плана 16;
          ниже xl min-h с wrap — мобильный тир) */}
      <footer className="status-bar flex min-h-12 shrink-0 flex-wrap items-start gap-x-4 gap-y-1 px-4 pt-1 xl:h-[48px]">
        {/* Фазный бейдж — первый элемент футера, левый край (6.3); компактная
            пилюля до-4.1-вида (цикл 4, блок 3 приёмки 2026-12-18 — план 4.1-25:
            h-10 ряда кнопок снят как «слишком большой по высоте»), выравнивание
            на ряд кнопок — self-center (центры совпадают), чипы Kbd висят ниже
            колонок */}
        <PhaseBadge />
        <span data-testid="step-indicator" className="ui-label inline-flex h-10 items-center whitespace-nowrap text-on-surface-variant">
          {/* «Эпоха N · пример N · шаг N» — точный текст e2e-контракта
              (smoke.spec.ts); разделитель держит один dot на литерал (63) */}
          {[
            ['Эпоха', epoch],
            ['пример', sampleNumber],
            ['шаг', stepNumber],
          ]
            .map((pair) => pair.join(' '))
            .join(' · ')}
        </span>
        <FooterControls />
      </footer>
    </div>
      </MotionConfig>
    </Router>
  )
}
