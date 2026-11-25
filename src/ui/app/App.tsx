import { run, swapLesson } from '../../run/run'
import { useRunSlice } from '../../run/useRunSlice'
import { netShapeOf } from '../../run/scenario'
import { canonicalRedirect, parsePath } from '../../run/url'
import type { Phase } from '../../tensor'
import { useEffect } from 'react'
import { MotionConfig } from 'motion/react'
import { useLocation, Router } from 'wouter'
import { ComputationGraph } from '../graph/ComputationGraph'
import { EpochSummary } from '../epoch/EpochSummary'
import { ExamplesPanel } from '../dataset/ExamplesPanel'
import { FormulaStrip } from '../formula/FormulaStrip'
import { LinkPanel } from '../chain/LinkPanel'
import { LossChart } from '../epoch/LossChart'
import { Button, Card, CardAction, CardHeader, CardTitle, Kbd } from '../kit'
import { NumberDrilldown } from '../numbers/NumberDrilldown'
import { OperationPanel } from '../operation/OperationPanel'
import { ResultPanel } from '../dataset/ResultPanel'
import { StepControls } from '../stepper/StepControls'
import { StepperBand } from '../stepper/StepperBand'
import { LessonMenu } from './LessonMenu'
import { ScenarioProvider } from '../scenario/ScenarioProvider'

/**
 * Воркбенч walkthrough (01.2-01 «формула-хребет»): шапка-транспорт →
 * формула-строка на всю ширину (+панель звена при выборе) → горизонтальная
 * лента шагов (одна строка с автоскроллом к активной пилюле) → main — сетка
 * xl: сцена 8 (DAG + история полосой: график лосса | карточка «Примеры») |
 * правая колонка 4 («Результат» текущего примера + панель операции);
 * md — 2 колонки, mobile — одна. Статус-бар 48px: слева индикатор позиции,
 * справа hotkeys (LOSS/LR ушли в «Результат», пункт 8 UAT).
 * Корень обёрнут в <Router> wouter@3.13.0 — библиотека локации (D-56):
 * hook-подписки/навигация строятся на ней (04-04); init-канонизация URL —
 * наша синхронная до первого рендера (wouter читает уже канонический URL).
 *
 * Транспорт в шапке: primary «Шаг» всегда в зоне досягаемости (удобство,
 * redesign); панель операции — уровень иерархии DOCS-02; на границе эпохи
 * слот занимает экран завершения эпохи, при drill — NumberDrilldown.
 * Слоты фиксированы (проекторная стабильность); лекционный режим — класс
 * .lecture на корне (CSS-переменные).
 *
 * URL (R3/D-55): путь /lesson-N-slug несёт только урок; корень, невалидное,
 * бывшие пути, ЛЮБОЙ хэш и query-string заменяются каноническим путём урока
 * через history.replaceState до первого рендера (роутинг — wouter@3.13.0
 * как библиотека локации; контракт и кламп — наш модуль url.ts).
 *
 * Поддерево урока (04-08, решение владельца) живёт под ScenarioProvider с
 * КЛЮЧОМ УРОКА: спек провайдер получает из прогона, таблицы урока держит как
 * memo по спеку. Смена урока меню или кнопками браузера = новый прогон =
 * другой ключ → React размонтирует старое поддерево: таблицы и локальное
 * состояние урока (зум/коллапс графа, hover, режимы панелей) уничтожаются
 * стандартным дестроем — семантика reload (D-59). Шапка с LessonMenu и
 * транспорт остаётся вне ключа и не перемонтируется — фокус после выбора
 * пункта возвращается на тот же триггер (клавиатурная доступность).
 */

const PHASE_LABEL: Record<Phase, string> = {
  forward: 'forward',
  loss: 'loss',
  backward: 'backward',
  update: 'update',
}

