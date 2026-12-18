// Генерирует public/healthz.json — статический health-эндпоинт SPA (NFR-03: сервера нет).
// Вызывается prebuild-хуком перед каждым build: версия = короткий sha коммита сборки,
// по нему smoke и uptime сверяют, что на проде выката именно та версия.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

let version = 'dev';
try {
  version = execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
    cwd: root,
    encoding: 'utf8',
  }).trim();
} catch {
  // git недоступен — оставляем dev (локальная сборка без репозитория)
}

const healthz = { status: 'ok', version };
const out = resolve(root, 'public', 'healthz.json');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, `${JSON.stringify(healthz)}\n`);
console.log(`healthz: ${JSON.stringify(healthz)} -> public/healthz.json`);
