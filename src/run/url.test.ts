import { describe, expect, it } from 'vitest'
import { activateScenario, activeScenario, LESSON1_SCENARIO, LESSON_CATALOG, SCENARIO_IDS } from './scenario'
import { DEFAULT_LESSON, canonicalRedirect, isLegacyHash, LESSON_SLUGS, parsePath, toPath } from './url'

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

describe('url: canonicalRedirect — канонизация query/hash до первого рендера (04-08, WINDOWS #8)', () => {
  it.each([
    // канонический адрес — только точный слаг без query и без хэша
    ['/lesson-1-line', '', '', null],
    ['/lesson-2-plane', '', '', null],
    ['/lesson-3-spiral', '', '', null],
    // query-string на валидном пути снимается (WINDOWS #8: init смотрел лишь на hash)
    ['/lesson-1-line', '?x=1', '', '/lesson-1-line'],
    ['/lesson-2-plane', '', '#frag', '/lesson-2-plane'],
    ['/lesson-3-spiral', '?a=1', '#b', '/lesson-3-spiral'],
    ['/lesson-1-line', '', '#scenario=xor', '/lesson-1-line'],
    // корень, пусто, невалидное и инъекция — кламп к дефолту (T-04-01/T-04-17)
    ['/', '', '', '/lesson-1-line'],
    ['', '', '', '/lesson-1-line'],
    ['/foo', '?a=1', '#b', '/lesson-1-line'],
    ['/lesson-1-<script>', '', '', '/lesson-1-line'],
  ] as const)('canonicalRedirect(%j, %j, %j) → %j', (pathname, search, hash, expected) => {
    expect(canonicalRedirect(pathname, search, hash)).toBe(expected)
  })

  it('в адрес замены попадает только путь белого списка — вход URL не интерполируется (T-04-16/T-04-17)', () => {
    const hostile = [
      '/lesson-1-line?next=//evil.example',
      '/lesson-1-line#//evil.example',
      '/lesson-1-line?x=<script>alert(1)</script>',
      '/lesson-1-line#"><script>',
      '/%2F%2Fevil.example',
      '/..%2F..%2Fetc%2Fpasswd',
      '/lesson-1-line%0d%0aLocation:%20https://evil.example',
      '//evil.example/lesson-1-line',
    ]
    for (const path of hostile) {
      const url = new URL(`https://trainer.example${path}`)
      const target = canonicalRedirect(url.pathname, url.search, url.hash)
      expect(target, `вход ${path}`).toMatch(/^\/lesson-[123]-(line|plane|spiral)$/)
      expect(target, `вход ${path}: подстроки входа нет`).not.toMatch(/evil|script|passwd|Location/i)
    }
  })
})