const PHASE_COLOR_VAR: Record<Phase, string> = {
  forward: '--color-phase-fwd',
  loss: '--color-phase-loss',
  backward: '--color-phase-bwd',
  update: '--color-phase-upd',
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
  const screen = useRunSlice((r) => r.screen)
  const record = useRunSlice((r) => r.currentRecord)
  const drill = useRunSlice((r) => r.drill)
  const phase = record?.phase ?? spec.ops[0]!.phase
  const phaseVar = PHASE_COLOR_VAR[phase]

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
      <header className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-outline-variant px-4 py-2 xl:h-14">
        {/* Заголовок + переключатель уроков (D-57): меню сразу справа от h1
            (gap 4); h1 остаётся единственным Display-элементом экрана,
            truncate сохраняется; mr-auto группы держит транспорт справа
            (UX-03, flex-wrap уже есть) */}
        <div className="mr-auto flex min-w-0 items-center gap-1">
          <h1 className="app-heading min-w-0 shrink truncate">{scenarioTitle}</h1>
          <LessonMenu />
        </div>
        <span
          data-testid="phase-badge"
          className="phase-badge ui-label"
          style={{ background: `color-mix(in srgb, var(${phaseVar}) 14%, var(--color-surface-container-low))` }}
        >
          <span className="phase-dot" style={{ background: `var(${phaseVar})` }} />
          {PHASE_LABEL[phase]}
        </span>
        <StepControls />
        <Button
          type="button"
          variant="toggle"
          data-testid="toggle-lecture"
          className="ui-label"
          aria-pressed={mode === 'lecture'}
          onClick={() => run.toggleMode()}
        >
          Лекционный режим
        </Button>
      </header>

      {/* Поддерево урока — под провайдером таблиц с КЛЮЧОМ УРОКА (04-08):
          смена урока = новый спек прогона = другой ключ → React размонтирует
          старое поддерево (таблицы, зум/коллапс графа, режимы панелей);
          провайдер DOM-узла не добавляет — раскладка без изменений */}
      <ScenarioProvider key={spec.id} spec={spec}>
        {/* Формула-хребет (01.2-01): полная формула сети — навигационное ядро;
            клик по символу выбирает звено (подсветка на диаграмме в 01.2-02+
            панель звена под строкой) */}
        <FormulaStrip />
        <LinkPanel />

        {/* Лента шагов — одна горизонтальная строка над сценой (testid step-band
            сохранён — e2e-контракт); автоскролл к активной пилюле */}
        <nav aria-label="Лента шагов сэмпла" className="step-nav">
          <StepperBand />
        </nav>

        <main className="grid min-h-0 flex-1 grid-cols-1 gap-4 p-4 md:grid-cols-2 xl:grid-cols-12">
          {/* Сцена (xl — 8 колонок): DAG 2-3-1 крупно — живые рёбра-веса,
              активная op, клик → drill; ниже — история полосой (UX-05/UX-06).
              Мобильный порядок: сцена первой — лента не закапывает диаграмму */}
          <div className="flex min-h-0 flex-col gap-4 max-xl:order-first md:col-span-1 xl:col-span-8 xl:order-none">
            <Card
              aria-label="Слот графа вычислений"
              data-testid="diagram-slot"
              className="min-h-[320px] flex-1"
            >
              <CardHeader>
                <span className="icon" aria-hidden="true">
                  hub
                </span>
                {/* метка формы — канонические данные спека (D-53: «1-1-1»/
                    «2-2-1»/«2-3-3-1»), fallback netShapeOf — прецедент
                    LessonMenu 04-04; netShapeOf линейных уроков даёт
                    «1-1»/«2-1» (однослойная net, 04-08, deferred №4) */}
                <CardTitle>Граф вычислений {spec.shapeLabel ?? netShapeOf(spec)}</CardTitle>
                <CardAction className="ui-label">живые значения и градиенты</CardAction>
              </CardHeader>
              <div className="screen min-h-0 flex-1">
                <ComputationGraph record={record} />
              </div>
            </Card>
            {/* История обучения (01.2-02; 01.2-05, пункт 3 UAT): полоса из двух
                карточек — график лосса на оси сэмплов сессии | «Примеры»
                (вся выборка XOR с вердиктами); таблица весов уступила место
                истории звена в панели (LinkHistory); прогоны разделены */}
            <div
              aria-label="История обучения"
              data-testid="history-zone"
              className="grid min-h-0 grid-cols-1 gap-4 xl:h-60 xl:grid-cols-2"
            >
              <Card className="min-h-[220px] xl:min-h-0">
                <CardHeader>
                  <span className="icon" aria-hidden="true">
                    monitoring
                  </span>
                  <CardTitle>Лосс по сэмплам</CardTitle>
                  <CardAction className="ui-label">сэмплы сессии</CardAction>
                </CardHeader>
                <div className="screen min-h-0 flex-1">
                  <LossChart />
                </div>
              </Card>
              <ExamplesPanel />
            </div>
          </div>

          {/* Правая колонка (xl — 4): «Результат» — текущий пример со всеми
              входами, ŷ/L/тренд/вердикт + LOSS/LR (01.2-05, пункты 3/8 UAT) —
              над панелью операции (операция / drill-down / экран эпохи) */}
          <div className="flex min-h-0 flex-col gap-4 md:col-span-1 xl:col-span-4">
            <ResultPanel />
            <section aria-label="Панель шага" className="flex min-h-0 flex-1 flex-col">
              {screen === 'epoch-end' ? (
                <EpochSummary />
              ) : drill !== null && record !== null ? (
                <NumberDrilldown record={record} drill={drill} />
              ) : (
                <OperationPanel record={record} />
              )}
            </section>
          </div>
        </main>

        {/* Статус-бар 48px (DESIGN.md §4; 01.2-05, пункт 8 UAT): слева —
            индикатор позиции (первый элемент), справа — hotkeys; LOSS/LR
            переехали в карточку «Результат»; нарратив живёт в панели операции */}
        <footer className="status-bar flex h-12 shrink-0 flex-wrap items-center gap-x-4 gap-y-1 px-4">
          <span data-testid="step-indicator" className="ui-label whitespace-nowrap text-on-surface-variant">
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
          <span className="ml-auto hidden items-center gap-2 whitespace-nowrap text-on-surface-variant ui-label lg:flex">
            <Kbd>Space</Kbd> шаг
            <span className="meta-sep" aria-hidden="true" />
            <Kbd>Esc</Kbd> к шагу
          </span>
        </footer>
      </ScenarioProvider>
    </div>
      </MotionConfig>
    </Router>
  )
}
