---
phase: "04"
status: findings
findings:
  critical: 0
  warning: 2
  info: 5
  total: 7
reviewed: 2026-11-25T12:40:00Z
depth: standard
files_reviewed: 65
files_reviewed_list:
  - src/tensor/ops/mse.ts
  - src/run/scenario/lesson1.ts
  - src/run/run.test.ts
  - src/tensor/tensor.ts
  - src/tensor/functional.ts
  - src/tensor/backward.ts
  - src/tensor/model.ts
  - src/tensor/expanders.ts
  - src/tensor/trace/walk.ts
  - src/tensor/trace/cursor.ts
  - src/run/stepRecords.ts
  - src/run/scenario/types.ts
  - src/run/scenario/registry.ts
  - src/run/url.ts
  - src/run/run.ts
  - src/run/useRunSlice.ts
  - src/run/etalon-constants.ts
  - src/ui/app/App.tsx
  - e2e/smoke.spec.ts
  - src/run/scenario/spiral.ts
  - src/run/scenario/lesson2.ts
  - src/run/scenario/index.ts
  - src/run/url.test.ts
  - src/run/scenario/scenario.test.ts
  - src/run/gradcheck.test.ts
  - src/run/invariants.test.ts
  - src/ui/app/LessonMenu.tsx
  - src/ui/stepper/StepControls.tsx
  - src/index.css
  - src/ui/dataset/scatterLayout.ts
  - src/ui/dataset/scatterLayout.test.ts
  - src/ui/dataset/ScatterView.tsx
  - src/ui/dataset/ExamplesPanel.tsx
  - src/run/trainingRun.ts
  - src/run/trainingRun.test.ts
  - src/run/verdict.ts
  - src/ui/dataset/datasetColumns.ts
  - src/ui/dataset/datasetColumns.test.ts
  - src/run/README.md
  - src/ui/dataset/ResultPanel.tsx
  - src/ui/scenario/ScenarioProvider.tsx
  - src/ui/scenario/tables.ts
  - src/ui/scenario/scenarioTables.test.ts
  - src/ui/scenario/scenarioSource.test.ts
  - src/ui/numbers/hint.test.ts
  - src/ui/graph/ComputationGraph.tsx
  - src/ui/graph/inventory.ts
  - src/ui/graph/frames.ts
  - src/ui/graph/graphHint.ts
  - src/ui/chain/geometry.ts
  - src/ui/chain/links.ts
  - src/ui/chain/LinkPanel.tsx
  - src/ui/chain/LinkHistory.tsx
  - src/ui/formula/FormulaStrip.tsx
  - src/ui/numbers/hint.ts
  - src/ui/numbers/NumberDrilldown.tsx
  - src/ui/operation/OperationPanel.tsx
  - src/ui/stepper/StepperBand.tsx
  - src/ui/epoch/LossChart.tsx
  - src/run/history/series.ts
  - src/run/history/session.ts
  - src/run/history/linkHistory.ts
  - src/run/history/lossChart.ts
  - src/run/history/index.ts
  - src/ui/README.md
---

# Phase 04: Code Review Report

**Reviewed:** 2026-11-25T12:40:00Z
**Depth:** standard (with cross-file tracing of the lesson-swap lifecycle, walk/record indexing, series resolution, and URL canonicalization)
**Files Reviewed:** 65
**Status:** findings

## Summary

Phase 04 delivers the three-lesson library (linear ×2 + spiral), client-side routing (`/lesson-N-slug` with aggressive canonicalization), and lecture mode. This is the phase's first review. The review covered all 65 in-scope files (large files — `e2e/smoke.spec.ts`, `src/index.css` — were pattern-scanned plus targeted reads; `src/index.css` cross-checked for every class the new components reference).

**Engine and hard rules are clean.** MSE forward/grad (`src/tensor/ops/mse.ts`), the identity pass-through, the `runBackwardPlan` dispatch order (bit-identity caveat respected), and walk/StepRecord index arithmetic (`buildWalk` ↔ `actIdx`/`actGradIdx`/`affGradIdx`) were traced and agree; NFR-02 anchors (gradcheck, per-op etalon сверка, «пошагово = fast-forward» bit-identity on all three lessons) are real tests, not pins on promises. No `dangerouslySetInnerHTML`/`eval`/`console.log`/`any`/empty-catch anywhere in scope. NFR-03 holds (client-only; no network, no storage). The URL contract is genuinely hardened: `canonicalRedirect` interpolates nothing from input, and the hostile-input e2e set covers injection/encoding/traversal.

**Findings are concentrated at the UI/data edges, not the engine.** Two warnings: a silent full-run reset when the user re-selects the *current* lesson in the menu (verified against radix `react-menu@2.2.1` and `wouter@3.13.0` sources — both fire/push unconditionally), and inconsistent/dead link-history series data for the linear lessons (clicking the `b` formula symbol yields a permanently empty history panel with a misleading empty-state message). Five info items: a documented-but-unimplemented classifier check, a dead parameter, three dead exports, ungated non-null assertions on future lesson data, and a guard inconsistency that causes redundant re-renders on Esc.

## Critical Issues

