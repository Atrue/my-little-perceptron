import { describe, expect, it } from 'vitest'
import { getRun, run, subscribeRun, swapLesson } from './run'
import { activeScenario } from './scenario'
import { LESSON1_SCENARIO } from './scenario'

/**
 * Держатель прогона (D-59): swapLesson = честный сброс — activateScenario →
 * новый TrainingRun → оповещение общего listener-набора. Подписчики держателя
 * переживают смену урока; история/звенья старого урока умирают (reset() НЕ
 * используется — он сохраняет историю сессии, D-26). Модуль стартует на
 * дефолте url.ts (окружение без DOM: pathname '/' → кламп к дефолту); тесты
 * пинят уроки явно — три урока библиотеки (D-54).
 */

/** Длина цепочки презентации урока 1 (кликов на сэмпл) — из спека, не литерал. */
const STEPS_OF_LESSON1 = LESSON1_SCENARIO.render.steps.length

describe('держатель прогона: swapLesson = честный сброс (D-59)', () => {
  it('фасад run делегирует текущему прогону (импорты потребителей не меняются)', () => {
    swapLesson('lesson-3-spiral')
    expect(run.scenario.id).toBe('lesson-3-spiral')
    expect(getRun().stepInSample).toBe(1)
    run.advance()
    expect(getRun().stepInSample).toBe(2)
    expect(getRun().currentRecord?.op).toBe('matvec')
  })

  it('смена урока: новый TrainingRun у спека урока 1, подписчик пережил смену', () => {
    swapLesson('lesson-2-plane')
    let notified = 0
    const unsubscribe = subscribeRun(() => {
      notified += 1
    })
    const before = getRun()
    swapLesson('lesson-1-line')
    expect(getRun(), 'новый инстанс TrainingRun').not.toBe(before)
    expect(getRun().scenario.id).toBe('lesson-1-line')
    expect(activeScenario().id, 'реестр активирован').toBe('lesson-1-line')
    expect(notified, 'оповещение общего набора при смене').toBeGreaterThanOrEqual(1)
    // подписчик держателя получает события НОВОГО прогона в тот же набор
    const seen = notified
    getRun().advance()
    expect(notified).toBe(seen + 1)
    // фасад тоже смотрит на новый прогон
    expect(run.scenario.id).toBe('lesson-1-line')
    unsubscribe()
  })

  it('история старого урока умирает: новый прогон чист, семантика = reload (не reset)', () => {
    swapLesson('lesson-1-line')
    for (let i = 0; i < 2 * STEPS_OF_LESSON1; i++) getRun().advance()
    expect(getRun().sampleHistory.length, 'у старого урока есть история').toBeGreaterThan(2)
    swapLesson('lesson-2-plane')
    expect(getRun().sampleHistory.length, 'новый прогон — только стартовая запись').toBe(1)
    expect(getRun().epoch).toBe(1)
    expect(getRun().sampleIndex).toBe(0)
    expect(getRun().stepInSample).toBe(1)
    // возврат на урок — прогон с нуля (состояние не переносится)
    swapLesson('lesson-1-line')
    expect(getRun().sampleHistory.length).toBe(1)
    expect(getRun().stepInSample).toBe(1)
  })
})
