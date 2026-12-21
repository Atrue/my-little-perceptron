# Phase 4: Сценарии, клиентский роутинг и лекционный режим - Pattern Map

**Mapped:** 2026-11-20
**Files analyzed:** 33 (движок 9, сценарный домен 8, роутинг/run 4, UI 7, тесты/e2e 5, конфиг/докс — группами)
**Analogs found:** 29 / 33 (4 без аналога — см. No Analog Found)

> Источники файла: 04-CONTEXT.md (D-51..D-63, canonical_refs «Живой код», code_context) + 04-RESEARCH.md (§ Architecture Patterns, Code Examples, Эмпирика). Все аналоги — git-tracked source (гейт #3645: полный `git ls-files` прокручен в сессии 2026-11-20; зеркал/генераций среди путей нет).

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `src/tensor/ops/mse.ts` (новый) | model (ядро op) | transform | `src/tensor/ops/bce.ts` | exact |
| `src/tensor/tensor.ts` (мод.) | model (типы графа) | transform | сам файл (кейсы `bce`, строки 27, 33-38) | exact |
| `src/tensor/functional.ts` (мод.) | model (F-слой) | transform | сам файл (`F.bce`, строки 13-25) | exact |
| `src/tensor/backward.ts` (мод.) | model (диспетчер) | transform | сам файл (кейс `'bce'`, строки 42-44) | exact |
| `src/tensor/model.ts` (мод.) | model (спек сети) | — | сам файл (строки 22, 28, 76) | exact |
| `src/tensor/trace/walk.ts` (мод.) | model (маршрут) | — | сам файл (строки 13-22, 29) | exact |
| `src/tensor/trace/cursor.ts` (мод.) | model (пошаговое исполнение) | event-driven | сам файл (кейсы `loss`/`bce-grad`, строки 83-93) | exact |
| `src/tensor/expanders.ts` (мод.) | utility (drill-down) | transform | сам файл (цепочки `bce`/`bce-grad`, строки 231-238, 265-270) | exact |
| `src/tensor/ops/index.ts` (мод.) | config (баррел) | — | сам файл | exact |
| `src/run/scenario/lesson1.ts` (новый) | model (данные спека) | — | `src/run/scenario/neuron.ts` | exact |
| `src/run/scenario/lesson2.ts` (новый) | model (данные спека) | — | `src/run/scenario/neuron.ts` + `xor.ts` (2 входа, подписи x₁/x₂) | exact |
| `src/run/scenario/spiral.ts` (+ seed-генератор, новый) | model (данные спека) | batch (генерация датасета) | `src/run/scenario/xor.ts` (граф циклами, стартовые веса-константы) | exact (генератор — no analog) |
| `src/run/scenario/registry.ts` (мод.) | service (реестр) | request-response (кламп) | сам файл | exact |
| `src/run/scenario/types.ts` (мод.) | model (типы) | — | сам файл (строки 155, 163) | exact |
| `src/run/scenario/neuron.ts`, `xor.ts` (удаление, D-54) | — | — | — (git-история хранит) | — |
| `src/run/scenario/index.ts` (мод.) | config (баррел) | — | сам файл | exact |
| `src/run/url.ts` (мод.) | utility (URL-контракт клампа; роутинг — wouter@3.13.0, план-ревью 2026-11-20) | request-response (parse/кламп) | сам файл (`parseHash`/`toHash`) | exact |
| `src/run/url.test.ts` (мод.) | test | — | сам файл | exact |
| `src/run/run.ts` (мод.: держатель + `swapLesson`) | service (реактивный корень) | event-driven | сам файл + `src/run/trainingRun.ts` (listeners/emit) | exact |
| `src/run/useRunSlice.ts` (мод.) | hook | event-driven | сам файл | exact |
| `src/ui/kit/dropdown-menu.tsx` (новый, CLI) | component (вендорная зона) | — | `src/ui/kit/tooltip.tsx` | exact |
| `src/ui/kit/tabs.tsx` (новый, CLI) | component (вендорная зона) | — | `src/ui/kit/tooltip.tsx` | exact |
| `src/ui/kit/index.ts` (мод.) | config (баррел) | — | сам файл | exact |
| `src/ui/dataset/ExamplesPanel.tsx` (мод.: Tabs + 3 режима) | component | event-driven (срезы прогона) | сам файл + `App.tsx:13` (потребление кита) | exact |
| `src/ui/dataset/ScatterView.tsx` (новый) | component (SVG) | — | `src/ui/graph/ComputationGraph.tsx` + `src/ui/graph/geometry.ts` | role-match |
| `src/ui/app/App.tsx` (мод.: init-пути + хедер-dropdown) | component (корень) | event-driven | сам файл (init-блок 53-58, хедер 74-95) | exact |
| `src/run/etalon-constants.ts` (мод.: пересъём на «2x+10») | config (эталон-константы) | — | сам файл (`ETALON_NEURON_SAMPLE_1`) | exact |
| `src/run/etalon.test.ts` (мод.) | test | — | сам файл (`expectEtalonMatch`) | exact |
| `src/run/gradcheck.test.ts` (мод.) | test | — | сам файл | exact |
| `src/run/scenario/scenario.test.ts` (мод.) | test | — | сам файл (гейты первого шага) | exact |
| `e2e/smoke.spec.ts` (мод.: миграция 20 проверок) | test (e2e) | — | сам файл | exact |
| `public/_redirects` (новый) | config (деплой CF Pages) | — | — | no analog |
| docs-sync: `REQUIREMENTS.md`, `AGENTS.md`, `.planning/ROADMAP.md`, `.planning/PROJECT.md`, `DECISIONS.md` | docs | — | — | no analog |

## Pattern Assignments

### Движок — `src/tensor/ops/mse.ts` + 7-файловая карта аддитива (D-51, D-54)

**Аналог:** `src/tensor/ops/bce.ts` (mse — зеркально bce: forward + градиент парой в одном файле, гранулометрия D-34); остальные файлы — точечные правки по образцу существующих bce-кейсов.

**Шаблон нового ops-файла** — `src/tensor/ops/bce.ts:7-18` (дословно):
```ts
/** BCE вперёд (скаляр [1], тензоры-операнды формы [1]): L = −[t·ln p + (1−t)·ln(1−p)]. */
export function bceForward(p: Float64Array, t: Float64Array): Float64Array {
  const pi = p[0]!
  const ti = t[0]!
  return new Float64Array([-(ti * Math.log(pi) + (1 - ti) * Math.log(1 - pi))])
}

/** ∂L/∂p = (p − t)/(p·(1 − p)) (скаляр [1]). */
export function bceGradP(p: Float64Array, t: Float64Array): Float64Array {
  const pi = p[0]!
  const ti = t[0]!
  return new Float64Array([(pi - ti) / (pi * (1 - pi))])
}
```
mse-тело: `mseForward` → `L = (p−t)²`; `mseGradP` → `2(p−t)` (RESEARCH 04, Code Examples:408-417).

**Точки расширения (все — по образцу строк bce):**
- `src/tensor/tensor.ts:27` — `export type OpName = 'matmul' | 'add' | 'tanh' | 'sigmoid' | 'bce'` → `+ 'mse'` (`+ 'identity'` при явной опе); `tensor.ts:33-38` — в union `BackwardPlan` добавить `{ op: 'mse'; p: Tensor; t: Tensor }` по образцу `| { op: 'bce'; p: Tensor; t: Tensor }`.
- `src/tensor/functional.ts:13-25` — `F.bce` как шаблон `F.mse`: валидация формы («ожидаются скаляры [1]») + конструктор Tensor с `plan: { op: 'mse', p: pred, t: target }`:
```ts
export const F = {
  bce(pred: Tensor, target: Tensor): Tensor {
    if (pred.shape.length !== 1 || pred.shape[0] !== 1 || ...) throw new Error('F.bce: ожидаются скаляры [1]')
    return new Tensor(bceForward(pred.data, target.data), [1], {
      op: 'bce', parents: [pred, target],
      requiresGrad: pred.requiresGrad || target.requiresGrad,
      plan: { op: 'bce', p: pred, t: target },
    })
  },
}
```
- `src/tensor/backward.ts:42-44` — кейс диспетчера; **порядок accumulate p → t менять нельзя** (бит-идентичность, Pitfall 2 NFR-02):
```ts
case 'bce':
  accumulate(plan.p, bceGradP(plan.p.data, plan.t.data))
```
- `src/tensor/model.ts:22` — `activation: 'tanh' | 'sigmoid'` → `+ 'identity'`; `model.ts:28` — `loss: { kind: 'bce' }` → `{ kind: 'bce' | 'mse' }`; диспетчеризация активации — `model.ts:76` (`this.layers[k]!.activation === 'tanh' ? z.tanh() : z.sigmoid()`).
- `src/tensor/trace/walk.ts:29` — `walk.push({ kind: 'loss' }, { kind: 'bce-grad' })` → общий `{ kind: 'loss-grad' }`; `walk.ts:27` — activate получает `activation: net[k]!.activation` (identity приходит из LayerSpec без изменений формы walk).
- `src/tensor/trace/cursor.ts:83-93` — кейсы `loss`/`bce-grad` → диспетчеризация по `spec.loss.kind` (F.bce|F.mse); pattern сеяния ∂L/∂L = 1 сохранить дословно.
- `src/tensor/expanders.ts:28-40` — union `ExpandRequest` + `{ kind: 'mse'; p; t }` + `{ kind: 'mse-grad'; p; t }`; цепочки строить из существующих value-ops — шаблон `expanders.ts:231-238` (bce) и `265-270` (bce-grad):
```ts
case 'bce': {
  const p = vecLeaf(req.p, vecOf(req.p), 0)
  const t = vecLeaf(req.t, vecOf(req.t), 0)
  const term1 = mul(t, log(p))
  const term2 = mul(sub(one(), t), log(sub(one(), p)))
  return neg(add(term1, term2))
}
```
mse: `mul(sub(p, t), sub(p, t))`; mse-grad: `mul(leaf(2, '2'), sub(p, t))` — value-ops `src/tensor/value-ops/sub.ts:8-10`, `src/tensor/value-ops/mul.ts:8-10` уже импортированы в `expanders.ts:16`.
- `src/tensor/ops/index.ts:10` — `export { bceForward, bceGradP } from './bce'` → строка-близнец для mse.

**Тесты:** колоцированные (`expanders.test.ts`, `boundaries.test.ts`, `gradcheck.test.ts` — см. секцию «Эталоны и тесты»); snapshot-матчеры чисел запрещены (NFR-02).

---

### Спеки уроков — `src/run/scenario/lesson1.ts`, `lesson2.ts`, `spiral.ts` (D-51..D-54)

**Аналог:** `src/run/scenario/neuron.ts` (lesson1 — та же форма walk 3K+2+2K+1, 8 оп, 1 слой); `src/run/scenario/xor.ts` (spiral — 2 входа, многослойность, генерация узлов циклами); константы — `xor.ts:303-318` (`XOR_START_WEIGHTS` с полной точностью double).

**Структура спека** — `src/run/scenario/neuron.ts:198-215` (голова NEURON_SCENARIO):
```ts
export const NEURON_SCENARIO: ScenarioModel = {
  id: 'neuron',
  title: 'Один нейрон: backprop по шагам',   // RU-first, строки живут в данных спека
  datasetLabel: 'выборка AND',
  net: [{ inputs: 2, units: 1, activation: 'sigmoid' }],
  loss: { kind: 'bce' },
  lr: 0.5,
  samples: [ { x: [1, 1], y: 1 }, ... ],
  startWeights: { w1: [[0.8, 0.8]], b1: [-0.8] },
  ops: NEURON_OPS,
  render: { formula, layerSymbols, nodes, edges, stepGroups, segments, frames, series },
}
```
lesson1: `net: [{ inputs: 1, units: 1, activation: 'identity' }]`, `loss: { kind: 'mse' }`, lr/веса — из эмпирики RESEARCH (L1 `w1=[[1.0]], b1=[5.0], lr=0.02`); ops — 8 метаданных по образцу `neuron.ts:11-68` (formula/narrative RU, формулы из чисел сценария).

**Граф спирали — генерация циклами, не ручной набор** (Anti-Pattern RESEARCH): шаблон `src/run/scenario/xor.ts:122-134`:
```ts
...[0, 1, 2].flatMap((j): RenderNode[] => [
  { id: `W1[${String(j * 2)}]`, kind: 'value', role: 'param', label: `W1[${String(j)},0]`, col: 1,
    row: j === 0 ? 0 : j === 1 ? 4 : 8, value: wB(0, j * 2), grad: wB(0, j * 2), click: { drill: `W1[${String(j * 2)}]` } },
  ...
]),
...[0, 1, 2].map((j): RenderNode => ({ id: `op:matvec[${String(j)}]`, kind: 'op', ... })),
```
Рамки-нейроны циклом — `xor.ts:264-271`; рёбра циклом — `xor.ts:148-159`; ID-константы — `xor.ts:106-109` (`W1_IDS/B1_IDS/.../ALL_PARAMS`).

**Фабрики биндингов** — `src/run/scenario/bindings.ts:10-18` (переиспользуются без правок):
```ts
export const inB = (index: number): NodeBinding => ({ kind: 'input', index })
export const wB = (layer: number, index: number): NodeBinding => ({ kind: 'weight', layer, index })
export const bB = ...
export const ten = (slot: 'zPre' | 'zPost' | 'h' | 'L', layer: number, index: number, step?: number): NodeBinding => ...
export const dot = (layer: number, row: number, step: number): NodeBinding => ...
export const flow = (from: string, to: string): RenderEdge => ({ from, to })
```

**Точки типов:** `src/run/scenario/types.ts:155` — `id: 'neuron' | 'xor'` → литеральный union 3 слагов; `types.ts:163` — `loss: { kind: 'bce' }` → `| 'mse'`. Датасет спирали — seed-генератор mulberry32 (RESEARCH 04:374-399; **без Math.random** — DOCS-05) либо буквальные константы по образцу `XOR_START_WEIGHTS`.

---

### Реестр и URL — `src/run/scenario/registry.ts`, `src/run/url.ts` (+ `url.test.ts`)

**Аналог:** сами файлы — эволюция, паттерн «белый список + кламп» сохраняется.

**Реестр** — `src/run/scenario/registry.ts:12-20`:
```ts
const SCENARIOS: Readonly<Record<string, ScenarioModel>> = {
  neuron: NEURON_SCENARIO,
  xor: XOR_SCENARIO,
}

/** Спец по id из белого списка url (невалидное клампится к дефолту). */
function scenarioById(id: string): ScenarioModel {
  return SCENARIOS[id] ?? NEURON_SCENARIO
}
```
→ 3 слага уроков; `activateScenario`/`activeScenario` (строки 22-32) не меняются — `activateScenario(slug)` по-прежнему фиксируется до создания прогона (D-30/D-59).

**URL-модуль** — `src/run/url.ts:16-31` (чистый, без DOM):
```ts
export const DEFAULT_SCENARIO = 'neuron'
const KNOWN_SCENARIOS: readonly string[] = ['neuron', 'xor']

/** parseHash: никогда не бросает; принимает только литеральное имя известного сценария. */
export function parseHash(hash: string): UrlState {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  const scenario = params.get('scenario')
  return { scenario: scenario !== null && KNOWN_SCENARIOS.includes(scenario) ? scenario : DEFAULT_SCENARIO }
}
```
→ `parsePath/toPath` + `LESSON_SLUGS`/`DEFAULT_LESSON` + `isLegacyHash` — тело в RESEARCH 04:354-372 (та же чистая функция + кламп, pathname вместо hash; корень `/` → redirect-флаг для replaceState).

**Тесты парсера** — `src/run/url.test.ts:11-34`: таблица `it`-кейсов «валидное → оно, пустое → дефолт, невалидное/инъекция → дефолт» — расширить путями `/`, `/foo`, легаси `#scenario=xor`.

---

### Смена урока — `src/run/run.ts` + `src/run/useRunSlice.ts` (D-59)

**Аналог:** сами файлы + listener-механика `src/run/trainingRun.ts`.

**Текущий init-блок** — `src/run/run.ts:16-19` (DOM читается только здесь — url.ts остаётся чистым):
```ts
const hash = typeof window === 'undefined' ? '' : window.location.hash
activateScenario(parseHash(hash).scenario)

export const run = new TrainingRun(activeScenario())
```

**Listener-Set + version-счётчик** (шаблон для модульного держателя `swapLesson`) — `src/run/trainingRun.ts:48` (`private readonly listeners = new Set<Listener>()`), `:22` (`version = 0`), `:269-277`:
```ts
subscribe = (listener: Listener): (() => void) => {
  this.listeners.add(listener)
  return () => { this.listeners.delete(listener) }
}

private emit(): void {
  for (const listener of this.listeners) listener()
}
```
**Внимание (Pitfall 4 RESEARCH):** `reset()` не подходит — он сознательно сохраняет историю сессии (D-26, `trainingRun.ts:40-44`: runId инкрементируется, sampleHistory переживает сброс). D-59 = новый `TrainingRun` + оповещение общего listener-набора на уровне `run.ts`.

**Хук** — `src/run/useRunSlice.ts:11-13` → читать текущий инстанс через геттер в снапшот-функции:
```ts
export function useRunSlice<T>(sel: (r: TrainingRun) => T): T {
  return useSyncExternalStore(run.subscribe, () => sel(run))
}
```

---

### Кит — `src/ui/kit/dropdown-menu.tsx`, `tabs.tsx` (D-57, D-63)

**Аналог:** `src/ui/kit/tooltip.tsx` — свежайшая CLI-генерация (пакетный апрув 03-01) с D-44-заголовком локальных правок.

**Заголовок вендорной зоны** — `src/ui/kit/tooltip.tsx:1-15` (обязателен к копированию в оба новых файла):
```ts
/* kit/tooltip.tsx — вендорная зона (D-43/D-44). Источник: shadcn CLI 4.23.0
 * `add tooltip`. ЛОКАЛЬНЫЕ ПРАВКИ к канону (пакетный апрув 03-01, Q1-политика «а»):
 *  - импорт cn: пакет "cn" → локальный '@/ui/kit/utils';
 *  - монопакет "radix-ui" → утвержденный @radix-ui/react-tooltip (тот же API);
 *  ...
 * Обновление через `shadcn add tooltip` — diff-merge с этой пометкой.
 */
import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import { cn } from '@/ui/kit/utils'
```

**Паттерн function-обёрток** — `tooltip.tsx:17-28`: каждый подкомпонент — тонкая функция с `data-slot` + `React.ComponentProps<typeof Primitive.X>`. После CLI: вычистить `cn`-пакет/монопакет `radix-ui`/lucide-иконки (Pitfall 6 RESEARCH), точные версии radix — в sanctioned-чекпойнт (`@radix-ui/react-dropdown-menu@2.2.1`, `@radix-ui/react-tabs@1.2.1`).

**Баррел** — `src/ui/kit/index.ts:6-10`: строка-экспорт на компонент (`export { Tooltip, ... } from './tooltip'`), домены импортируют только `'../kit'` (D-43).

---

### Dataset-домен — `ExamplesPanel.tsx` (мод.) + `ScatterView.tsx` (новый) (D-60..D-63)

**Аналог таблицы+гало:** сам `src/ui/dataset/ExamplesPanel.tsx`; **SVG+чистая раскладка:** `src/ui/graph/ComputationGraph.tsx` + `src/ui/graph/geometry.ts`; **hover-тултип:** `src/ui/numbers/NumberHint.tsx`.

**Travel-гало текущего примера** — `ExamplesPanel.tsx:44-56` (шаблон подсветки точки в scatter, D-62):
```ts
useLayoutEffect(() => {
  const halo = haloRef.current
  const wrap = wrapRef.current
  if (halo === null || wrap === null) return
  const row = wrap.querySelector(`[data-index="${String(sampleIndex)}"]`)
  if (row === null || !(row instanceof HTMLTableRowElement)) { halo.style.opacity = '0'; return }
  halo.style.opacity = '1'
  halo.style.height = `${String(row.offsetHeight)}px`
  halo.style.transform = `translateY(${String(row.offsetTop)}px)`
}, [sampleIndex])
```
CSS-близнец — `src/index.css:1114-1125` (`.samples-row-halo`: absolute, `transition: transform 250ms cubic-bezier(0, 0, 0.2, 1)`); гашение под reduced-motion — `src/index.css:893-905` (список классов `animation: none; transition: none;` — **добавить туда scatter-гало-класс**, Pitfall 8 RESEARCH).

**Чистая раскладка без DOM** — `src/ui/graph/geometry.ts:36-43, 57-69` (шаблон `scatterLayout(samples, viewBox)`):
```ts
export const PITCH_X = 78
export const PAD_X = 34
export function buildGraph(spec: ScenarioModel = activeScenario()): { nodes: ...; view: { w: number; h: number } } {
  const nodes = spec.render.nodes.map((s) => ({ ..., x: PAD_X + s.col * PITCH_X, y: PAD_Y + s.row * PITCH_Y }))
  return { nodes, view: graphBounds(spec) }
}
```

**SVG-канва** — `ComputationGraph.tsx:228-240`: фиксированные `width/height/viewBox`, `data-testid`, `role="img"`, детерминированный `aria-label` из спека. Гало-переезд в SVG — `ComputationGraph.tsx:479-498` (`g-step-halo`: единый элемент, `style={{ transform: translate(...) }}` + CSS-transition).

**Hover-тултип точки** — `src/ui/numbers/NumberHint.tsx:30-41`: `TooltipProvider delayDuration={200}` + `TooltipTrigger asChild` поверх SVG-элемента (числа точки из спека; **клик по точке НЕ выбирает пример** — D-62).

**Интеграция Tabs** — шаблон потребления кита `src/ui/app/App.tsx:13` (`import { Button, Card, ... } from '../kit'`); дефолтный режим — таблица (D-61), недоступные режимы скрываются (D-60).

---

### App — `src/ui/app/App.tsx` (мод.: init-пути + хедер-dropdown) (D-55, D-57)

**Аналог:** сам файл.

**Синхронный init-блок до первого рендера** — `App.tsx:53-58` (заменить hash→path; корень — replaceState-редирект на урок 1):
```ts
const initialScenario = parseHash(window.location.hash).scenario
if (window.location.hash !== toHash(initialScenario)) {
  window.history.replaceState(null, '', toHash(initialScenario))
}
```

**Хедер** — `App.tsx:74-95`: dropdown встаёт рядом с `<h1 className="app-heading mr-auto ...">{activeScenario().title}</h1>` (строка 75); соседи — phase-badge, StepControls, toggle-lecture (компактность — D-57 «0 лишних кликов»). Выбор пункта → `swapLesson(slug)` + `history.pushState` (canonical URL без перезагрузки). Сетка адаптива — `App.tsx:109` (`md:grid-cols-2 xl:grid-cols-12`, UX-03).

**popstate-обработчик** — нового кода в репо нет; каркас в RESEARCH (~30 LOC), правило «DOM/History читаются только в App/run» — из шапки `run.ts:7-9`.

---

### Эталоны и тесты — `etalon-constants.ts`, `etalon.test.ts`, `gradcheck.test.ts`, `scenario/scenario.test.ts` (D-51, D-54)

**Аналог:** сами файлы (процесс 02-09 отработан; параметризация спеком уже есть — «без нового тест-слоя»).

**Формат констант** — `src/run/etalon-constants.ts:12-18` (интерфейс `EtalonStep`) + `:137-194` (`ETALON_NEURON_SAMPLE_1` — 8 шагов, точная форма walk урока 1; пересъём = замена sigmoid→identity, bce→mse, числа с движка):
```ts
export interface EtalonStep {
  op: string
  formula: string
  narrative: string
  outputs: number[] | number[][]
  grads: Record<string, number[] | number[][]> | null
}
```
Plain-TS без импортов тест-раннеров (межраннеровый мостик vitest↔playwright — шапка файла, строки 6-10). `ETALON_SAMPLE_1` (XOR) удаляется вместе со спеком (D-54).

**Эталон-сверка уже параметризована** — `src/run/etalon.test.ts:50-66`:
```ts
function expectEtalonMatch(spec: ScenarioModel, etalon: readonly EtalonStep[], label: string): void {
  const records = runEtalonSample(spec)   // прогон сэмпла 1 пошагово, строки 36-47
  expect(records).toHaveLength(etalon.length)
  ... формулы/нарративы строкой; outputs/grads rel ≤ 1e-6 (REL_TOL, строки 16-17)
}
```

**Gradcheck ДО снятия констант** (двухступенчатая честность) — `src/run/gradcheck.test.ts:25-51` (`specWithFlatWeight` пересобирает спек с персёрбированным весом; `numGrad` = central difference без аналитики движка); `:19` — `LOSS_OP = 3 * net.length` (инвариант формы walk 3K — сохранить при переименовании loss-опы). Параметризовать на lesson1 (mse) + spiral (bce).

**Гейты первого шага нового спека** — `src/run/scenario/scenario.test.ts:67-77` (ŷ₀ ∈ [0.3, 0.7] — для MSE-уроков пересчитать на числовые гейты из эмпирики RESEARCH) и `:88-100` (сходимость: лосс эпохи 4 < эпохи 1, точность ≤10 эпох — для спирали горизонт 50-150 эпох по RESEARCH).

---

### e2e — `e2e/smoke.spec.ts` (миграция 20 проверок на 3 урока, D-54..D-56)

**Аналог:** сам файл.

**Каркас детерминизма** — `e2e/smoke.spec.ts:71-76` (перенести дословно):
```ts
rmSync('e2e/screenshots', { recursive: true, force: true })
mkdirSync('e2e/screenshots', { recursive: true })

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
})
```
Плюс: импорт констант из `src/run/etalon-constants.ts` (строки 3-4 — межраннеровый мостик), константы носителя `OPS`/`SAMPLES` (строки 66-68 — становятся per-урок), `deviceScaleFactor: 2` (строка 597 — шаблон новых контекстов).

**Эталон-пин числа** — `smoke.spec.ts:89-99` (проверка 1 — преемник neuron, носитель = урок 1):
```ts
test('1) первый «Шаг» исполняет matvec движка: z = 1.6', async ({ page }) => {
  await page.goto('/')
  ...
  const panel = await page.getByTestId('step-panel').textContent()
  expect(panel, 'matvec первого шага: пин ETALON_NEURON_SAMPLE_1').toMatch(
    new RegExp(`z\\s*=\\s*${esc(formatKey(neuronOut(0)))}`),
  )
```

**URL-проверки 5/6** — `smoke.spec.ts:179-199`: переписать на пути (`page.goto('/lesson-3-spiral')`, reload, корень-редирект `/` → `/lesson-1-line`, кламп `/foo` и легаси `#scenario=xor` — без 404, Pitfall 5 RESEARCH); текущий ассерт `expect(page.url()).toMatch(/#scenario=neuron$/)` (строка 185) → путь слага.

## Shared Patterns

### Белый список + кламп единственного внешнего ввода (V5, T-01.1-01)
**Source:** `src/run/url.ts:21-26` (parseHash никогда не бросает) + `src/run/scenario/registry.ts:18-20` (`SCENARIOS[id] ?? DEFAULT`)
**Apply to:** `parsePath`, легаси-хэш-кламп, registry 3 слагов. Слаги — литеральный union в types.ts (Pitfall 7: слаг = будущий публичный контракт).

### Сценарий = данные (D-30/D-53)
**Source:** `src/run/scenario/neuron.ts:198-266` + `xor.ts:320-397`
**Apply to:** все 3 новых спека: смена урока = новый файл данных, UI не знает активный урок; RU-строки только в данных спека; стартовые веса — буквальные константы полной точности (`xor.ts:303-318`) или seed-генератор.

### Детерминизм (DOCS-05, NFR-02, e2e-дисциплина)
**Source:** `src/ui/graph/geometry.ts:1-7` («координаты чистая функция структуры, никаких авто-layout/случайностей»), `e2e/smoke.spec.ts:58-63` (reducedMotion + DPR2, двойной прогон бит-идентичен)
**Apply to:** scatter-раскладка, seed-генератор спирали (Math.random запрещён), scatter-анимации под reduced-motion-гейтом (`src/index.css:893-905`).

### Инвариант «drill-down = движок»
**Source:** `src/tensor/expanders.ts:1-13` (шапка: «в ТОМ ЖЕ порядке суммирования, что и векторные ядра ops.ts»)
**Apply to:** mse/mse-град экспандеры — цепочки из `value-ops/sub`/`mul` в порядке скалярных ядер; порядок accumulate в `backward.ts` не переставлять.

### Баррелы границ модулей (D-34, граница tensor/index.ts — enforced oxlint)
**Source:** `src/run/scenario/index.ts`, `src/tensor/ops/index.ts`, `src/ui/kit/index.ts`
**Apply to:** новые файлы регистрируются строкой-экспортом в баррел своего домена; UI-слой не лезет вглубь движка.

### Двухступенчатая честность эталонов (02-09)
**Source:** `src/run/gradcheck.test.ts:7-13` (шапка: «исполняется ДО фиксации эталон-констант»)
**Apply to:** пересъём на «2x+10»: gradcheck(mse/identity) зелёный → self-capture → `expectEtalonMatch`.

### Вендорная зона кита (D-43/D-44)
**Source:** `src/ui/kit/tooltip.tsx:1-15`
**Apply to:** dropdown-menu.tsx, tabs.tsx: CLI-генерация → diff-merge с D-44-заголовком, локальный `cn`, именованные radix-пакеты, экспорт баррелом, точные версии в sanctioned-чекпойнт.

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| seed-генератор датасета спирали (mulberry32 + spiralSamples) | utility | batch | В репо нет генераторов данных (все датасеты — литералы); копировать код из RESEARCH 04:374-399 (формула TF Playground), без Math.random |
| интеграция wouter@3.13.0 (навигация/popstate — `App.tsx`, поверх url.ts-контракта) | service | event-driven | Слушателей history в репо нет; wouter выбран план-ревью 2026-11-20 (замер +3.1 KB gz, Unlicense, sanctioned AGENTS №2); правило «DOM/History только в App/run» — `run.ts:7-9` |
| `public/_redirects` | config (деплой) | — | Первый серверный конфиг проекта (CF Pages SPA-фоллбэк `/* /index.html 200`, A1 RESEARCH); локально покрыт Vite `appType:'spa'` |
| docs-sync (`REQUIREMENTS.md`, `AGENTS.md`, `ROADMAP.md`, `PROJECT.md`, `DECISIONS.md`) | docs | — | Документные правки D-55/D-58/D-51..D-63 — вне кодовых паттернов; задача docs-sync фазы |

## Metadata

**Analog search scope:** `src/run` (+`scenario/`), `src/tensor` (+`ops/`, `trace/`, `value-ops/`), `src/ui` (`app/`, `dataset/`, `graph/`, `kit/`, `numbers/`), `e2e/`, `src/index.css`, `public/`
**Files scanned:** 27 полностью + 4 точечными диапазонами (index.css ×2, smoke.spec.ts ×2) + Grep-навигация по trainingRun.ts/smoke.spec.ts
**Tracked-source gate:** все названные аналоги проверены по выводу `git ls-files` (2026-11-20) — git-tracked, зеркальных путей нет
**Pattern extraction date:** 2026-11-20
