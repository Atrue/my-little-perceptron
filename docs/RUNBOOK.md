# RUNBOOK — production-контур

Контур: `main` → GitHub Actions `deploy` (сборка в CI → Vercel → healthz + smoke, при падении авто-откат) → `https://my-little-perceptron.vercel.app`.

- **Health-эндпоинт:** `/healthz.json` — `{"status":"ok","version":"<git-sha>"}`; генерируется prebuild-хуком (`scripts/write-healthz.mjs`), версия = короткий sha выката. Сервера у проекта нет (NFR-03), поэтому health — статика на CDN.
- **Мониторинг:** GitHub Actions `uptime` по cron раз в 30 минут; при падении GitHub шлёт email (настраивается в Settings → Notifications → Actions). Расписание Actions неточное — задержка до ~15 минут нормальна.

## Сигналы и действия

| Сигнал | Действие |
|---|---|
| `deploy` упал до шага выката | ничего: прод не менялся, разбор лога джобы |
| Смоук после деплоя: FAIL | джоба уже откатила релиз сама (`vercel rollback`); смотреть `vercel logs` за причиной |
| `/healthz.json` не отвечает или версия не та ≥ 5 минут после релиза | откат вручную (см. ниже) |
| Email от `uptime`: прод недоступен | открыть прод: жив, но healthz нет — `vercel logs`; мёртв целиком — status.vercel.com |
| Ошибка была и до релиза | **не откатывать**: разбор логов и фикс через обычный MR |

## Откат

```bash
pnpm exec vercel rollback https://<текущий-production-deployment>.vercel.app
```

- `rollback` уводит алиас домена на предыдущую выкатку; текущую версию прод см. в `/healthz.json` (`version` = короткий sha).
- Откат возвращает **код**, не данные и не секреты. У SPA персистентных данных нет (NFR-03), поэтому кода достаточно.
- ⚠️ Откат также не возвращает **семантику новых ссылок**: если откатиться на билд, предшествующий введению path-маршрутов (`/lesson-N-slug`), старый SPA поймёт только `#fragment` — path-ссылки откроют дефолтный сценарий. Возврат route-ссылок = возврат route-способного билда.

## Где что живёт

| Артефакт | Где |
|---|---|
| CI-гейты PR | `.github/workflows/ci.yml` — `lint`, `test`, `e2e`, `security` |
| Релиз | `.github/workflows/deploy.yml` — push в `main` |
| Мониторинг | `.github/workflows/uptime.yml` |
| Смоук | `scripts/smoke.sh <url> [version]` |
| Security-заголовки | `vercel.json` (CSP `default-src 'self'`; `style-src` с `unsafe-inline` — motion пишет инлайн-стили) |
| Секреты | GitHub → Settings → Secrets: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` |

## Правила контура

- Git Integration в Vercel **не подключать** — деплой только из Actions, иначе двойные выкатки.
- Сторонние actions пинятся по SHA (тег можно переставить, хэш — нет).
- Первый деплой проекта: rollback недоступен (нет предыдущей выкатки) — джоба это допускает.