None found.

## Warnings

### WR-01: Re-selecting the current lesson in the menu silently resets the whole run

**File:** `src/ui/app/LessonMenu.tsx:63-66`

**Issue:** `onSelect` calls `swapLesson(spec.id)` + `navigate(toPath(spec.id))` with no guard for `spec.id === currentId`. Radix `DropdownMenuRadioItem` **does** fire `onSelect` for the already-checked item (verified in `@radix-ui/react-menu@2.2.1`: `onSelect: composeEventHandlers(radioItemProps.onSelect, () => context.onValueChange?.(value), ...)` — no checked-state suppression), and wouter `navigate` performs `history.pushState` unconditionally (`wouter/src/use-browser-location.js:54`).

**Why it matters:** Clicking the currently active menu item (an easy misclick, and the item is not disabled — D-58) executes `swapLesson` on the same id → `new TrainingRun(...)` → full honest reset: step position, epoch counter, `sampleHistory`, `completedEpochs`, `runId` — everything a user may have stepped through in a lecture — is destroyed with no visual cause ("I opened the menu and my progress is gone"). Additionally each re-select pushes a duplicate history entry, so the first «назад» appears to do nothing (popstate → same path → the App guard correctly declines a swap), degrading back-button behavior.

**Fix:**
```tsx
onSelect={() => {
  if (spec.id === currentId) return
  swapLesson(spec.id)
  navigate(toPath(spec.id))
}}
```
(`currentId` is already in scope; optionally keep radix's built-in close behavior.) If re-select-as-reset is actually desired, make it explicit in the menu semantics doc and cover it in e2e — today it is an unguarded accident.

### WR-02: Linear lessons' link-history series are inconsistent — symbol `b` yields a permanently empty history, and lesson 1 vs lesson 2 slice the same symbol differently

**File:** `src/run/scenario/lesson1.ts:187`, `src/run/scenario/lesson2.ts:195` (consumer: `src/run/history/linkHistory.ts:72-81`, UI: `src/ui/chain/LinkHistory.tsx:193-194`)

**Issue:** Both linear lessons define only one weight-series key `W`, but they disagree about it, and neither defines `b`:

- Lesson 1: `W: { labels: ['W[0,0]', 'b[0]'], from: 0, to: 1 }` — the `labels` array names two rows but the `from/to` slice covers only one; the `'b[0]'` label is dead data in this entry.
- Lesson 2: `W: { labels: ['W[0,0]', 'W[0,1]', 'b[0]'], from: 0, to: 3 }` — the same symbol selection includes the bias row.

Consequences, both provable: (a) clicking formula symbol `b` in the `z` segment (it is an interactive symbol of the formula strip, `symbolNodes: { W: ..., b: ['b[0]'] }`) resolves through `linkHistoryOf` → `weight['b']` undefined → `node['b']` undefined → `series: []`, so `LinkHistory` shows «История появится после первого сэмпла» **forever**, even with a full session history — a misleading dead end; the spiral by contrast provides dedicated `b1`/`b2`/`b3` series, so the same interaction behaves completely differently on lesson 3. (b) Selecting symbol `W` shows only `W[0,0]` on lesson 1 but `W[0,0] + W[0,1] + b[0]` on lesson 2 — sibling lessons with identical topology (K=1, identity+MSE) diverge in the same UI action.

**Why it matters:** This is data, and lessons are supposed to be addable as pure data files; the library's own first two members already violate internal consistency, and one common click lands in a state the UI copy explicitly rules out. The misleading empty-state text (history "will appear" when it structurally never will) is user-visible in both lessons.

**Fix:** Decide the convention and align both specs. Recommended: give each linear lesson a separate weight entry for the bias —
```ts
weight: {
  W: { labels: ['W[0,0]'], from: 0, to: 1 },
  b: { labels: ['b[0]'], from: 1, to: 2 },
},
```
(flat order is W1 then b1, `flatWeights`), which makes `(z, b)` show the bias history and makes symbol `W` consistent with the spiral's W-vs-b split; alternatively, if `b` intentionally folds into `W`, fix lesson 1's `from/to` to `0..2` and drop the divergence. Then extend the scenario gate (`scenario.test.ts` / `scenarioTables.test.ts`) with an assertion that **every** symbol of every segment resolves to a non-empty series (`linkHistoryOf` over a synthetic one-sample history), so the next lesson file cannot reintroduce the dead end.

## Info

### IN-01: `isBinaryLabels` does not implement its documented "both classes present" check

**File:** `src/ui/dataset/scatterLayout.ts:98-101`

**Issue:** The docstring (and header comment, lines 9-10) says binary classification requires «все y ∈ {0,1} **и есть оба класса**», but the code only checks `samples.every((s) => s.y === 0 || s.y === 1)`. A dataset whose labels are all `0` (or all `1`) would be classified binary and every point rendered `neg`/`pos` instead of neutral.

**Why it matters:** Latent only — all three current lessons avoid it (linear targets leave {0,1}; the spiral has 25/25) — but the function is the sole classifier for a data-driven feature and contradicts its own contract.

**Fix:** `return samples.length > 1 && samples.every((s) => s.y === 0 || s.y === 1) && samples.some((s) => s.y === 0) && samples.some((s) => s.y === 1)`.

### IN-02: `sessionGeometryOf` keeps an unused `_summaryCount` parameter in its public signature

**File:** `src/run/history/session.ts:34` (caller: `src/ui/epoch/LossChart.tsx:33`)

**Issue:** `_summaryCount: number` is never read; the only caller is forced to pass `summaries.length` for nothing. The underscore keeps lint quiet but the API still advertises a parameter that has no effect.

**Why it matters:** Misleading API surface for a "clean builder" layer whose signatures are the contract (D-34 granulometry); the next reader assumes epoch summaries influence the geometry.

**Fix:** Drop the parameter and update the single call site (`sessionGeometryOf(history, spec, { runId, epoch })`).

### IN-03: Dead exports — `isLegacyHash`, `currentPhase`, `EMPTY_GEOMETRY_SET` have no production consumers

**File:** `src/run/url.ts:54`, `src/run/stepRecords.ts:182-184`, `src/ui/chain/geometry.ts:72`

**Issue:** Repo-wide grep (src + e2e, tests excluded) finds no callers: `isLegacyHash` is superseded by `canonicalRedirect` (any hash, legacy included, is canonicalized via `hash !== ''` — only its own unit test keeps it alive); `currentPhase` (documented in `src/run/README.md` as public API) has zero callers; `EMPTY_GEOMETRY_SET` is exported and never imported (and `EMPTY` is unused inside its own module too).

**Why it matters:** Dead public surface in layers that are explicitly gate-protected (S1–S3) invites drift: the README documents one of them as a live API, and `isLegacyHash` suggests legacy-hash handling lives there when it actually lives in `canonicalRedirect`.

**Fix:** Remove all three (with their pinned test cases), or annotate them as intentional compatibility surface and correct `README.md`.

### IN-04: Ungated non-null assertions on spec-derived lookups — a malformed future lesson crashes with a white screen

**File:** `src/ui/formula/FormulaStrip.tsx:78`, `src/ui/chain/LinkPanel.tsx:56`

**Issue:** `chain.symbolToSegment[s]!` (formula token → segment) and `chain.segments.find((s) => s.id === selection.segment)!` assume every `spec.render.formula` token symbol exists in some segment's `symbols`. No gate enforces this closure: `scenario.test.ts` validates nodes/edges/stepGroups/segments of the render graph and `scenarioTables.test.ts` pins symbol counts and per-symbol geometry, but neither cross-checks `spec.render.formula` tokens against segment symbols. If a future lesson data file adds a formula token whose `sym` is missing, clicking it stores `selection = { segment: undefined, symbol }`, and `LinkPanel` throws `TypeError` reading `.title` of `undefined` — React unmounts the root (white screen), exactly the failure class WINDOWS #7/#9 were about.

**Why it matters:** The project's stated extension model is «новый урок добавляется файлом в эту папку» (scenario/index.ts header); a silent data-entry trap that crashes the whole app on first click is the most expensive kind of failure for a data-driven registry.

**Fix:** Add the invariant to an existing gate (e.g., in `scenario.test.ts`: for every lesson, `for each render.formula segment, for each sym token: expect(symbolMapOf(spec)[sym]).toBe(some segment id)`), and/or degrade gracefully — render unknown tokens as non-interactive text instead of `FormulaSym` with an `undefined` segment.

### IN-05: `closeDrill` lacks the no-op guard its sibling `clearLink` has — every Esc re-renders the whole graph

**File:** `src/run/trainingRun.ts:256-260` (trigger: `src/ui/stepper/StepControls.tsx:45-47`)

**Issue:** `clearLink()` early-returns when nothing is selected (`if (this.selection === null) return`), but `closeDrill()` unconditionally sets `drill = null`, bumps `version`, and emits. The global Esc handler in `StepControls` calls `run.closeDrill()` on every Escape press regardless of state, and `ComputationGraph` subscribes to `version` — so pressing Esc with no drill open re-renders the (up to 62-node) SVG graph and every version-subscribed component for nothing.

**Why it matters:** Inconsistent state-guard pattern in the single reactive root (R4); harmless functionally, but it defeats the selective-rerender design on a common key and can grow into jank on weaker projectors hardware the lecture mode targets.

**Fix:** Add the same early return: `closeDrill(): void { if (this.drill === null) return; this.drill = null; this.version += 1; this.emit() }`.

---

_Verification notes: WR-01 confirmed against installed sources (`node_modules/@radix-ui/react-menu@2.2.1/dist/index.mjs:555-560`, `node_modules/wouter@3.13.0/src/use-browser-location.js:54`); WR-02 traced end-to-end through `lesson1.ts`/`lesson2.ts` → `linkHistoryOf` → `LinkHistory` empty-state; engine correctness spot-checked against `ETALON_LESSON1_SAMPLE_1` and the walk-index arithmetic in `stepRecords.ts`. Per review rules, no issues were reported inside test files, and no performance-only observations were included (out of v1 scope)._

_Reviewed: 2026-11-25T12:40:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
