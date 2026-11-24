import { useLayoutEffect, useRef, useState } from 'react'
import { useRunSlice } from '../../run/useRunSlice'
import { activeScenario } from '../../run/scenario'
import { formatKey } from '../../format'
import { Card, CardAction, CardHeader, CardTitle, Tabs, TabsContent, TabsList, TabsTrigger } from '../kit'
import { SubscriptText } from '../typography/SubscriptText'
import { ScatterView } from './ScatterView'
import { datasetColumns } from './datasetColumns'

/**
 * «Примеры» (01.2-05; таблица-датасет — 01.2-07, пункт 8 цикла 2): режимы
 * датасета урока (D-60/D-63, план 04-05) — kit Tabs под шапкой карточки:
 * «Формула» (только линейные, из datasetMeta.formula), «Таблица» (существующий
 * контракт: колонки = переменные урока, адаптивно из спека (datasetColumns) —
 * входы x | x₁, x₂ и цель (y; урок 2 — переменная плоскости z), строки =
 * примеры, гало строки, ŷ/вердикт fade+rise; вердикт per-loss — поле correct
 * движка),
 * «График» (SVG-scatter — ScatterView, план 04-05 Task 2). Дефолт «Таблица»
 * (D-61); смена урока возвращает дефолт (семантика = reload, D-59). У спирали
 * вкладки «Таблица»+«График» и постоянная мета-строка описания генерации
 * (datasetMeta.note) — вкладка «Формула» скрыта (D-60). Текущий пример
 * подсвечен; строки — индикаторы, НЕ навигация (forward-only, D-62).
 *
 * Фаза 3 (ревью владельца 03-05): подсветка текущей строки — гало-оверлей
 * .samples-row-halo (позиция = offsetTop/offsetHeight строки — функция
 * структуры), плавность — CSS-transition 250 мс; deps включают tabsValue:
 * возврат на вкладку «Таблица» перемонтирует строки — гало ставится заново
 * до отрисовки.
 *
 * testid samples-panel/sample-row и классы вердиктов сохранены — контракт
 * e2e-теста 15. Данные — только опубликованные срезы прогона (sampleHistory
 * текущего runId+epoch); новых вычислений нет.
 */

/** Режимы «Примеров» (значения = вкладки kit Tabs; тестиды панелей — D-63). */
type SamplesMode = 'formula' | 'table' | 'scatter'

/** Дефолтный режим карточки (D-61): таблица у всех уроков. */
const DEFAULT_MODE: SamplesMode = 'table'

/** Режим в связке с уроком: чужой lessonId читается дефолтом (сброс D-59 без эффекта). */
type ModeState = { lessonId: string; mode: SamplesMode }

