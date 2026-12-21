import { useEffect, useLayoutEffect, useRef } from 'react'
import { useRunSlice } from '../../run/useRunSlice'
import { formatKey } from '../../format'
import { Card, CardAction, CardHeader, CardTitle } from '../kit'
import { NumberHint } from '../numbers/NumberHint'
import { SubscriptText } from '../typography/SubscriptText'
import { datasetColumns } from './datasetColumns'
import { useScenario } from '../scenario/ScenarioProvider'

/**
 * min-width колонки (блок 8.2, ревью владельца 2026-12-18, требование 2 —
 * «минимальная ширина столбца — влезает 4–5 цифр»): формат formatKey
 * «−4.000» — 6 глифов mono tabular-nums ≈ 43px + padding 20 → 72px с
 * запасом; fallback 64px, если 1024px-гейт потребует (одна правка
 * константы). Точная цифра — приёмка владельца (🚩 gap-заметки плана 22).
 */
const MIN_COL_PX = 72

/**
 * «Примеры» (4.1 п.10 — режимы D-60..D-63 разобраны): карточка — ТОЛЬКО
 * таблица датасета; kit Tabs удалены (панель остаётся в ките — потребителя
 * больше нет, tree-shaking снимет с бандла), ScatterView — отдельная
 * карточка «График» каркаса (App, план 05 Task 2). Колонки = переменные
 * урока (datasetColumns), у пройденных текущей эпохи живое ŷ — вердикт
 * ✓/✗ удалён (ревью 2026-12-15, план 4.1-13: «вердикт в целом не нужен»).
 * Строки описания датасета под шапкой НЕТ
 * (замечание владельца UAT 2026-12-03 №4: формула — в названии
 * урока; поле описания datasetMeta (note) удалено из контракта с последним
 * потребителем — конвенция D-38). Текущий пример подсвечен travel-гало
 * строки (useLayoutEffect до отрисовки — первый кадр без анимации, далее
 * transition 250 мс; deps [sampleIndex] — цель = геометрия структуры).
 * Таблица скроллится внутри карточки (высоты — от каркаса main, нижний
 * трек xl:h-[300px] — блок 6.1 re-ревью 2026-12-15); строки — индикаторы,
 * НЕ навигация (forward-only, D-62). Смена примера доскроллит до активной
 * строки (блок 8.3 re-ревью 2026-12-15; reduced-motion — мгновенно).
 * Колонный грид (блок 8.2, ревью владельца 2026-12-18, требования 1–6):
 * (1) ширина всех столбцов одинаковая и (6) ширина ячеек/колонок не
 * меняется при появлении значений — table-layout fixed, ширины — функция
 * структуры (CSS); (2) min-width таблицы = число колонок × MIN_COL_PX
 * (данные datasetColumns, без литералов уроков; fixed-layout игнорирует
 * min-width ячеек — ширина задаётся на таблице одной функцией);
 * (3) не влезают все столбцы — горизонтальный скролл wrap (overflow-x
 * auto сохранён); (4) при 1024px 4 колонки видны без горскролла.
 * Hover на ячейку — число целиком ЧЕРЕЗ kit Tooltip: единая radix-обёртка
 * NumberHint (D-40/03-03 — весь Tooltip живёт только в NumberHint.tsx и
 * kit/tooltip; политика владельца, ответы п.4 2026-12-18: «если есть
 * kit-тултип, всегда использовать его. Не должно быть разных вариантов
 * сделать одну вещь» — нативный title НЕ используется). Контент тултипа —
 * «sym = полное число» (HintData { sym, value, formula: null, gradient:
 * null, note: null }); портал в document.body — не клипается
 * overflow-x-контейнером (прецедент тултипов поверх канвы графа). x/y —
 * значения сэмпла из спека, ŷ — по записи (rec.yhat); до появления ŷ —
 * ячейка без тултипа (пустое место стабильно). RU-строк новых нет — sym
 * это метки колонок datasetColumns.
 * testid samples-panel/sample-row сохранены — контракт e2e; вердикт-классы
 * не рендерятся (absence-гейты плана 4.1-13: toHaveCount(0)). Данные —
 * только опубликованные срезы прогона (sampleHistory
 * текущего runId+epoch); новых вычислений нет.
 */
