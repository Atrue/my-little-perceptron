---
status: complete
phase: 04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20
source: [04-01-SUMMARY.md, 04-02-SUMMARY.md, 04-03-SUMMARY.md, 04-04-SUMMARY.md, 04-05-SUMMARY.md, 04-06-SUMMARY.md, 04-07-SUMMARY.md, 04-08-SUMMARY.md]
started: 2026-11-25T08:54:46Z
updated: 2026-11-25T08:58:14.130Z
coverage_mode: true
legacy_commit_claims_warning: all 8 SUMMARYs pre-#3968 (commits:/plan_head_before: partially absent) — WARNING, not mismatch
---

## Current Test

[testing complete]

## Tests

### 1. Движок mse/identity (D-51)
expected: Движок mse/identity (D-51): ops, F-слой, backward (порядок p → t), walk/cursor, экспандеры drill-down
result: pass
source: automated
coverage_id: 04-01-D1

### 2. Спек урока 1 + эталон-мостик NFR-02
expected: Спек урока 1 + реестр + эталон-мостик NFR-02 (ETALON_LESSON1_SAMPLE_1, rel ≤ 1e-6; инварианты пошагово=FF и детерминизм)
result: pass
source: automated
coverage_id: 04-01-D2

### 3. URL-контракт путей /lesson-N-slug
expected: URL-контракт путей /lesson-N-slug: parsePath никогда не бросает, кламп без 404, round-trip слаг ↔ спек
result: pass
source: automated
coverage_id: 04-01-D3

### 4. Держатель прогона: swapLesson
expected: Держатель прогона: swapLesson = честный сброс (D-59), подписчики переживают смену
result: pass
source: automated
coverage_id: 04-01-D4

### 5. e2e путь-семантика + /lesson-1-line
expected: e2e: проверки 5/6 на путь-семантике + урок 1 по прямой ссылке /lesson-1-line; двойной прогон бит-идентичен; _redirects закоммичен
result: pass
source: automated
coverage_id: 04-01-D5

### 6. Интерим-экран урока 1
expected: Карточки «Результат»/«Примеры» на уроке 1 остаются нейроновскими 2-входовыми до адаптации — визуальная достаточность интерима
context: Трейсер-план сознательно не трогает ResultPanel/ExamplesPanel (файлы вне Task 2/3) — адаптация карточек под MSE-уроки и 1 вход = планы 04-04/04-05; визуальная достаточность интерима — решение владельца
result: pass

### 7. Урок 2 «10x+y»: спек и гейты
expected: Урок 2 «10x+y»: спек (сетка 3×3, w1=[[2,1]], lr 0.03) + числовые гейты первого шага (ŷ=−3, L=64), учебный момент (0,0) ∂L/∂W=0, сходимость MSE<0.01 к 12-й эпохе
result: pass
source: automated
coverage_id: 04-02-D1

### 8. Путь /lesson-2-plane
expected: Путь /lesson-2-plane резолвится реестром и белым списком (round-trip 04-01 на 4 записях)
result: pass
source: automated
coverage_id: 04-02-D2

### 9. Спиральные гейты TDD
expected: Спиральные гейты написаны ДО спека (tdd, T-04-07): пороги сходимости из эмпирики ресёрча закоммичены в RED и не менялись
result: pass
source: automated
coverage_id: 04-02-D3

### 10. Спек спирали
expected: Спек спирали: датасет spiralSamples() (TF-формула, сид 42, turns 0.75, интерливинг 25+25, шум разводит дубликаты), стартовые веса — буквальные константы полной точности (бит-идентичны mulberry32(5)±0.25), 18 opMeta, граф 62 узла циклами, 7 рамок-нейронов
result: pass
source: automated
coverage_id: 04-02-D4

### 11. Путь /lesson-3-spiral
expected: Путь /lesson-3-spiral резолвится; LESSON_SLUGS = финальные 3 урока; round-trip на 5 интерим-записях
result: pass
source: automated
coverage_id: 04-02-D5

### 12. NFR-01/02 на спирали
expected: NFR-01/02 на спирали параметризацией: «пошагово = FF» (50×18=900 записей бит-бит), детерминизм прогона, многослойный gradcheck (25 параметров, знаки+допуски)
result: pass
source: automated
coverage_id: 04-02-D6

