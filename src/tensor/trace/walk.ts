/**
 * Маршрут walkthrough из спека сети: walked-опы в порядке топологии
 * (перенос из trace.ts телом, D-34): forward (matvec/add на слой;
 * activate только для не-identity слоёв — identity проходная: шага нет,
 * h = zPost, D-64 п.4) → loss → loss-grad → backward (activate-grad только
 * для не-identity слоёв, затем ПО СЛОЮ: add-grad — градиенты суммы, следующим
 * шагом matvec-grad — градиенты веса/входа; расщепление прежней общей
 * backward-опы — замечание №8 UAT 2026-12-03: backward максимально
 * последователен, один клик «Шаг» = одна backward-опа) → sgd. loss-grad
 * общий для bce/mse (D-51). Форма: identity-уроки 4K+3, спираль 6K+3.
 */

import type { LayerSpec } from '../model'

/** Walked-оп walkthrough: одна «кнопка Шаг» = один примитив живого движка. */
export type WalkOp =
  | { kind: 'matvec'; layer: number }
  | { kind: 'add'; layer: number }
  | { kind: 'activate'; layer: number; activation: 'tanh' | 'sigmoid' | 'identity' }
  | { kind: 'loss' }
  | { kind: 'loss-grad' }
  | { kind: 'activate-grad'; layer: number }
  | { kind: 'add-grad'; layer: number }
  | { kind: 'matvec-grad'; layer: number }
  | { kind: 'sgd' }

/** Walked-опы из спека (порядок = топология; длина = spec.ops.length). */
export function buildWalk(net: readonly LayerSpec[]): readonly WalkOp[] {
  const walk: WalkOp[] = []
  for (let k = 0; k < net.length; k++) {
    walk.push({ kind: 'matvec', layer: k }, { kind: 'add', layer: k })
    const activation = net[k]!.activation
    if (activation !== 'identity') walk.push({ kind: 'activate', layer: k, activation })
  }
  walk.push({ kind: 'loss' }, { kind: 'loss-grad' })
  for (let k = net.length - 1; k >= 0; k--) {
    if (net[k]!.activation !== 'identity') walk.push({ kind: 'activate-grad', layer: k })
    // backward слоя — два последовательных шага (UAT 2026-12-03 №8): сначала
    // add-grad (биас + восходящий градиент), затем matvec-grad (вес + вход) —
    // тот же порядок замыканий, что у прежней общей backward-опы слоя
    walk.push({ kind: 'add-grad', layer: k }, { kind: 'matvec-grad', layer: k })
  }
  walk.push({ kind: 'sgd' })
  return walk
}
