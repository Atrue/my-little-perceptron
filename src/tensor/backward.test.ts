import { describe, expect, it } from 'vitest'
import { F, Tensor } from './index'

/**
 * Цепное правило для loss-узлов mse/bce (ревью CodeRabbit 2026-12-18, PR #3):
 * backward-шаг mse/bce обязан умножать локальную производную ∂L/∂p на
 * out.grad узла. Unit-seed backward() (×1) оставляет биты уроков прежними
 * (NFR-02), а композиция через публичный API (l.add(l).backward()) больше
 * не теряет incoming gradient.
 */
describe('backward: цепное правило mse/bce (композиция через add)', () => {
  it('mse: p.grad через add-композицию = 2 × локальная производная', () => {
    const p = Tensor.of([2], true)
    const t = Tensor.of([1])
    const l = F.mse(p, t)
    const s = l.add(l)
    s.backward()
    // локальная ∂L/∂p = 2(ŷ − y) = 2·(2 − 1) = 2; out.grad на L-узле = 2 → 4
    expect(p.grad).not.toBeNull()
    expect(p.grad![0]).toBe(4)
  })

  it('mse: unit-seed backward() — локальная производная без изменений (биты уроков)', () => {
    const p = Tensor.of([2], true)
    const t = Tensor.of([1])
    const l = F.mse(p, t)
    l.backward()
    expect(p.grad![0]).toBe(2)
  })

  it('bce: композиция через add учитывает out.grad', () => {
    const p = Tensor.of([0.8], true)
    const t = Tensor.of([1])
    const l = F.bce(p, t)
    const s = l.add(l)
    s.backward()
    const local = (0.8 - 1) / (0.8 * (1 - 0.8)) // bceGradP: (ŷ − y)/(ŷ(1 − ŷ))
    expect(p.grad).not.toBeNull()
    expect(p.grad![0]).toBeCloseTo(2 * local, 12)
  })
})
