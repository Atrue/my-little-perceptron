---
phase: 04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20
plan: "03"
subsystem: ui
tags: [shadcn, radix-ui, dropdown-menu, tabs, kit, d-44, supply-chain]

requires:
  - phase: 03-shadcn-i-animatsiya-deystviy-revised-2026-11-16-poryadok-d-3
    provides: UI-кит (components.json, kit/utils cn, токен-мост D-39, процесс D-43/D-44)
provides:
  - kit DropdownMenu (radix) — переключатель уроков плана 04-04
  - kit Tabs (radix) — переключатель режимов «Примеров» плана 04-05
  - баррел-строки обоих семейств в src/ui/kit/index.ts
affects: [04-04, 04-05]

actuals:
  tokens: 9617
  tasks: 2
  commits: 1
  plan_head_before: e75523c06410a7b93d4d86b42d4368c6c0a83163
  plan_head_after: 2369fa40e24d09c234cbcbcdbb2ce10ee53db067

tech-stack:
  added: ["@radix-ui/react-dropdown-menu@2.2.1", "@radix-ui/react-tabs@1.2.1"]
  patterns: [sanctioned-поставка через shadcn CLI + D-44-очистка (повтор 03-01)]

key-files:
  created: [src/ui/kit/dropdown-menu.tsx, src/ui/kit/tabs.tsx]
  modified: [package.json, pnpm-lock.yaml, src/ui/kit/index.ts]

key-decisions:
  - "Lucide-иконки генераций заменены Material Symbols-лигатурами (check / radio_button_checked / chevron_right, класс .icon, проектный кегль 20) — D-41"
  - "Паддинги пунктов меню 8×16 (py-2 px-4), индикатор-бокс 16 — шкала 4/8/12/16 по UI-SPEC Spacing; TabsList min-h-10 (40 = строке кнопок), паддинг списка 4, underline-оффсет −4"
  - "focus-visible-классы CLI из TabsTrigger убраны — глобальный :focus-visible проекта (прецедент button.tsx)"

patterns-established:
  - "D-44-очистка radix-генераций CLI 4.23.0: cn → локальный utils, монопакет → именной пакет, lucide → Material Symbols — воспроизводимый протокол второго применения"

requirements-completed: [DOCS-03]

coverage:
  - id: D1
    description: "kit DropdownMenu + sanctioned-поставка: ровно 2 radix-пина, D-44-чистая генерация, баррел"
    requirement: DOCS-03
    verification:
      - kind: other
        ref: "test -f src/ui/kit/dropdown-menu.tsx && rg -q react-dropdown-menu package.json && rg -q DropdownMenu src/ui/kit/index.ts → KIT-DT-ADDED"
        status: pass
      - kind: other
        ref: "git diff package.json = ровно +2 строки (@radix-ui/react-dropdown-menu 2.2.1, @radix-ui/react-tabs 1.2.1, без caret)"
        status: pass
      - kind: unit
        ref: "pnpm test → 169/169 (17 файлов)"
        status: pass
    human_judgment: false
  - id: D2
    description: "kit Tabs + чистота вендорной зоны: D-44-заголовок, локальный cn, именные импорты, без lucide/дефолт-экспортов, баррел"
    requirement: DOCS-03
    verification:
      - kind: other
        ref: "test -f src/ui/kit/tabs.tsx && rg -q Tabs src/ui/kit/index.ts → KIT-DT-ADDED"
        status: pass
      - kind: other
        ref: "! rg lucide-react package.json && ! rg 'export default' src/ui/kit && ! rg react-router package.json → KIT-DT-CLEAN"
        status: pass
      - kind: other
        ref: "git diff --quiet -- .oxlintrc.json src/structure.test.ts src/tensor → GATES-UNTOUCHED"
        status: pass
      - kind: e2e
        ref: "pnpm e2e (контрольный, без правок) → 21/21"
        status: pass
    human_judgment: false

duration: 9 min
completed: 2026-11-23
status: complete
---

# Phase 4 Plan 03: Кит dropdown-menu + tabs Summary

**Два radix-примитива кита (DropdownMenu@2.2.1, Tabs@1.2.1) поставлены каноническим процессом: approve-exact-list → shadcn CLI 4.23.0 → D-44-очистка побочных cn/монопакета/lucide → баррел; 0 несанкционированных пакетов, все гейты зелёные, e2e 21/21 не задет**

## Performance

- **Duration:** ~9 min (2026-11-23T13:41Z → 13:50Z)
- **Tasks:** 2 (1 гейт-чекпойнт владельца + 1 auto)
- **Files modified:** 5 (2 созданы, 3 правлены)
- **Bundle (vite build, до → после):** JS 554.07 kB raw / **175.11 → 175.17 kB gz** (+0.06; radix-пакеты tree-shaken — потребителей пока нет, вес придёт с 04-04/04-05); CSS 73.11 → 80.78 kB raw / **15.80 → 16.89 kB gz** (+1.09; утилиты двух файлов кита); итог **+1.15 kB gz** (190.91 → 192.06)

