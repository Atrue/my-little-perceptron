import { run, swapLesson } from '../../run/run'
import { useRunSlice } from '../../run/useRunSlice'
import { netShapeOf, type ScenarioModel } from '../../run/scenario'
import { canonicalRedirect, parsePath } from '../../run/url'
import type { Phase } from '../../tensor'
import { formatKey } from '../../format'
import { useEffect } from 'react'
import { MotionConfig } from 'motion/react'
import { useLocation, Router } from 'wouter'
import { ComputationGraph } from '../graph/ComputationGraph'
import { EpochSummary } from '../epoch/EpochSummary'
import { ExamplesPanel } from '../dataset/ExamplesPanel'
import { LossChart } from '../epoch/LossChart'
import { ScatterView } from '../dataset/ScatterView'
import { Card, CardAction, CardHeader, CardTitle } from '../kit'
import { NumberDrilldown } from '../numbers/NumberDrilldown'
import { OperationPanel } from '../operation/OperationPanel'
import { FooterControls } from '../stepper/FooterControls'
import { StepperBand } from '../stepper/StepperBand'
import { LessonMenu } from './LessonMenu'
import { ScenarioProvider } from '../scenario/ScenarioProvider'

/**
 * Воркбенч walkthrough (4.1, D-64 п.7/10 — каркас main): шапка = h1 +
 * LessonMenu + бейдж фазы (кнопок прогона в шапке больше нет — все контролы
 * в футере) → горизонтальная лента шагов (первая зона под шапкой) → main
 * (xl 12 колонок): левая 8 = карточка «Граф вычислений» (flex-1; зум, канва,
 * скролл) + ряд фиксированной высоты (xl:h-56, grid-cols-3) из карточек
 * «Лосс по сэмплам» (CardAction — LOSS-метрика прогона) | «График»
 * (scatter-канва датасета) | «Примеры» (таблица); правая 4 = панель шага
 * (операция / drill-down / экран эпохи) высотой = карточке графа (screen-слот
 * без внутренних фиксированных высот); md — 2 колонки, mobile — стек.
 * Футер 48px: слева индикатор позиции, справа FooterControls; подсказки
 * клавиш — НА кнопках (Kbd-чипы), hotkeys-строка удалена. ФУТЕР ВНЕ КЛЮЧА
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
  const screen = useRunSlice((r) => r.screen)
  const record = useRunSlice((r) => r.currentRecord)
  const drill = useRunSlice((r) => r.drill)
  const lossPoints = useRunSlice((r) => r.epochLossPoints)
  const summaries = useRunSlice((r) => r.completedEpochs)
  const phase = record?.phase ?? spec.ops[0]!.phase
  const phaseVar = PHASE_COLOR_VAR[phase]
  // LOSS-метрика (п.10) — последнее число лосса прогона: текущая эпоха
  // (последняя точка) или конец последней завершённой (после тихого прыжка
  // «Следующая эпоха»/«Следующий пример» и на старте новой эпохи); до
  // первого шага — «н/д» (Empty, DESIGN.md §6).
  const lastLoss =
    lossPoints.length > 0
      ? lossPoints[lossPoints.length - 1]!
      : summaries.length > 0
        ? summaries[summaries.length - 1]!.lossAfter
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
      {/* Шапка = h1 + LessonMenu + бейдж фазы (D-64 п.7): контролы прогона
          переехали в футер (FooterControls) */}
      <header className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-outline-variant px-4 py-2 xl:h-14">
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

        <main className="grid min-h-0 flex-1 grid-cols-1 gap-4 p-4 md:grid-cols-2 xl:grid-cols-12">
          {/* Левая колонка (xl — 8): карточка «Граф вычислений» (flex-1:
              зум/канва/скролл) + ряд трёх карточек фиксированной высоты
              (п.10): «Лосс по сэмплам» (LOSS-метрика) | «График» (scatter) |
              «Примеры» (таблица) — содержимое со внутренним скроллом,
              графики во viewBox без обрезки. Мобильный порядок: сцена
              первой — лента не закапывает диаграмму */}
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
                    LessonMenu 04-04 */}
                <CardTitle>Граф вычислений {spec.shapeLabel ?? netShapeOf(spec)}</CardTitle>
                <CardAction className="ui-label">живые значения и градиенты</CardAction>
              </CardHeader>
              <div className="screen min-h-0 flex-1">
                <ComputationGraph record={record} />
              </div>
            </Card>
            {/* Ряд трёх карточек (п.10; ex-«полоса истории», UX-05/06):
                лосс-чарт с LOSS-метрикой в CardAction, scatter-карточка
                «График» (режимы «Примеров» разобраны, D-60..D-63), таблица
                «Примеры». Высота ряда фиксированная (xl:h-56), содержимое
                скроллится внутри карточек */}
            <div
              aria-label="Лосс, график и примеры"
              data-testid="history-zone"
              className="grid min-h-0 grid-cols-1 gap-4 xl:h-56 xl:grid-cols-3"
            >
              <Card className="min-h-[160px] xl:min-h-0">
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
              <Card className="min-h-[160px] xl:min-h-0">
                <CardHeader>
                  <span className="icon" aria-hidden="true">
                    scatter_chart
                  </span>
                  <CardTitle>График</CardTitle>
                  <CardAction className="ui-label">{scatterAxesLabel(spec)}</CardAction>
                </CardHeader>
                <div className="screen min-h-0 flex-1 overflow-auto">
                  <ScatterView />
                </div>
              </Card>
              <ExamplesPanel />
            </div>
          </div>

          {/* Правая колонка (xl — 4): панель шага (п.10) — высота = карточке
              графа (flex-1 до дна левой колонки): операция / drill-down /
              экран эпохи; мобильный тир — панель под графом */}
          <section aria-label="Панель шага" className="flex min-h-0 flex-col md:col-span-1 xl:col-span-4">
            {screen === 'epoch-end' ? (
              <EpochSummary />
            ) : drill !== null && record !== null ? (
              <NumberDrilldown record={record} drill={drill} />
            ) : (
              <OperationPanel record={record} />
            )}
          </section>
        </main>
      </ScenarioProvider>

      {/* Футер 48px ВНЕ keyed-поддерева урока (фикс ревью плана 05):
          индикатор и контролы читают только useRunSlice/фасад run —
          useScenario футеру не нужен; смена урока размонтирует поддерево
          урока, футер не перемонтируется (фокус/нажатия контролов переживают
          смену). Слева — индикатор позиции (первый элемент, e2e-контракт),
          справа — FooterControls (мобильный тир: wrap, primary последним) */}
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
        <FooterControls />
      </footer>
    </div>
      </MotionConfig>
    </Router>
  )
}