export function ExamplesPanel() {
  const sampleIndex = useRunSlice((r) => r.sampleIndex)
  const runId = useRunSlice((r) => r.runId)
  const epoch = useRunSlice((r) => r.epoch)
  const history = useRunSlice((r) => r.sampleHistory)
  const spec = activeScenario()
  const columns = datasetColumns(spec)
  const wrapRef = useRef<HTMLDivElement>(null)
  const haloRef = useRef<HTMLDivElement>(null)

  // состав вкладок per-урок (D-60): «Формула» — только у линейных (datasetMeta.formula)
  const hasFormula = spec.datasetMeta?.formula !== undefined
  // режим — локальное состояние карточки с привязкой к уроку: смена урока
  // = reload-семантика (D-59) — режим ВЫВОДИТСЯ дефолтом первым кадром
  // (без эффекта/лишнего рендера), явный выбор перезаписывает связку
  const [modeState, setModeState] = useState<ModeState>({ lessonId: spec.id, mode: DEFAULT_MODE })
  const mode: SamplesMode = modeState.lessonId === spec.id ? modeState.mode : DEFAULT_MODE
  const setMode = (next: SamplesMode): void => {
    setModeState({ lessonId: spec.id, mode: next })
  }
  // кламп кадра смены урока: у спирали вкладки «Формула» нет — дефолт без пустого кадра
  const tabsValue: SamplesMode = mode === 'formula' && !hasFormula ? DEFAULT_MODE : mode

  // пройденные примеры текущей эпохи текущего прогона (из per-sample истории)
  const done = new Map<number, { yhat: number; correct: boolean }>()
  for (const rec of history) {
    if (rec.kind !== 'sample' || rec.runId !== runId || rec.epoch !== epoch) continue
    done.set(rec.sampleIndex, { yhat: rec.yhat, correct: rec.correct })
  }

  // travel-гало строки: цель = геометрия текущей строки (offsetTop к wrap —
  // positional-предок); useLayoutEffect ставит до отрисовки (первый кадр
  // без анимации), далее transition перевозит к следующей строке
  useLayoutEffect(() => {
    // панель таблицы смонтирована только в активной вкладке (radix unmount):
    // кламп возвращается к «Таблице» — гало ставится заново до отрисовки
    if (tabsValue !== 'table') return
    const halo = haloRef.current
    const wrap = wrapRef.current
    if (halo === null || wrap === null) return
    const row = wrap.querySelector(`[data-index="${String(sampleIndex)}"]`)
    if (row === null || !(row instanceof HTMLTableRowElement)) {
      halo.style.opacity = '0'
      return
    }
    halo.style.opacity = '1'
    halo.style.height = `${String(row.offsetHeight)}px`
    halo.style.transform = `translateY(${String(row.offsetTop)}px)`
  }, [sampleIndex, tabsValue])

  return (
    <Card aria-label="Примеры" data-testid="samples-panel" className="min-h-[220px]">
      <CardHeader>
        <span className="icon" aria-hidden="true">
          target
        </span>
        <CardTitle>Примеры</CardTitle>
        <CardAction className="ui-label">{spec.datasetLabel}</CardAction>
      </CardHeader>
      <Tabs value={tabsValue} onValueChange={(v) => setMode(v as SamplesMode)}>
        <TabsList variant="line" data-testid="samples-modes">
          {hasFormula && (
            <TabsTrigger value="formula" className="ui-label after:bg-primary">
              Формула
            </TabsTrigger>
          )}
          <TabsTrigger value="table" className="ui-label after:bg-primary">
            Таблица
          </TabsTrigger>
          {/* «График» — режим всех уроков (датасет есть у всех, D-60) */}
          <TabsTrigger value="scatter" className="ui-label after:bg-primary">
            График
          </TabsTrigger>
        </TabsList>
        {/* спираль (D-60): описание генерации — постоянная мета-строка под
            вкладками, видима в обоих режимах; вес 400 (ui-label 400) */}
        {!hasFormula && (
          <p className="ui-label font-normal text-on-surface-variant">{spec.datasetMeta?.note}</p>
        )}
        {hasFormula && (
          <TabsContent
            value="formula"
            data-testid="samples-formula"
            className="sample-arrive flex flex-col items-center justify-center gap-2 bg-surface-container-lowest px-4 py-6"
          >
            {/* статичная справка режима «Формула» (UI-SPEC): формула датасета
                крупным моно (×1.25, tabular-nums, nowrap) + мета-строка
                диапазона; без интерактивных привязок (не формула-хребет) */}
            <p className="num whitespace-nowrap text-on-surface" style={{ fontSize: 'calc(var(--num-size) * 1.25)' }}>
              {spec.datasetMeta?.formula}
            </p>
            <p className="ui-label font-normal text-on-surface-variant">{spec.datasetMeta?.note}</p>
          </TabsContent>
        )}
        <TabsContent value="table" data-testid="samples-table-view">
          <div className="samples-table-wrap sample-arrive" ref={wrapRef}>
            <div ref={haloRef} className="samples-row-halo" aria-hidden="true" />
            <table className="samples-table num" aria-label="Примеры обучающей выборки: переменные по колонкам">
              <thead>
                <tr>
                  {columns.inputs.map((label) => (
                    <th key={label} scope="col" className="ui-label text-on-surface-variant">
                      <SubscriptText text={label} />
                    </th>
                  ))}
                  <th scope="col" className="ui-label text-on-surface-variant">
                    <SubscriptText text={columns.target} />
                  </th>
                  <th scope="col" className="ui-label text-on-surface-variant">
                    ŷ
                  </th>
                  <th scope="col" className="ui-label text-on-surface-variant" aria-label="вердикт">
                    ✓
                  </th>
                </tr>
              </thead>
              <tbody>
                {spec.samples.map((sample, i) => {
                  const rec = done.get(i)
                  const current = i === sampleIndex
                  return (
                    <tr
                      key={sample.x.join(',')}
                      aria-current={current ? 'true' : undefined}
                      data-testid="sample-row"
                      data-index={i}
                      className={`sample-row${current ? ' sample-row-current' : ''}`}
                    >
                      {sample.x.map((value, j) => (
                        <td key={columns.inputs[j]}>{value}</td>
                      ))}
                      <td>{sample.y}</td>
                      <td>
                        {rec ? (
                          <span className="sample-arrive">{formatKey(rec.yhat)}</span>
                        ) : (
                          '·'
                        )}
                      </td>
                      <td>
                        {rec ? (
                          <span
                            className={rec.correct ? 'sample-verdict-ok' : 'sample-verdict-miss'}
                            aria-label={rec.correct ? 'верно' : 'не сошлось'}
                          >
                            {rec.correct ? '✓' : '✗'}
                          </span>
                        ) : null}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </TabsContent>
        {/* «График» — SVG-scatter (ScatterView): квадратная канва, гало
            текущего примера, NumberHint-тултипы; смена режима — fade+rise
            контента (sample-arrive, Анимационный контракт UI-SPEC) */}
        <TabsContent value="scatter">
          <div className="sample-arrive">
            <ScatterView />
          </div>
        </TabsContent>
      </Tabs>
    </Card>
  )
}
