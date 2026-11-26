/**
 * Маршрут walkthrough из спека сети: walked-опы в порядке топологии
 * (перенос из trace.ts телом, D-34): forward (matvec/add на слой;
 * activate только для не-identity слоёв — identity проходная: шага нет,
 * h = zPost, D-64 п.4) → loss → loss-grad → backward (activate-grad только
 * для не-identity слоёв + affine-grad от выхода ко входу) → sgd. loss-grad
 * общий для bce/mse (D-51). Форма: identity-уроки 3K+3, спираль 5K+3.
 */

import type { LayerSpec } from '../model'

/** Walked-оп walkthrough: одна «кнопка Шаг» = один примитив живого движка
 *  (или сгруппированная пара backward-замыканий affine-градиентов — как в
 *  прототипе: add-grad и matvec-grad исполняются одной операцией). */
export type WalkOp =
  | { kind: 'matvec'; layer: number }
  | { kind: 'add'; layer: number }
  | { kind: 'activate'; layer: number; activation: 'tanh' | 'sigmoid' | 'identity' }
  | { kind: 'loss' }
  | { kind: 'loss-grad' }
  | { kind: 'activate-grad'; layer: number }
  | { kind: 'affine-grad'; layer: number }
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
    walk.push({ kind: 'affine-grad', layer: k })
  }
  walk.push({ kind: 'sgd' })
  return walk
}