## Task Commits

Each task was committed atomically:

1. **Task 1: Пакетный апрув (checkpoint:human-verify, blocking-human)** — завершён **апрувом владельца 2026-11-23: approve-exact-list** (ровно @radix-ui/react-dropdown-menu@2.2.1 + @radix-ui/react-tabs@1.2.1, точные пины без caret); коммита не требует (гейт до установки, прецедент 03-01)
2. **Task 2: CLI add + D-44-очистка + баррел + гейты** - `2369fa4` (feat)

## Accomplishments

- Ровно +2 зависимости (точные пины, без caret), lockfile чист; react-router не ставится (роутер фазы — wouter@3.13.0 из 04-01)
- shadcn CLI 4.23.0 через `npx --registry=https://registry.npmjs.org` (корп-зеркало блокирует pnpm dlx — прецедент 03-01); CLI создал только kit/dropdown-menu.tsx + kit/tabs.tsx, записи вне кита отсутствуют
- Попытка CLI протащить `cn@^0.5.2` + монопакет `radix-ui@^1.8.1` (T-04-08, Pitfall 6 — риск реализовался второй раз) — **отказ и снятие** (`pnpm remove`), импорты переведены на локальный `@/ui/kit/utils` и именные пакеты по D-44
- Оба файла: D-44-заголовок вендорной зоны, именованные экспорты (R1), Lucide → Material Symbols, паддинги на шкалу 4/8/12/16; `"use client"` убран из tabs.tsx
- Баррел `index.ts`: +2 строки-семейства (DropdownMenu*/Tabs*+tabsListVariants)

## Files Created/Modified

- `src/ui/kit/dropdown-menu.tsx` — kit DropdownMenu: 15 подкомпонентов radix-dropdown-menu (ARIA-меню, keyboard, outside-click)
- `src/ui/kit/tabs.tsx` — kit Tabs: Tabs/TabsList/TabsTrigger/TabsContent + tabsListVariants (roving tabindex из radix)
- `src/ui/kit/index.ts` — баррел: +2 строки-экспорта семейств
- `package.json` / `pnpm-lock.yaml` — ровно 2 radix-пина (+16 пакетов в lock, транзитивные internals дедуплицируются с установленными tooltip/collapsible)

## Decisions Made

- Material Symbols-замены Lucide из генерации: `check` (CheckboxItem), `radio_button_checked` (RadioItem — вместо 8px-точки CircleIcon полный глиф радио), `chevron_right` (SubTrigger); проектный класс `.icon`, кегль 20 по умолчанию — без новых CSS-исключений (D-41)
- Паддинги по UI-SPEC Spacing: пункт меню `px-4 py-2` (16×8, «кнопочная сетка»), Checkbox/Radio `py-2 pr-4 pl-8` (pl-8=32 — канонический составной отступ индикатора), Label `px-4 py-2`, индикатор-бокс `size-4` (16)
- TabsList: `h-9`(36) → `min-h-10`(40, «высота строки вкладок = строке кнопок» UI-SPEC), паддинг списка `p-[3px]` → `p-1`(4), line-underline `after:bottom-[-5px]` → `[-4px]` (до края контейнера, в пару к паддингу 4); line-вариант `gap-1`(4) = UI-SPEC «gap между вкладками 4»
- focus-visible: канонические ring-классы TabsTrigger убраны — глобальный `:is(button,…):focus-visible` проекта (outline 2px primary; прецедент button.tsx 03-02)
- lint-warning `react(only-export-components)` на tabs.tsx:105 — baseline-консистентен с button.tsx:70 (buttonVariants, 03-01); warning, не error

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- **T-04-08 реализовался (ожидаемо, Pitfall 6):** CLI 4.23.0 вписал в package.json непрошенные `cn@^0.5.2` и `radix-ui@^1.8.1`. Обработано планным протоколом: `pnpm remove cn radix-ui` → `git diff package.json` = ровно 2 утверждённые строки; импорты генераций правились по D-44 (локальный cn, именные radix-пакеты), установка непрошенных пакетов не выполнялась.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Кит готов к потреблению: 04-04 (меню уроков) и 04-05 (вкладки режимов) импортируют `'../kit'` (D-43); иконка триггера `unfold_more` — через Material Symbols в 04-04
- Потребителей пока нет — компоненты не входят в бандл (tree-shaking), визуальная приёмка кита состоится в UAT 04-04/04-05

## Self-Check: PASSED

- Files: src/ui/kit/dropdown-menu.tsx, src/ui/kit/tabs.tsx exist; barrel contains both families
- Commit 2369fa4 is ancestor of HEAD; git diff package.json = exactly 2 approved lines; marker gates KIT-DT-ADDED / KIT-DT-CLEAN / GATES-UNTOUCHED echoed; pnpm test 169/169, pnpm lint 0 errors, pnpm build ok, control pnpm e2e 21/21

---
*Phase: 04-stsenarii-klientskiy-routing-i-lektsionnyy-rezhim-revised-20*
*Completed: 2026-11-23*
