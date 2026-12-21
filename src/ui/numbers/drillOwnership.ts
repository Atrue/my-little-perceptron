/**
 * Модель владения кликом drill (план 4.1-20, ревью владельца 2026-12-18
 * блок 2.2 + ответ владельца 3): drill элемента = его СОБСТВЕННЫЙ шаг
 * цепочки презентации («запись шага, где он был активным вычислением»)
 * или константа сэмпла. ГЕЙТА ДОСТУПНОСТИ НЕТ — «кликабельно всё — всегда»
 * (включая начальный экран до первого шага): цель возвращается всегда,
 * когда у узла есть клик; исполненность шага различает РЕЖИМЫ рендера
 * drill (замороженная запись / «н/д»-разбор из спека), не кликабельность.
 * Чистый модуль без React (D-34, fast-refresh-safe): вход — спек + id узла.
 */

import type { ScenarioModel } from '../../run/scenario'
import type { NodeBinding } from '../../run/scenario/types'
import type { DrillSource } from '../../run/types'

/** Шаг гейта биндинга (value-узлы); у «target» шага нет. */
function bindingStep(binding: NodeBinding | undefined): number | undefined {
  return binding !== undefined && 'step' in binding ? binding.step : undefined
}

/**
 * Владелец клика узла графа (спек-данные, без обращения к прогону):
 *  — op-узел: первый шаг цепочки, где станция — anchor или lit при
 *    исполненных опах («где она была активным вычислением»; «+» → s2 даже
 *    при s6-градиенте: клик «+» показывает z = 1 и «ŷ = z + b» на ЛЮБОМ
 *    шаге — symptom-fix UAT 2026-12-18; станции-сиблинги спирали — lit
 *    при anchor [0] (ревью CodeRabbit PR #5): клик op:tanh1[1] открывает
 *    СВОЙ tanh-шаг, а не первый matvec);
 *  — const (x/y): константа сэмпла (значение всегда известно — активный
 *    сэмпл);
 *  — param (W/b): шаг фазы update (значение — живой движок, формула —
 *    update-шага);
 *  — computed value-узел: шаг гейта value-биндинга (b.step — где значение
 *    появилось; ŷ → s3, drill-реф резолвится через resultSym шага).
 * null — узел без вычислимой цели (клик остаётся прежним — запись текущего
 * шага); кликабельность узла определяется спек-данными click, не здесь.
 */
export function drillTargetOf(spec: ScenarioModel, nodeId: string): DrillSource | null {
  const node = spec.render.nodes.find((n) => n.id === nodeId)
  if (node === undefined) return null
  if (node.kind === 'op') {
    const idx = spec.render.steps.findIndex(
      (s) => (s.anchor === nodeId || s.lit.includes(nodeId)) && s.ops.length > 0,
    )
    return idx < 0 ? null : { kind: 'step', step: idx }
  }
  if (node.role === 'const') return { kind: 'constant' }
  if (node.role === 'param') {
    const idx = spec.render.steps.findIndex((s) => s.phase === 'update')
    return idx < 0 ? null : { kind: 'step', step: idx }
  }
  const step = bindingStep(node.value)
  return step === undefined ? null : { kind: 'step', step }
}
