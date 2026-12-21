/**
 * SampleCursor — пошаговое исполнение walkthrough (R1, вариант D —
 * recorder-стратегия; перенос из trace.ts телом, D-34): исполняет walked-опы
 * одного сэмпла НА ЖИВОМ движке по одной за advance().
 *
 * Recorder-флаг: onOp-колбэк = режим record:true (пошаговый UI пишет
 * StepRecord после каждой операции); без колбэка = record:false (пакетный
 * fast-forward). Числа идентичны в обоих режимах — код исполнения один.
 */

import { F } from '../functional'
import type { ScenarioNet } from '../model'
import { SGD } from '../optim'
import { Tensor } from '../tensor'
import type { SampleRecorder, SampleTensors } from './types'
import { buildWalk, type WalkOp } from './walk'

export class SampleCursor {
  readonly model: ScenarioNet
  readonly x: Tensor
  readonly y: Tensor
  readonly lr: number
  /** Маршрут сэмпла: примитивы движка в порядке топологии (из спека). */
  readonly walk: readonly WalkOp[]
  readonly tensors: SampleTensors
  /** Значение показательного веса (последний слой, [0,0]) до обновления —
   *  снимок для записи sgd-шага («до → после»). */
  sgdBefore: number | null = null
  private nextOp = 0
  private readonly onOp: SampleRecorder | undefined
  private readonly opt: SGD

  constructor(model: ScenarioNet, x: readonly number[], y: number, lr: number, onOp?: SampleRecorder) {
    this.model = model
    this.x = Tensor.of(x)
    this.y = Tensor.of([y])
    this.lr = lr
    this.walk = buildWalk(model.layers)
    this.onOp = onOp
    this.opt = new SGD(model.params(), lr)
    this.tensors = {
      zPre: new Array(model.layers.length).fill(null),
      zPost: new Array(model.layers.length).fill(null),
      h: new Array(model.layers.length).fill(null),
      L: null,
    }
    // чистые градиенты на каждом сэмпле (zero_grad перед backward, micrograd-цикл)
    for (const p of model.params()) p.zeroGrad()
  }

  get opIndex(): number {
    return this.nextOp
  }

  get done(): boolean {
    return this.nextOp >= this.walk.length
  }

  /** Исполняет СЛЕДУЮЩУЮ операцию живого движка (единый код пошагово/пакетно). */
  advance(): void {
    if (this.done) throw new Error('SampleCursor: сэмпл завершён — создайте новый курсор')
    const op = this.nextOp
    this.nextOp += 1
    this.execWalk(this.walk[op]!)
    this.onOp?.(this, op)
  }

  private execWalk(w: WalkOp): void {
    const t = this.tensors
    const K = this.model.layers.length
    switch (w.kind) {
      case 'matvec': {
        const src = w.layer === 0 ? this.x : t.h[w.layer - 1]!
        t.zPre[w.layer] = this.model.weights[w.layer]!.matmul(src)
        break
      }
      case 'add':
        t.zPost[w.layer] = t.zPre[w.layer]!.add(this.model.biases[w.layer]!)
        // identity-слой — проходной (D-64 п.4): шага activate нет, h = zPost
        // (alias: loss читает h[K-1], mse-grad сеет grad на h — цепь backward
        // сходится бит-в-бит с прежней семантикой identity-активации)
        if (this.model.layers[w.layer]!.activation === 'identity') {
          t.h[w.layer] = t.zPost[w.layer]!
        }
        break
      case 'activate': {
        const act = w.activation
        t.h[w.layer] = act === 'tanh' ? t.zPost[w.layer]!.tanh() : act === 'sigmoid' ? t.zPost[w.layer]!.sigmoid() : t.zPost[w.layer]!.identity()
        break
      }
      case 'loss':
        // диспетчеризация по лоссу спека (D-51): bce — классификация, mse — регрессия
        t.L = this.model.loss.kind === 'mse' ? F.mse(t.h[K - 1]!, this.y) : F.bce(t.h[K - 1]!, this.y)
        break
      case 'loss-grad': {
        // старт backward: сеем ∂L/∂L = 1 и исполняем обратный план лосса (bce|mse)
        const L = t.L!
        L.grad = new Float64Array(1)
        L.grad[0] = 1
        L.runBackward()
        break
      }
      case 'activate-grad':
        t.h[w.layer]!.runBackward()
        break
      case 'add-grad':
        // backward суммы слоя (первый шаг пары, UAT 2026-12-03 №8): градиенты
        // биаса и pre-bias-суммы
        t.zPost[w.layer]!.runBackward()
        break
      case 'matvec-grad':
        // backward матвека слоя (второй шаг пары): веса и вход слоя — тот же
        // порядок вызовов, что у прежней общей backward-опы (zPost → zPre)
        t.zPre[w.layer]!.runBackward()
        break
      case 'sgd': {
        this.sgdBefore = this.model.weights[K - 1]!.data[0]!
        this.opt.step()
        break
      }
    }
  }
}
