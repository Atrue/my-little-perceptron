import { readdirSync, readFileSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * СЦЕНАРИЙ-ГЕЙТ (04-08; решение владельца «б»): класс «модульное состояние от
 * реестра» закрыт машинным правилом. До плана таблицы графа/цепочки/истории
 * были модульными константами по уроку открытия на импорте (допущение 01.1
 * «смена урока = reload») — D-59 меняет урок без перезагрузки, таблицы
 * старого урока протухали, и 9-й «Шаг» ронял приложение (WINDOWS #7).
 *
 * Правила — ТОЛЬКО бинарные факты, без порогов и списков исключений (образец
 * стиля — structure.test.ts; сам он по контракту D-34 не редактируется):
 *   S1: src/ui и src/run/history (не-тесты) не вызывает activeScenario() —
 *       урок UI читает из прогона (useRunSlice) или из контекста таблиц
 *       урока (useScenario); построители истории получают спек прогона
 *       явным аргументом. Слой истории входит в S1 потому же, что и в S2:
 *       S2 ловит лишь вызов строителя БЕЗ аргумента — модульная таблица
 *       history с явным activeScenario() ускользнула бы от S2 (must_have
 *       04-08: «модульных констант-производных от activeScenario() в src/ui
 *       и src/run/history не остаётся»);
 *   S2: в src/ui и src/run (не-тесты) нет модульных таблиц без спека —
 *       строители таблиц на верхнем уровне модуля вызываются только с
 *       явным аргументом;
 *   S3: src/ui (не-тесты) не держит модульного мемо по спеку (WeakMap) —
 *       время жизни таблиц = время жизни урока (React-контекст с ключом).
 *
 * S1 смотрит и в комментарии: строка «таблицы строятся из activeScenario()»
 * в шапке модуля после плана — ложь, которая вводит в заблуждение так же,
 * как вызов. Негативы сканера проверяются фикстурами того же файла.
 */

const SRC_DIR = fileURLToPath(new URL('../../', import.meta.url))
const TEST_FILE = /\.test\.tsx?$/

function listSources(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) out.push(...listSources(full))
    else if (/\.tsx?$/.test(name) && !TEST_FILE.test(name)) out.push(full)
  }
  return out
}

const UI_SOURCES = listSources(join(SRC_DIR, 'ui'))
const HISTORY_SOURCES = listSources(join(SRC_DIR, 'run/history'))
const RUN_SOURCES = listSources(join(SRC_DIR, 'run'))
/** Слои без реестра (S1): UI и история урока — урок приходит спеком прогона. */
const REGISTRY_FREE_SOURCES = [...UI_SOURCES, ...HISTORY_SOURCES]

/** Строители производных урока — вызываются только с явным спеком/таблицами.
 *  Звеньевых строителей в списке нет — они удалены (D-64 п.1). */
const TABLE_BUILDERS = [
  'buildScenarioTables',
  'buildGraph',
  'buildInventory',
  'frameGeometry',
  'frameOfNode',
  'graphBounds',
]