### 13. Читаемость графа спирали
expected: Граф спирали (62 узла / 19 колонок / 7 рамок) визуально читаем на экране — раскладка машинно верна, но «читаема ли плотная сеть глазами» — суждение владельца
context: Пиксельная геометрия (рамки в канве, без пересечений, не-члены не накрыты) проверена throwaway-прогоном frameGeometry/buildGraph и зелёными структурными гейтами; визуальное качество — ревью владельца
result: pass

### 14. kit DropdownMenu
expected: kit DropdownMenu + sanctioned-поставка: ровно 2 radix-пина, D-44-чистая генерация, баррел
result: pass
source: automated
coverage_id: 04-03-D1

### 15. kit Tabs
expected: kit Tabs + чистота вендорной зоны: D-44-заголовок, локальный cn, именные импорты, без lucide/дефолт-экспортов, баррел
result: pass
source: automated
coverage_id: 04-03-D2

### 16. Переключатель уроков
expected: Переключатель уроков (D-57/D-58): kit DropdownMenu из шапки — 3 пункта с именами и мета-формами, текущий aria-checked, галочек «завершён»/disabled/подтверждений нет
result: pass
source: automated
coverage_id: 04-04-D1

### 17. Единый кодовый путь URL→swapLesson
expected: Единый кодовый путь URL→swapLesson: выбор в меню (navigate+swapLesson) и popstate (назад/вперёд) дают согласованные URL/h1/прогон с нуля; document.title обновляется
result: pass
source: automated
coverage_id: 04-04-D2

### 18. Честный сброс D-59
expected: Честный сброс D-59: история сессии/звена старого урока умирает при смене (график лосса пуст, история звена = стартовые константы)
result: pass
source: automated
coverage_id: 04-04-D3

### 19. Клавиатурный приоритет меню
expected: Клавиатурный приоритет: открытое меню глотает → (индикатор шага не двигается), после Esc → исполняет шаг; существующие проверки 7–10 зелёные
result: pass
source: automated
coverage_id: 04-04-D4

### 20. Визуал меню переключателя уроков
expected: Меню уроков выглядит аккуратно: мятная точка-лидер, поверхность popover/radius 4/shadow-panel, max-width 320 + truncate, моно-мета JBM 12
context: Автоматические ассерты покрывают семантику (aria/тексты/URL), но не эстетику surfaces/типографику — визуальная приёмка владельцем (прецедент 04-03 D2)
result: pass

### 21. Переключатель режимов
expected: Переключатель режимов (D-60/D-61/D-63): kit Tabs samples-modes, состав per-урок (спираль без «Формулы» + мета-строка генерации), дефолт «Таблица», сброс к дефолту при смене урока
result: pass
source: automated
coverage_id: 04-05-D1

### 22. Режим «Формула»
expected: Режим «Формула» (линейные уроки): формула datasetMeta крупным моно + мета-строка диапазона, статичная справка
result: pass
source: automated
coverage_id: 04-05-D2

### 23. Раскладка scatterLayout
expected: Чистая раскладка scatterLayout: бит-идентичность при повторе, границы данных ± 1, вырожденные датасеты не бросают, целочисленные тики, классы точек по y
result: pass
source: automated
coverage_id: 04-05-D3

### 24. Режим «График»
expected: Режим «График»: SVG scatter (samples-scatter) — квадратная канва, перекрестие нулей, тики, точки r=4 (нейтральные / pos/neg Okabe-Ito); линия модели, граница и лосс-поверхность НЕ рисуются
result: pass
source: automated
coverage_id: 04-05-D4

### 25. Гало текущего примера
expected: Гало текущего примера (D-62): мятное кольцо на точке текущего сэмпла, переезд по «Шаг», согласованность со строкой таблицы; клик по точке не выбирает пример
result: pass
source: automated
coverage_id: 04-05-D5

### 26. Тултипы точек scatter
expected: Тултипы NumberHint tier-1 на точках: «пример N», координаты моно, цель y, живое ŷ + вердикт
result: pass
source: automated
coverage_id: 04-05-D6

### 27. Вердикт correct per-loss
expected: Вердикт correct per-loss: MSE |ŷ−y| ≤ 0.5 (апрув 04-01 «ж»), BCE — прежний порог 0.5; один предикат на таблицу/тултипы/точность эпохи
result: pass
source: automated
coverage_id: 04-05-D7

