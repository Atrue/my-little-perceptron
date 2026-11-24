/**
 * URL-контракт урока (D-55, фаза 4): путь /lesson-N-slug — единственный
 * внешний «ввод» приложения; URL несёт ТОЛЬКО урок (состояние прогона не
 * переносится — reload = честный сброс). Корень, пусто и невалидный путь
 * клампятся к дефолту (threat T-04-01): парсер никогда не бросает, слаг
 * сравнивается литерально с кортежем LESSON_SLUGS — без нормализации и
 * декодирования. Легаси-хэш #scenario=neuron|xor клампится к дефолту с
 * replaceState канонического пути — экрана 404 нет (преемственность
 * T-01.1-01; сам хэш-формат умирает в 04-06 вместе со спеками neuron/xor).
 *
 * Модуль чистый (без DOM): pathname/hash читают run.ts/App до первого
 * рендера, канонизация — history.replaceState на старте (и при выборе урока
 * с 04-04). wouter — библиотека локации; этот контракт он НЕ заменяет.
 */

/** Слаги уроков в пути — ТОЛЬКО те, чей спек уже в реестре (инвариант
 *  round-trip в url.test.ts: слаг без спека в кортеже запрещён; 04-02
 *  докладывает lesson-2-plane/lesson-3-spiral вместе со спеками). */
export const LESSON_SLUGS = ['lesson-1-line', 'lesson-2-plane', 'lesson-3-spiral'] as const
export type LessonSlug = (typeof LESSON_SLUGS)[number]

/** Легаси-слаги хэш-эпохи #scenario= — живут до 04-06 (D-54). */
export const LEGACY_SLUGS = ['neuron', 'xor'] as const
export type LegacySlug = (typeof LEGACY_SLUGS)[number]

/** Интерим-дефолт до 04-06 — neuron (финальный контракт: lesson-1-line). */
export const DEFAULT_LESSON: LessonSlug | LegacySlug = 'neuron'

export interface PathState {
  lesson: LessonSlug | LegacySlug
  /** true — pathname не канонический: init-блок делает replaceState(toPath). */
  redirect: boolean
}

/** parsePath: никогда не бросает; валидный слаг → он; '/', '', невалидное
 *  (инъекция, трейлинг-слэш, query, процент-кодирование — сравнение
 *  литеральное) → дефолт с канонизацией. */
export function parsePath(pathname: string): PathState {
  for (const slug of LESSON_SLUGS) {
    if (pathname === `/${slug}`) return { lesson: slug, redirect: false }
  }
  return { lesson: DEFAULT_LESSON, redirect: pathname !== `/${DEFAULT_LESSON}` }
}

/** toPath: каноническая сериализация — только слаг урока. */
export function toPath(lesson: LessonSlug | LegacySlug): string {
  return `/${lesson}`
}

/** Легаси-хэш #scenario=… — вектор подмены носителя (T-04-02): кламп к
 *  дефолту + replaceState канонического пути, без 404. */
export function isLegacyHash(hash: string): boolean {
  return /^#scenario=/.test(hash)
}
