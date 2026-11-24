import { describe, expect, it } from 'vitest'
import { activateScenario, activeScenario, LESSON1_SCENARIO, LESSON_CATALOG, SCENARIO_IDS } from './scenario'
import { DEFAULT_LESSON, isLegacyHash, LESSON_SLUGS, parsePath, toPath } from './url'

/**
 * URL-контракт урока (D-55, фаза 4 — финальное состояние, D-54): путь
 * /lesson-N-slug несёт ТОЛЬКО урок; корень/пусто/невалидное клампится к
 * дефолту (T-04-01: парсер никогда не бросает, сравнение литеральное — без
 * нормализации/декодирования); бывшие пути хэш-эпохи (/neuron, /xor) и
 * легаси-хэш #scenario= клампятся к дефолту без 404 (T-04-17: публичные
 * закладки продолжают открывать продукт). Дефолт — урок 1 (DOCS-04: корень
 * ведёт на /lesson-1-line).
 */

describe('url: белый список слагов и клампинг (D-55)', () => {
  it('библиотека — ровно три урока: lesson-1-line, lesson-2-plane, lesson-3-spiral', () => {
    expect([...LESSON_SLUGS]).toEqual(['lesson-1-line', 'lesson-2-plane', 'lesson-3-spiral'])
  })

  it('каждый слаг LESSON_SLUGS → сам себя, без redirect', () => {
    for (const slug of LESSON_SLUGS) {
      expect(parsePath(`/${slug}`)).toEqual({ lesson: slug, redirect: false })
    }
  })

  it("'/' → дефолт с redirect (канонизация корня до первого рендера); дефолт — урок 1 (DOCS-04)", () => {
    expect(parsePath('/')).toEqual({ lesson: DEFAULT_LESSON, redirect: true })
    expect(DEFAULT_LESSON).toBe('lesson-1-line')
    expect(parsePath('/').lesson).toBe('lesson-1-line')
  })

  it("'' → дефолт с redirect", () => {
    expect(parsePath('')).toEqual({ lesson: DEFAULT_LESSON, redirect: true })
  })

  it("'/foo' → кламп к дефолту без 404", () => {
    expect(parsePath('/foo')).toEqual({ lesson: DEFAULT_LESSON, redirect: true })
  })

  it("бывшие пути '/neuron' и '/xor' (хэш-эпоха) → кламп к дефолту с redirect (T-04-17)", () => {
    expect(parsePath('/neuron')).toEqual({ lesson: DEFAULT_LESSON, redirect: true })
    expect(parsePath('/xor')).toEqual({ lesson: DEFAULT_LESSON, redirect: true })
  })

  it('трейлинг-слэш не матчится: сравнение литеральное, без нормализации', () => {
    expect(parsePath('/lesson-1-line/')).toEqual({ lesson: DEFAULT_LESSON, redirect: true })
    expect(parsePath('//lesson-1-line')).toEqual({ lesson: DEFAULT_LESSON, redirect: true })
  })

  it('инъекции и кодирование клампятся к дефолту (T-04-01)', () => {
    expect(parsePath('/lesson-1-<script>')).toEqual({ lesson: DEFAULT_LESSON, redirect: true })
    expect(parsePath('/lesson-1-line?x=1').lesson).toBe(DEFAULT_LESSON)
    expect(parsePath('/%6Cesson-1-line').lesson).toBe(DEFAULT_LESSON)
    expect(parsePath('/LESSON-1-LINE').lesson).toBe(DEFAULT_LESSON)
  })

  it('toPath — каноническая сериализация (только слаг)', () => {
    expect(toPath('lesson-1-line')).toBe('/lesson-1-line')
    expect(toPath('lesson-3-spiral')).toBe('/lesson-3-spiral')
    expect(toPath(DEFAULT_LESSON)).toBe('/lesson-1-line')
  })

  it('легаси-хэш: isLegacyHash распознаёт #scenario=… (включая бывшие neuron/xor), чужой/пустой хэш — нет', () => {
    expect(isLegacyHash('#scenario=xor')).toBe(true)
    expect(isLegacyHash('#scenario=neuron')).toBe(true)
    expect(isLegacyHash('#scenario=bogus')).toBe(true)
    expect(isLegacyHash('#')).toBe(false)
    expect(isLegacyHash('')).toBe(false)
    expect(isLegacyHash('#foo')).toBe(false)
  })
})

describe('url: round-trip полного реестра (04-04, D-55)', () => {
  it('round-trip: toPath(parsePath(/slug)) === /slug для каждого слага уроков', () => {
    for (const slug of LESSON_SLUGS) {
      const parsed = parsePath(`/${slug}`)
      expect(parsed.redirect, `слаг ${slug} каноничен — replaceState не нужен`).toBe(false)
      expect(toPath(parsed.lesson), `round-trip ${slug} замкнут`).toBe(`/${slug}`)
    }
  })

  it('round-trip клампа: невалидное и корень замыкаются на канонический путь дефолта', () => {
    expect(toPath(parsePath('/foo').lesson)).toBe(`/${DEFAULT_LESSON}`)
    expect(toPath(parsePath('/').lesson)).toBe(`/${DEFAULT_LESSON}`)
    expect(toPath(parsePath('/neuron').lesson)).toBe(`/${DEFAULT_LESSON}`)
    expect(toPath(parsePath('/xor').lesson)).toBe(`/${DEFAULT_LESSON}`)
  })
})

describe('url ↔ реестр: инвариант-компаньон (assumption-delta 04)', () => {
  it('каждый слаг LESSON_SLUGS резолвится реестром в спек с совпадающим id', () => {
    for (const slug of LESSON_SLUGS) {
      activateScenario(slug)
      expect(activeScenario().id, `слаг ${slug} → спек с тем же id`).toBe(slug)
    }
  })

  it('реестр — ровно три урока и ровно слаги url: ни лишнего спека, ни слага без спека', () => {
    expect([...SCENARIO_IDS]).toEqual([...LESSON_SLUGS])
    expect(LESSON_CATALOG.map((spec) => spec.id)).toEqual([...LESSON_SLUGS])
  })

  it('одна точка дефолта: невалидный id клампится к уроку 1 (DEFAULT_LESSON = id LESSON1_SCENARIO)', () => {
    activateScenario('bogus')
    expect(activeScenario()).toBe(LESSON1_SCENARIO)
    expect(activeScenario().id).toBe(DEFAULT_LESSON)
    activateScenario('neuron')
    expect(activeScenario().id, 'бывший id не резолвится — кламп к дефолту').toBe(DEFAULT_LESSON)
  })
})