### 28. Анимационные гейты
expected: Анимационные гейты (DOCS-05): scatter-гало и приезд панелей гасятся reduced-motion/print; лекционный --diag-scale применяется к подписям scatter
result: pass
source: automated
coverage_id: 04-05-D8

### 29. Визуал режимов «Примеров»
expected: Картинка спирали «как у TF» (0.75 оборота), читаемость Okabe-Ito классов и мятного гало, мобильный тир (скролл таблицы, квадрат scatter, hit-зоны) — UX-03
context: Автоматика доказывает счёт точек/классы/детерминизм растеризации, но не эстетику картинки датасета и мобильную читаемость — решение план-ревью «г» назначает скрин-ревью картинки датасета в UI-REVIEW фазы
result: pass

### 30. e2e живой цикл урока 1
expected: e2e: базовые проверки живого цикла (шаг/полная эпоха/FF-эквивалентность/«Следующая эпоха»/хоткеи/«назад» инертен/«Результат») — на уроке 1 с пинами ETALON_LESSON1_SAMPLE_1; объём эпохи из спека (10×8)
result: pass
source: automated
coverage_id: 04-06-D1

### 31. e2e звенья/граф урока 1
expected: e2e: звенья/граф/drill-проверки на уроке 1 (5 звеньев x→z→ŷ→L→W, история звена, станции/градиенты, тултипы, гало ленты/каскад)
result: pass
source: automated
coverage_id: 04-06-D2

### 32. e2e блок урока 2
expected: e2e: блок урока 2 — таблица «Примеров» (колонки x₁|x₂|z|ŷ|✓, 9 вердиктов), MSE-числа первого сэмпла (ŷ=−3, L=64), учебный момент нулевого входа (∂L/∂W = 0)
result: pass
source: automated
coverage_id: 04-06-D3

### 33. e2e блок урока 3
expected: e2e: блок урока 3 — рамки-нейроны (7 рамок, D-36, коллапс), FF «Запустить эпоху» (900 оп без NaN, экран эпохи), видимый прогресс (точность ≥95% в окне сходимости), scatter-гало, прямая ссылка + reload = тот же старт
result: pass
source: automated
coverage_id: 04-06-D4

### 34. Реестр — ровно 3 урока
expected: D-54: реестр, URL и id-union — ровно 3 урока; git rm neuron.ts/xor.ts; ETALON_LESSON1_SAMPLE_1 — единственный эталон, тело без изменений; движок и freeze не тронуты
result: pass
source: automated
coverage_id: 04-06-D5

### 35. Публичные закладки после удаления
expected: Публичные закладки после удаления носителей: корень → /lesson-1-line до первого рендера; бывшие пути /neuron и /xor, невалидное, легаси-хэши → кламп к уроку 1 без 404 (T-04-17)
result: pass
source: automated
coverage_id: 04-06-D6

### 36. Юниты перепараметризованы
expected: Юнит-тесты перепараметризованы на три урока: инвариант «drill-down = движок» на спирали (32 теста), инварианты «пошагово = FF»/детерминизм, gradcheck mse/identity + bce-спираль
result: pass
source: automated
coverage_id: 04-06-D7

### 37. Карточки под MSE-уроки
expected: Адаптация карточек «Результат»/«Примеры» под MSE-уроки и 1 вход (WINDOWS 4/5): ŷ/L и вердикт per-loss в «Результате», колонки датасета из спека
result: pass
source: automated
coverage_id: 04-06-D8

### 38. Экраны трёх уроков на финальных носителях
expected: Визуальная достаточность экранов трёх уроков: граф спирали (62 узла / 7 рамок, подписи рамок под рёбрами), «Результат»/«Примеры» на уроке 1, сырые 17-значные входы спирали
context: Автоматика доказывает счёт/классы/детерминизм растеризации, но не читаемость плотной сети и эстетику карточек — скрин-ревью владельца (04-02 D7, 04-05 D9)
result: pass