export function ExamplesPanel() {
  const sampleIndex = useRunSlice((r) => r.sampleIndex)
  const runId = useRunSlice((r) => r.runId)
  const epoch = useRunSlice((r) => r.epoch)
  const history = useRunSlice((r) => r.sampleHistory)
  const { spec } = useScenario()
  const columns = datasetColumns(spec)
  // число колонок грида: входы + target + ŷ (требование 2 — min-width
  // таблицы из данных спека, без литералов уроков)
  const columnCount = columns.inputs.length + 2
  const wrapRef = useRef<HTMLDivElement>(null)
  const haloRef = useRef<HTMLDivElement>(null)

  // пройденные примеры текущей эпохи текущего прогона (из per-sample истории)
  const done = new Map<number, { yhat: number }>()
  for (const rec of history) {
    if (rec.kind !== 'sample' || rec.runId !== runId || rec.epoch !== epoch) continue
    done.set(rec.sampleIndex, { yhat: rec.yhat })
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

  // доскролл к активной строке (блок 8.3 re-ревью 2026-12-15): СМЕНА примера —
  // активная строка всегда видима; на монтировании скролла НЕТ — ниже xl
  // таблица стоит после графа, и прокрутка страницы при загрузке уводила
  // от графа (владелец просил скролл при смене, ревью CodeRabbit PR #5).
  // reduced-motion — мгновенно (прецедент автоскролла StepperBand, D-26-era).
  // Чтение DOM — только в эффекте; гало выше не задублировано (offsetTop)
  const prevSampleIndex = useRef<number | null>(null)
  useEffect(() => {
    const prev = prevSampleIndex.current
    prevSampleIndex.current = sampleIndex
    if (prev === null || prev === sampleIndex) return
    const wrap = wrapRef.current
    if (wrap === null) return
    const row = wrap.querySelector(`[data-index="${String(sampleIndex)}"]`)
    if (row === null) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    row.scrollIntoView({ block: 'nearest', behavior: reduce ? 'instant' : 'smooth' })
  }, [sampleIndex])

  return (
    <Card aria-label="Примеры" data-testid="samples-panel" className="min-h-[160px] xl:col-span-4 xl:h-[300px]">
      <CardHeader>
        <span className="icon" aria-hidden="true">
          target
        </span>
        <CardTitle>Примеры</CardTitle>
        <CardAction className="ui-label">{spec.datasetLabel}</CardAction>
      </CardHeader>
      {/* мета-строки описания датасета под шапкой НЕТ (замечание владельца
          UAT 2026-12-03 №4): карточка = шапка + таблица; формула датасета —
          в названии урока, datasetMeta сужен до target (D-38) */}
      {/* внутренний скролл таблицы (п.10): высоты — от каркаса (нижний трек
          xl:h-[300px]); wrap несёт гало и горизонтальный скролл колонок */}
      <div className="screen-scroll min-h-0 flex-1 overflow-auto">
        <div className="samples-table-wrap" ref={wrapRef}>
          <div ref={haloRef} className="samples-row-halo" aria-hidden="true" />
          <table
            className="samples-table num"
            aria-label="Примеры обучающей выборки: переменные по колонкам"
            style={{ minWidth: columnCount * MIN_COL_PX }}
          >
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
                      <NumberHint
                        key={columns.inputs[j]}
                        hint={{ sym: columns.inputs[j]!, value, formula: null, gradient: null, note: null }}
                      >
                        <td>{value}</td>
                      </NumberHint>
                    ))}
                    <NumberHint hint={{ sym: columns.target, value: sample.y, formula: null, gradient: null, note: null }}>
                      <td>{sample.y}</td>
                    </NumberHint>
                    {rec ? (
                      <NumberHint hint={{ sym: 'ŷ', value: rec.yhat, formula: null, gradient: null, note: null }}>
                        <td>
                          <span className="sample-arrive">{formatKey(rec.yhat)}</span>
                        </td>
                      </NumberHint>
                    ) : (
                      <td>·</td>
                    )}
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