/** S1: вызов реестра (включая комментарии — см. шапку). */
const REGISTRY_CALL = /activeScenario\(/
/** S2: `const X(: T)? = <строитель>()` в начале строки — модульная таблица без спека. */
const SPEC_LESS_TABLE = new RegExp(`^(?:export )?const [A-Za-z_$][\\w$]*(?:: [^=\\n]+)? = (?:${TABLE_BUILDERS.join('|')})\\(\\)`, 'm')
/** S3: модульный мемо по спеку. */
const MODULE_MEMO = /new WeakMap/

/** Нарушения одного файла (путь — для читаемых сообщений). */
function violationsOf(rel: string, text: string): string[] {
  const out: string[] = []
  if (REGISTRY_CALL.test(text)) out.push(`${rel}: S1 — вызов activeScenario()`)
  if (SPEC_LESS_TABLE.test(text)) out.push(`${rel}: S2 — модульная таблица без спека`)
  if (MODULE_MEMO.test(text)) out.push(`${rel}: S3 — модульный мемо (new WeakMap)`)
  return out
}

/** Нарушения одного правила в файлах; пусто = правило зелёное. */
function violationsWhere(files: readonly string[], rule: 'S1' | 'S2' | 'S3'): string[] {
  const out: string[] = []
  for (const file of files) {
    const text = readFileSync(file, 'utf8')
    out.push(...violationsOf(relative(SRC_DIR, file), text).filter((v) => v.includes(`: ${rule} —`)))
  }
  return out
}

describe('СЦЕНАРИЙ-ГЕЙТ: UI без реестра и модульных таблиц урока (04-08)', () => {
  it('S1: в src/ui и src/run/history (не-тесты) нет вызовов activeScenario()', () => {
    expect(
      violationsWhere(REGISTRY_FREE_SOURCES, 'S1'),
      'UI читает урок из прогона/контекста, история — из спека/серий прогона, не из реестра',
    ).toEqual([])
  })

  it('сканер смотрит реальные файлы: слои без реестра непусты, тесты исключены, мёртвых модулей истории нет', () => {
    expect(REGISTRY_FREE_SOURCES.length).toBeGreaterThan(10)
    // ряды истории звена удалены (D-64 п.1): модулей series/linkHistory в
    // src/run/history больше нет — гейт ОТСУТСТВИЯ (инверсия гейта 04-08)
    expect(
      HISTORY_SOURCES.some(
        (f) => f.endsWith(join('run', 'history', 'series.ts')) || f.endsWith(join('run', 'history', 'linkHistory.ts')),
      ),
      'мёртвых звеньевых модулей истории нет (D-64 п.1)',
    ).toBe(false)
    expect(HISTORY_SOURCES.length).toBeGreaterThan(0)
    expect(REGISTRY_FREE_SOURCES.every((f) => !TEST_FILE.test(f)), 'тестовые файлы вне сканирования').toBe(true)
    expect(RUN_SOURCES.length).toBeGreaterThan(HISTORY_SOURCES.length)
  })

  it('S2: в src/ui и src/run (не-тесты) нет модульных таблиц без спека', () => {
    expect(violationsWhere([...UI_SOURCES, ...RUN_SOURCES], 'S2'), 'таблицы строятся с явным спеком').toEqual([])
  })

  it('S3: в src/ui (не-тесты) нет модульного мемо по спеку (new WeakMap)', () => {
    expect(violationsWhere(UI_SOURCES, 'S3'), 'время жизни таблиц = время жизни урока').toEqual([])
  })

  it('сканер: негативы ловятся (S1 — включая комментарий), легальные конструкции не затрагиваются', () => {
    // S1 — вызов в коде и упоминание в комментарии
    expect(violationsOf('a.ts', 'const FIRST = activeScenario().render.layerSymbols[0]!\n')).toEqual([
      'a.ts: S1 — вызов activeScenario()',
    ])
    expect(violationsOf('a.ts', ' * константы строятся из activeScenario() на импорте\n')).toEqual([
      'a.ts: S1 — вызов activeScenario()',
    ])
    // S1 — модульная таблица history с ЯВНЫМ activeScenario(): S2 её не
    // видит (строитель вне списка TABLE_BUILDERS), ловит S1
    expect(violationsOf('a.ts', 'export const GEOMETRY = sessionGeometryOf(activeScenario())\n')).toEqual([
      'a.ts: S1 — вызов activeScenario()',
    ])
    // S2 — модульная таблица: строители плана и 04-08, с типом и без, экспорт
    expect(violationsOf('a.ts', 'const INVENTORY = buildInventory()\n')).toEqual(['a.ts: S2 — модульная таблица без спека'])
    expect(violationsOf('a.ts', 'export const INVENTORY: GraphInventory = buildInventory()\n')).toEqual([
      'a.ts: S2 — модульная таблица без спека',
    ])
    expect(violationsOf('a.ts', 'const FRAMES: readonly FrameBox[] = frameGeometry()\n')).toEqual([
      'a.ts: S2 — модульная таблица без спека',
    ])
    expect(violationsOf('a.ts', 'const BOUNDS: { readonly w: number; readonly h: number } = graphBounds()\n')).toEqual([
      'a.ts: S2 — модульная таблица без спека',
    ])
    expect(violationsOf('a.ts', 'const T = buildScenarioTables()\n')).toEqual(['a.ts: S2 — модульная таблица без спека'])
    // S3 — отклонённый владельцем модульный мемо по спеку
    expect(violationsOf('a.ts', 'const memo = new WeakMap<ScenarioModel, ScenarioTables>()\n')).toEqual([
      'a.ts: S3 — модульный мемо (new WeakMap)',
    ])
    // всё нарушение сразу
    expect(violationsOf('a.ts', 'const A = buildInventory()\nconst m = new WeakMap()\n// x = activeScenario()\n')).toHaveLength(3)

    // легальные конструкции: строители с явным аргументом (в т.ч. на верхнем
    // уровне модуля), статические коллекции, локальные вызовы внутри функций
    const legal = [
      'const tables = buildScenarioTables(spec)',
      'export const FRAMES: readonly FrameBox[] = frameGeometry(spec)',
      '  const local = buildGraph(spec)',
      'const EMPTY: ReadonlySet<string> = new Set<string>()',
      'const nodeById = new Map(nodes.map((n) => [n.id, n]))',
      'const ZOOM_MIN = 0.5',
      '// реестр не читается: урок приходит спеком',
    ].join('\n')
    expect(violationsOf('ok.ts', legal)).toEqual([])
  })
})