### 39. Кламп легаси-закладок
expected: Легаси-хэши и бывшие пути клампятся к дефолту навсегда — поведенческое обещание после удаления спеков (T-04-17)
context: Кламп реализован префиксом (#scenario=) и белым списком путей — машинно доказано для текущих кейсов; полнота для реальных публичных закладок (фаза не выпускалась) — подтверждает владелец
result: pass

### 40. Журнал решений
expected: Журнал решений каноничен: раздел «Фаза 4» с 13 записями D-51..D-63, фактические константы апрува 04-01, «Отброшено» с альтернативами
result: pass
source: automated
coverage_id: 04-07-D1

### 41. AGENTS.md URL-строка
expected: AGENTS.md URL-строка ревизована по D-55 («URL несёт только урок (слаг пути /lesson-N-slug)»), старый фрагмент `#scenario=` отсутствует
result: pass
source: automated
coverage_id: 04-07-D2

### 42. Критерий 1 ROADMAP + DOCS-03
expected: Критерий 1 ROADMAP + DOCS-03 (AC happy path, шапка v1.3.1) в редакции D-58; формулировки «завершённые отмечаются»/«отмечен завершённым» удалены из обоих файлов
result: pass
source: automated
coverage_id: 04-07-D3

### 43. PROJECT.md
expected: PROJECT.md: Active-строка DOCS-03 синхронизирована (v1.3.1, D-58); глоссарий дополнен 6 терминами фазы в формате таблицы EN/RU/Уровень/UI
result: pass
source: automated
coverage_id: 04-07-D4

### 44. 04-UI-SPEC Component Inventory
expected: 04-UI-SPEC Component Inventory — датированная факт-строка «— 7 компонентов —» с версиями radix и командой генерации
result: pass
source: automated
coverage_id: 04-07-D5

### 45. Контрольный прогон гейтов
expected: Контрольный прогон гейтов фазы после док-правок — код не задет
result: pass
source: automated
coverage_id: 04-07-D6

### 46. Перестройка производных при смене урока
expected: Смена урока (меню и «назад» браузером) перестраивает ВСЕ производные сценария — таблицы графа, звенья, формулу, заголовок «2-3-3-1»/«1-1-1», фокус на триггере меню; шаги за пределами старого урока без pageerror (WINDOWS #7)
result: pass
source: automated
coverage_id: 04-08-D1

### 47. Дестрой по ключу урока
expected: Дестрой по ключу урока: зум графа и коллапс рамки — локальное состояние поддерева, смена урока меню и «назад» сбрасывает (reload-семантика D-59)
result: pass
source: automated
coverage_id: 04-08-D2

### 48. Канонизация URL
expected: Канонизация URL: /lesson-N?query и /lesson-N#hash снимаются replaceState до первого рендера (в т.ч. open-redirect попытка ?next=//evil.example), документ загружается один раз, reload адрес не возвращает (WINDOWS #8)
result: pass
source: automated
coverage_id: 04-08-D3

### 49. Тултипы с формулой подстановки
expected: Тултипы урока 1 с формулой подстановки на всех 8 шагах: ŷ (identity), L (mse), ∂L/∂W (affine-grad через mse-grad/identity-grad) — литералы пинятся к ETALON_LESSON1_SAMPLE_1 (WINDOWS #6)
result: pass
source: automated
coverage_id: 04-08-D4

### 50. Метки форм в заголовке графа
expected: Метки форм «1-1-1»/«2-2-1»/«2-3-3-1» в заголовке карточки графа и aria-label (spec.shapeLabel ?? netShapeOf)
result: pass
source: automated
coverage_id: 04-08-D5

### 51. Модульное состояние от реестра
expected: Класс «модульное состояние от реестра» закрыт машинно: 0 вызовов activeScenario() в src/ui (было 25 в 16 файлах) и src/run/history; 0 модульных таблиц/мемо; провайдер с key=spec.id; гейт со самотестом сканера
result: pass
source: automated
coverage_id: 04-08-D6

### 52. Вычисления не тронуты
expected: Вычисления не тронуты: NFR-02 (эталон урока 1, инварианты «drill-down = движок», «пошагово = FF») и freeze-зона src/tensor/.oxlintrc.json/structure.test.ts без изменений; 273 юнита зелёные
result: pass
source: automated
coverage_id: 04-08-D7

## Summary

total: 52
passed: 52
issues: 0
pending: 0
skipped: 0

## Gaps

[none yet]
