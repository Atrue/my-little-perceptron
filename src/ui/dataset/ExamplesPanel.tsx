import { useLayoutEffect, useRef } from 'react'
import { useRunSlice } from '../../run/useRunSlice'
import { formatKey } from '../../format'
import { Card, CardAction, CardHeader, CardTitle } from '../kit'
import { SubscriptText } from '../typography/SubscriptText'
import { datasetColumns } from './datasetColumns'
import { useScenario } from '../scenario/ScenarioProvider'

/**
 * «Примеры» (4.1 п.10 — режимы D-60..D-63 разобраны): карточка — ТОЛЬКО
 * таблица датасета; kit Tabs удалены (панель остаётся в ките — потребителя
 * больше нет, tree-shaking снимет с бандла), ScatterView — отдельная
 * карточка «График» каркаса (App, план 05 Task 2). Колонки = переменные
 * урока (datasetColumns), у пройденных текущей эпохи ŷ + вердикт ✓/✗
 * (per-loss предикат движка), мета-строка datasetMeta.note — постоянная
 * под шапкой. Текущий пример подсвечен travel-гало строки (useLayoutEffect
 * до отрисовки — первый кадр без анимации, далее transition 250 мс;
 * deps [sampleIndex] — цель = геометрия структуры). Таблица скроллится
 * внутри карточки (высоты — от каркаса main); строки — индикаторы, НЕ
 * навигация (forward-only, D-62). testid samples-panel/sample-row и классы
 * вердиктов сохранены — контракт e2e. Данные — только опубликованные срезы
 * прогона (sampleHistory текущего runId+epoch); новых вычислений нет.
 */
export function ExamplesPanel() {
  const sampleIndex = useRunSlice((r) => r.sampleIndex)
  const runId = useRunSlice((r) => r.runId)
  const epoch = useRunSlice((r) => r.epoch)
  const history = useRunSlice((r) => r.sampleHistory)
  const { spec } = useScenario()
  const columns = datasetColumns(spec)
  const wrapRef = useRef<HTMLDivElement>(null)
  const haloRef = useRef<HTMLDivElement>(null)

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
  }, [sampleIndex])

  return (
    <Card aria-label="Примеры" data-testid="samples-panel" className="min-h-[160px] xl:col-span-4 xl:h-56">
      <CardHeader>
        <span className="icon" aria-hidden="true">
          target
        </span>
        <CardTitle>Примеры</CardTitle>
        <CardAction className="ui-label">{spec.datasetLabel}</CardAction>
      </CardHeader>
      {/* мета-строка описания датасета (datasetMeta.note) — постоянная под
          шапкой (у спирали — описание генерации, у линейных — диапазон);
          вес 400 (ui-label 400) */}
      {spec.datasetMeta !== undefined && (
        <p className="ui-label font-normal text-on-surface-variant">{spec.datasetMeta.note}</p>
      )}
      {/* внутренний скролл таблицы (п.10): высоты — от каркаса (ряд
          xl:h-56); wrap несёт гало и горизонтальный скролл колонок */}
      <div className="screen-scroll min-h-0 flex-1 overflow-auto">
        <div className="samples-table-wrap" ref={wrapRef}>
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
      </div>
    </Card>
  )
}
