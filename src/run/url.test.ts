import { describe, expect, it } from 'vitest'
import { SCENARIO_IDS, activateScenario, activeScenario } from './scenario'
import { DEFAULT_LESSON, isLegacyHash, LEGACY_SLUGS, LESSON_SLUGS, parsePath, toPath } from './url'

/**
 * URL-контракт урока (D-55, фаза 4): путь /lesson-N-slug несёт ТОЛЬКО урок;
 * корень/пусто/невалидное клампится к дефолту (T-04-01: парсер никогда не
 * бросает, сравнение литеральное — без нормализации/декодирования);
 * легаси-хэш #scenario= распознаётся и клампится без 404 (T-01.1-01,
 * преемственность). Интерим: DEFAULT_LESSON = neuron до 04-06; LESSON_SLUGS
 * достиг финальных 3 уроков (04-02) — слаги приходят вместе со спеками
 * (инвариант round-trip ниже краснеет при их рассинхроне).
 */

describe('url: белый список слагов и клампинг (D-55)', () => {
  it('каждый слаг LESSON_SLUGS → сам себя, без redirect', () => {
    expect([...LESSON_SLUGS]).toEqual(['lesson-1-line', 'lesson-2-plane', 'lesson-3-spiral'])
    for (const slug of LESSON_SLUGS) {
      expect(parsePath(`/${slug}`)).toEqual({ lesson: slug, redirect: false })
    }
  })

  it("'/' → дефолт с redirect (канонизация корня до первого рендера)", () => {
    expect(parsePath('/')).toEqual({ lesson: DEFAULT_LESSON, redirect: true })
    expect(DEFAULT_LESSON).toBe('neuron')
  })

  it("'' → дефолт с redirect", () => {
    expect(parsePath('')).toEqual({ lesson: DEFAULT_LESSON, redirect: true })
  })

  it("'/foo' → кламп к дефолту без 404", () => {
    expect(parsePath('/foo')).toEqual({ lesson: DEFAULT_LESSON, redirect: true })
  })

  it("'/lesson-2-plane' → резолвится (спек и слаг пришли вместе, 04-02)", () => {
    expect(parsePath('/lesson-2-plane')).toEqual({ lesson: 'lesson-2-plane', redirect: false })
  })

  it("'/lesson-3-spiral' → резолвится (спек и слаг пришли вместе, 04-02; кортеж достигает финальных 3 уроков)", () => {
    expect(parsePath('/lesson-3-spiral')).toEqual({ lesson: 'lesson-3-spiral', redirect: false })
  })

  it('трейлинг-слэш не матчится: сравнение литеральное, без нормализации', () => {
    expect(parsePath('/lesson-1-line/')).toEqual({ lesson: DEFAULT_LESSON, redirect: true })
    expect(parsePath('//lesson-1-line')).toEqual({ lesson: DEFAULT_LESSON, redirect: true })
  })

  it('инъекции и кодирование клампятся к дефолту (T-04-01)', () => {
    expect(parsePath('/lesson-1-<script>')).toEqual({ lesson: DEFAULT_LESSON, redirect: true })
    expect(parsePath('/lesson-1-line?x=1').lesson).toBe(DEFAULT_LESSON)
    expect(parsePath('/%6Cesson-1-line').lesson).toBe(DEFAULT_LESSON)
  })

  it('toPath — каноническая сериализация (только слаг)', () => {
    expect(toPath('lesson-1-line')).toBe('/lesson-1-line')
    expect(toPath('neuron')).toBe('/neuron')
  })

  it('легаси-хэш: isLegacyHash распознаёт #scenario=…, чужой/пустой хэш — нет', () => {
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

  it('round-trip интерим-набора (5 записей): дефолт замыкает легаси-путь, невалидное клампится', () => {
    // интерим до 04-06: DEFAULT_LESSON = neuron, поэтому '/neuron' —
    // канонический путь дефолта и round-trip замкнут (после 04-06 дефолтом
    // станет lesson-1-line — инвариант перепишет сам себя)
    expect(toPath(parsePath('/neuron').lesson)).toBe('/neuron')
    expect(parsePath('/neuron').redirect).toBe(false)
    expect(toPath(parsePath('/foo').lesson)).toBe(`/${DEFAULT_LESSON}`)
    expect(toPath(parsePath('/').lesson)).toBe(`/${DEFAULT_LESSON}`)
  })
})

describe('url ↔ реестр: инвариант-компаньон (assumption-delta 04)', () => {
  it('каждый слаг LESSON_SLUGS ∪ LEGACY_SLUGS резолвится реестром в спек с совпадающим id', () => {
    for (const slug of [...LESSON_SLUGS, ...LEGACY_SLUGS]) {
      activateScenario(slug)
      expect(activeScenario().id, `слаг ${slug} → спек с тем же id`).toBe(slug)
    }
  })

  it('обратно: каждый спек реестра имеет слаг в кортежах url (спека без слага нет)', () => {
    const union = new Set<string>([...LESSON_SLUGS, ...LEGACY_SLUGS])
    expect(SCENARIO_IDS.length, 'реестр не пуст').toBeGreaterThan(0)
    for (const id of SCENARIO_IDS) {
      expect(union.has(id), `id реестра «${id}» есть в белом списке url`).toBe(true)
    }
  })
})
