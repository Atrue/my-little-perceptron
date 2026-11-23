/**
 * Модульный синглтон — единственный реактивный корень прогона (R4).
 *
 * Активный урок фиксируется по URL ДО создания прогона (D-31/D-55: дефолт
 * neuron — интерим до 04-06; путь /lesson-1-line выбирает урок 1):
 * parsePath клампит невалидное к дефолту (T-04-01), url.ts остаётся чистым
 * модулем — DOM читается только здесь. Модули UI, строящие таблицы на init
 * (compGraph/chainLinks), импортируются после run.ts — activeScenario()
 * возвращает уже зафиксированный сценарий.
 */

import { activateScenario, activeScenario } from './scenario'
import { TrainingRun } from './trainingRun'
import { parsePath } from './url'

const pathname = typeof window === 'undefined' ? '/' : window.location.pathname
activateScenario(parsePath(pathname).lesson)

export const run = new TrainingRun(activeScenario())
