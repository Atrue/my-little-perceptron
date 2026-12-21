# Deferred Items — фаза 4.1

| # | Категория | Пункт | Статус | Отложено | План | Аудит v1.3 |
|---|---|---|---|---|---|---|
| 2 | test-coverage | e2e 18(д) — open-зеркало Collapsible + гейт animation-name (пилот D-40/03-03) — удалено вместе с зоной панели звена (`link-history`) | Закрыто 4.1-07: возвращение НЕ требуется — у kit Collapsible больше нет app-хоста (зона панели звена удалена D-64 п.1, супрессия D-26); пилотные гейты animation-name kit-тултипа живут в e2e 1/17; заголовок и шапка e2e-17 исправлены (Collapsible/open-зеркало убраны из описания) | 2026-11-27 (4.1-02) | 4.1-07 ✓ | resolved |
| 3 | test-coverage | Лекционные скрин-кадры (op-*.lecture.png, epoch-end.lecture.png из старого теста 12) удалены вместе с зоной панели звена | Закрыто 4.1-07: lecture-набор возвращён в baseline (op-05.lecture.png + epoch-end.lecture.png — сводный e2e-41), полный baseline 11 кадров регенерирован, двойной прогон бит-идентичен | 2026-11-27 (4.1-02) | 4.1-07 ✓ | resolved |
| 4 | docs | `src/ui/README.md` строка `graph/` перечисляла `capacity.ts` (удалён в 4.1-03) | Закрыто 4.1-07: README graph/ переписан по факту (без capacity.ts; +valueOverY/фазные группы/автоскролл) | 2026-12-01 (4.1-05) | 4.1-07 ✓ | resolved |

## Deferred Items

- 1 — scope — Мёртвые CSS-классы старой диаграммы-станций (01.2-04) в `src/index.css` (`.diag-sample-marker`, `.diag-feed`, `.diag-plate*`, `.diag-bias-chip*`, `.diag-out-label`, `.diag-node-value` + active-правила) — 0 использований в TSX с 2.1. Сервер selection удалён планом 4.1-02; сами мёртвые классы — pre-existing, вне скоупа задачи (scope boundary), блок помечен честным комментарием в CSS — Открыто — кандидат в чистку/UI-REVIEW — 2026-11-27 (4.1-02) — нет (по запросу владельца)
  status: acknowledged

- 5 — docs — Комментарии `src/run/verdict.ts:7` и `src/ui/dataset/datasetColumns.ts:9` упоминают удалённую карточку «Результат»/ResultPanel (удалена 4.1-05) — файлы вне files_modified планов — Частично 4.1-07: упоминание в src/run/README.md (verdict-строка) исправлено; комментарии в коде verdict.ts:7/datasetColumns.ts:9 остаются — файлы вне files_modified плана 07, правка = нескоуповая. Поправить с ближайшей правкой этих файлов — 2026-12-01 (4.1-05) — нет
  status: acknowledged

- 6 — scope — Рабочее дерево несёт чужую (не агентскую) правку `.gitignore` (+`.vercel`, +`.env*`) поверх ea16dcd — вне скоупа 4.1-10, executor'ом не коммитилась и не откатывалась; решить владельцу: коммит или откат — Открыто — решение владельца — 2026-12-07 (4.1-10) — нет
  status: acknowledged
