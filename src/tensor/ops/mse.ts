/**
 * Операция MSE — квадрат ошибки (forward + градиент), D-51: линейные уроки
 * фазы 4 считают честную регрессию (L = (ŷ − y)², n = 1). Зеркально bce.ts
 * (D-34: операция и её градиенты — в одном файле, value-ops-гранулометрия).
 */

/** MSE вперёд (скаляр [1], тензоры-операнды формы [1]): L = (p − t)². */
export function mseForward(p: Float64Array, t: Float64Array): Float64Array {
  const d = p[0]! - t[0]!
  return new Float64Array([d * d])
}

/** ∂L/∂p = 2(p − t) (скаляр [1]). */
export function mseGradP(p: Float64Array, t: Float64Array): Float64Array {
  return new Float64Array([2 * (p[0]! - t[0]!)])
}
