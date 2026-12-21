---
phase: "04"
slug: "stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-11-25"
---

# Phase 04 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| URL браузера → SPA | pathname/hash/query — единственный «внешний ввод» фазы: пользователь и закладки могут подставить произвольный путь/хэш; приложение — статическая SPA без сервера (NFR-03) | slug пути, легаси-хэш `#scenario=`, query-параметры |
| npm-реестр → сборка | supply-chain установок фазы (wouter, radix dropdown/tabs) | пакеты с постинсталл-поверхностью |
| Данные спеков → рендер | константы сценариев (датасеты, формулы) рендерятся в SVG/DOM | числа и литералы спеков, без пользовательского ввода |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-04-01 | Tampering | parsePath (pathname — внешний ввод) | high | mitigate | Белый список литеральных слагов `LESSON_SLUGS` (url.ts:22, union), невалидное клампится к дефолту, парсер никогда не бросает (20 parsePath-кейсов в url.test.ts); рендер — React-текст, innerHTML не используется (grep src/: только запрещающий комментарий) | closed |
| T-04-02 | Tampering | легаси-хэш #scenario= как вектор подмены носителя | medium | mitigate | isLegacyHash (url.ts:54) → кламп к дефолту + replaceState канонического пути; e2e-проверки клампа легаси-хэшей (04-06 D6) | closed |
| T-04-03 | Tampering | пересъём эталонов без независимой верификации | high | mitigate | central-difference gradcheck зелёный до self-capture; ETALON_LESSON1_SAMPLE_1 — единственный эталон (etalon.test.ts, gradcheck.test.ts, rel ≤ 1e-6) | closed |
| T-04-04 | Tampering | swapLesson без канонизации URL | medium | mitigate | URL — источник истины: единый кодовый путь URL→swapLesson (04-04 D2); прямой pushState в UI не используется | closed |
| T-04-05 | Tampering | дрейф сида/параметров seed-генератора спирали | high | mitigate | Параметры и сид — буквальные константы спека; юнит-гейт бит-идентичности повторной генерации (04-02 D4) | closed |
| T-04-06 | Tampering | потеря точности стартовых весов при переносе | medium | mitigate | Буквальные константы полной точности, бит-идентичность mulberry32(5)±0.25 (04-02 D4); гейт сходимости | closed |
| T-04-07 | Tampering | подгонка сходимости ослаблением гейта | medium | mitigate | Гейт сходимости написан ДО спека (TDD), пороги из эмпирики ресёрча закоммичены в RED и не менялись (04-02 D3) | closed |
| T-04-08 | Tampering | CLI-генерации тянут непрошенные пакеты | medium | mitigate | git diff package.json = ровно 2 утверждённые строки (04-03 D1/D2, гейт KIT-DT-CLEAN) | closed |
| T-04-09 | Tampering | CLI пишет вне src/ui/kit/ | medium | mitigate | components.json aliases замыкают CLI в кит; чистая генерация, только баррел (04-03 D1/D2) | closed |
| T-04-10 | Tampering | рассинхрон URL ↔ активный урок | high | mitigate | Единственный кодовый путь: меню → navigate+swapLesson, popstate → parsePath → swapLesson (04-04 D1/D2, e2e-ассерты согласованности) | closed |
| T-04-11 | Tampering | невалидный путь через popstate открывает несуществующий урок | medium | mitigate | parsePath клампит на каждом popstate (никогда не бросает); round-trip инвариант реестра (04-01 D3) | closed |
| T-04-12 | Denial of Service | глобальные хоткеи срабатывают при управлении меню | medium | mitigate | Guard виджета в keydown-слушателе; открытое меню глотает «→» (04-04 D4, e2e) | closed |
| T-04-13 | Tampering | XSS-поверхность SVG scatter (атрибуты из данных) | high | mitigate | Данные точек — только константы спека; рендер React-текстом; grep src/: 0 использований innerHTML/dangerouslySetInnerHTML (AGENTS №5) | closed |
| T-04-14 | Tampering | scatter-анимации вне reduced-motion/print гейтов | medium | mitigate | .sample-scatter-halo в обоих глобальных гейтах index.css:937 (04-05 D8, e2e emulateMedia) | closed |
| T-04-15 | Tampering | раскладка scatter зависит от DOM-измерений | medium | mitigate | scatterLayout — чистая функция, бит-идентичность при повторе (04-05 D3) | closed |
| T-04-16 (04-06) | Tampering | удаление эталонов/спеков до подтверждения захвата | high | mitigate | ETALON зелёный до git rm (04-06 D5: эталон сохранён единственным, движок и freeze не тронуты) | closed |
| T-04-17 (04-06) | Tampering | публичные легаси-ссылки дают 404 после удаления | high | mitigate | isLegacyHash-кламп сохранён навсегда; бывшие пути /neuron /xor → кламп к дефолту без 404 (04-06 D6); корень → /lesson-1-line до первого рендера | closed |
| T-04-18 (04-06) | Tampering | «мёртвые» остатки удалённых сценариев | medium | mitigate | Гейт D54-REMOVED (отрицательные rg по идентификаторам в src и e2e, 04-06 D5) | closed |
| T-04-19 (04-07) | Tampering | доки расходятся с кодом | medium | mitigate | Правки только из SUMMARY исполненных планов; гейты DOCS-SYNC/CRITERION-1-REVISED в 5 файлах (04-07 D1–D5) | closed |
| T-04-16 (04-08) | Tampering | протухшие таблицы при смене урока (краш за пределами старого урока) | high | mitigate | Дестрой по ключу урока, провайдер key=spec.id; e2e 37–38 со слушателем pageerror + RED-доказательство краша на 283dbfc (04-08 D1) | closed |
| T-04-17 (04-08) | Tampering | canonicalRedirect отражает вход URL (path traversal / open redirect) | medium | mitigate | В URL только toPath(lesson) белого списка; parsePath без декодирования; юнит-таблица инъекций url.test.ts:134–141 (//evil.example, %2F%2F, CRLF-инъекция) (04-08 D3) | closed |
| T-04-18 (04-08) | Tampering | зацикливание uSES при нестабильной идентичности таблиц | medium | mitigate | Таблицы memo по спеку прогона; e2e-двойной прогон бит-идентичен (04-08 D2) | closed |
| T-04-19 (04-08) | Tampering (a11y) | перемонтирование шапки роняет фокус с триггера меню | medium | mitigate | LessonMenu вне ключа провайдера; e2e ассертуют возврат фокуса (04-08 D1) | closed |
| T-04-SC (все 8 планов) | Tampering | npm installs (supply chain) | high | mitigate | package.json: точные пины без caret (wouter 3.13.0, @radix-ui/react-dropdown-menu 2.2.1, @radix-ui/react-tabs 1.2.1); wouter и radix — легитимность сверена и апрувнута владельцем на план-ревью (blocking-human чекпойнты); постинсталл-скриптов нет; планы 04-02/04-04/04-05/04-06/04-07/04-08 пакетов не ставят | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|

No accepted risks.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-11-25 | 23 + 8×SC | 31 | 0 | GLM-5.3-Flash (orchestrator, ASVS L1 grep-depth, short-circuit: register authored at plan time) |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-11-25
