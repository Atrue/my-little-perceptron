#!/usr/bin/env bash
# Смоук production-контура: healthz.json (статус + версия) и контент главной.
# Ловит не только «сервер умер», но и «деплой не доехал» (версия не та)
# и «страница открылась, но белая» (нет root-контейнера SPA).
# Использование: scripts/smoke.sh <url> [expected-version]
#   version пустая/не задана — сверка версии пропускается (uptime не знает sha).
set -euo pipefail

URL="${1:?usage: scripts/smoke.sh <url> [expected-version]}"
EXPECT="${2:-}"

fail() { echo "smoke: FAIL — $*" >&2; exit 1; }

# 1) healthz: 200 + status ok (+ версия, если задана)
HZ=$(curl -fsS --max-time 15 "$URL/healthz.json") \
  || fail "$URL/healthz.json недоступен"
echo "$HZ" | grep -q '"status":"ok"' \
  || fail "healthz status != ok: $HZ"
if [ -n "$EXPECT" ]; then
  echo "$HZ" | grep -q "\"version\":\"$EXPECT\"" \
    || fail "версия на проде != $EXPECT: $HZ"
fi

# 2) главная: 200 + root-контейнер SPA (не error-страница Vercel, не белый экран)
PAGE=$(curl -fsSL --max-time 20 "$URL/") || fail "главная $URL/ недоступна"
echo "$PAGE" | grep -q '<div id="root">' \
  || fail "на главной нет root-контейнера SPA"

echo "smoke: OK ($URL${EXPECT:+, версия $EXPECT})"
