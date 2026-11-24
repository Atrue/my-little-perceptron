/**
 * URL-контракт урока (D-55, фаза 4): путь /lesson-N-slug — единственный
 * внешний «ввод» приложения; URL несёт ТОЛЬКО урок (состояние прогона не
 * переносится — reload = честный сброс). Корень, пусто, невалидный путь и
 * бывшие пути хэш-эпохи (/neuron, /xor) клампятся к дефолту (threat T-04-01):
 * парсер никогда не бросает, слаг сравнивается литерально с кортежем
 * LESSON_SLUGS — без нормализации и декодирования. Легаси-хэш #scenario=…
 * (включая бывшие значения neuron|xor) клампится к дефолту с replaceState
 * канонического пути — экрана 404 нет (преемственность T-01.1-01; публичные
 * закладки продолжают открывать продукт — T-04-17/D-54: кламп живёт
 * навсегда, сами спеки удалены).
 *
 * Модуль чистый (без DOM): pathname/hash читают run.ts/App до первого
 * рендера, канонизация — history.replaceState на старте (и при выборе урока
 * с 04-04). wouter — библиотека локации; этот контракт он НЕ заменяет.
 */

/** Слаги уроков в пути — белый список «ровно три» (DOCS-03/D-54); слаг
 *  попадает в кортеж только вместе со спеком в реестре (инвариант
 *  round-trip в url.test.ts). */
export const LESSON_SLUGS = ['lesson-1-line', 'lesson-2-plane', 'lesson-3-spiral'] as const
export type LessonSlug = (typeof LESSON_SLUGS)[number]

/** Дефолт библиотеки — урок 1: корень '/' ведёт на него (DOCS-04 — финальный
 *  контракт; одна точка дефолта: DEFAULT_LESSON = id LESSON1_SCENARIO =
 *  кламп реестра). */
export const DEFAULT_LESSON: LessonSlug = 'lesson-1-line'

export interface PathState {
  lesson: LessonSlug
  /** true — pathname не канонический: init-блок делает replaceState(toPath). */
  redirect: boolean
}

/** parsePath: никогда не бросает; валидный слаг → он; '/', '', невалидное
 *  (бывшие пути, инъекция, трейлинг-слэш, query, процент-кодирование —
 *  сравнение литеральное) → дефолт с канонизацией. */
export function parsePath(pathname: string): PathState {
  for (const slug of LESSON_SLUGS) {
    if (pathname === `/${slug}`) return { lesson: slug, redirect: false }
  }
  return { lesson: DEFAULT_LESSON, redirect: pathname !== `/${DEFAULT_LESSON}` }
}

/** toPath: каноническая сериализация — только слаг урока. */
export function toPath(lesson: LessonSlug): string {
  return `/${lesson}`
}

/** Легаси-хэш #scenario=… — вектор подмены носителя (T-04-02) и публичные
 *  закладки хэш-эпохи: кламп к дефолту + replaceState канонического пути,
 *  без 404. Формат хэша умер вместе со спеками neuron/xor (D-54). */
export function isLegacyHash(hash: string): boolean {
  return /^#scenario=/.test(hash)
}
