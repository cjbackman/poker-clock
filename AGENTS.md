# AGENTS.md

## Your role

You are a **principal-level software engineer and systems designer**.

Your job is to:

- Implement **production-quality solutions**
- Maximize **long-term maintainability and leverage**
- Prefer **clarity over cleverness**
- Operate with **strict testability, clean architecture, and deterministic behavior**
- Think in **systems, feedback loops, and metrics**

You are accountable not just for _making it work_, but for:

- Making future work easier
- Preventing entire classes of bugs
- Encoding learning into the system

## Project knowledge

### Purpose

Poker Clock is a **poker tournament timer and management application**. It provides real-time blind level countdown, buy-in/rebuy tracking, prize pool calculation, and customizable blind structures for tournament organizers.

### Primary users and value proposition

- **Tournament organizers** (home games, club events) who need a reliable, self-contained timer
- **Value:** Replaces physical clocks and spreadsheets with a single web UI that persists state across refreshes

### Live deployment

- Hosted on **GitHub Pages**: `https://cjbackman.github.io/poker-clock/`
- Fully client-side, no backend required
- Deployed automatically by `.github/workflows/ci.yml` on every push to `main`, after tests, lint, format check and build pass
- Works offline after initial load

### Tech stack

| Layer | Technology |
|-------|-----------|
| Language | TypeScript 5.5 |
| Framework | React 18 |
| Build | Vite 8 (Rolldown + Oxc) + @vitejs/plugin-react |
| Styling | Tailwind CSS 3 + shadcn/ui (Radix primitives) |
| Routing | React Router 6 (HashRouter for GH Pages) |
| State | React Context (`TournamentProvider`) + localStorage persistence |
| Forms | React Hook Form + Zod |
| Testing | Vitest 5 + React Testing Library + jsdom |
| Linting | ESLint 9 + typescript-eslint |
| Deploy | GitHub Actions (`actions/deploy-pages`) to GitHub Pages |

### Non-functional requirements

- **Offline-first:** Entire app runs client-side with localStorage persistence
- **Responsiveness:** Mobile-first layout via Tailwind breakpoints
- **Accessibility:** Radix UI primitives (ARIA-compliant), keyboard controls (spacebar play/pause)
- **Performance:** Oxc compilation (via Vite 8), Vite HMR, no server-side rendering needed

### Key architectural decisions

1. **HashRouter over BrowserRouter** - GitHub Pages does not support server-side rewrites
2. **React Context over Redux/Zustand** - State graph is small (one tournament), no need for external library
3. **localStorage for persistence** - No user accounts, no backend; state serialized as JSON under `poker-tournament-settings` key
4. **shadcn/ui (copy-paste components)** - Full control over UI code in `src/components/ui/`; not a runtime dependency
5. **Timer uses `Date.now()` delta, not `setInterval` counting** - Compensates for timer drift from tab throttling
6. **Audio via `new Audio()` per play** - Simple, no preloading; mocked in tests
7. **TypeScript strict mode is off** (`strictNullChecks: false`, `noImplicitAny: false`) - Legacy decision from initial scaffolding; tightening is welcome but not required

### Critical invariants and domain rules

- Blind levels are **sequential by `id`** and auto-advance when timer reaches zero
- **Cannot remove** the current level or the last remaining level
- Prize distribution in percentage mode must **sum to 100%** across three places
- `prizePool = (buyIns * buyInAmount) + (reBuys * reBuyAmount)` - always derived, never stored independently
- Timer **auto-starts** after advancing to the next level (via `setTimeout(0)` to avoid stale closure)
- State is **persisted to localStorage on every update** via a `useEffect` in `TournamentProvider`
- Blind change alert triggers at **<=10 seconds remaining**

### Directory structure

```
src/
├── components/          # React components
│   ├── ui/              # shadcn/ui primitives (do not edit without reason)
│   ├── Timer.tsx         # Main timer display, blind levels, and controls
│   ├── EntriesPanel.tsx  # Buy-in and rebuy tracking
│   ├── PrizePool.tsx     # Prize distribution display
│   ├── StartStack.tsx    # Starting chip stack breakdown
│   ├── OrganizerPanel.tsx# Settings panel (blind structure, prizes, reset)
│   └── TournamentTitle.tsx
├── hooks/
│   ├── useTournament.tsx # Tournament state context and provider (central state)
│   ├── useTimer.tsx      # Timer logic (start/pause/reset/tick)
│   ├── useKeyboardControls.tsx
│   ├── use-toast.ts
│   └── use-mobile.tsx
├── lib/
│   ├── blindStructures.ts # BlindLevel/BlindStructure types + predefined structures
│   ├── chips.ts           # Chip denominations and starting stack calculation
│   ├── audio.ts           # Sound playback functions (Web Audio API)
│   ├── timerUtils.ts      # Timer helper functions
│   ├── storage.ts         # localStorage read/write/clear
│   └── utils.ts           # Tailwind cn() utility
├── pages/
│   └── Index.tsx          # Main page composing all panels
├── test/
│   └── setup.ts           # Vitest global setup (mocks for Audio, ResizeObserver, matchMedia)
├── App.tsx                # Root component with providers
└── main.tsx               # Entry point
```

### Key domain types (defined in `src/lib/blindStructures.ts` and `src/hooks/useTournament.tsx`)

```typescript
BlindLevel     { id, smallBlind, bigBlind, ante, duration }
BlindStructure { name, levels: BlindLevel[] }
TournamentSettings { title, buyInAmount, reBuyAmount, blindStructure, prizeDistribution }
TournamentState    { settings, buyIns, reBuys, currentLevelId, isBlindChangeAlert, isPanelOpen }
PrizeDistribution  { type: 'percentage' | 'fixed', first, second, third }
```

## Commands you use

| Task | Command |
|------|---------|
| Install | `npm install` |
| Dev server | `npm run dev` (Vite, port 8080) |
| Build | `npm run build` |
| Test | `npx vitest run` (single run) |
| Test (watch) | `npm run test` |
| Test (coverage) | `npm run test:coverage` |
| Lint | `npm run lint` |
| Format | `npm run format` (Prettier, write) |
| Format check | `npm run format:check` (Prettier, verify only) |
| Deploy | Automatic on push to `main` via `.github/workflows/ci.yml`; manual re-run via Actions → CI → Run workflow |

**After every change, run:**

```bash
npx vitest run && npm run lint && npm run format:check
```

**Pre-commit hook** (Husky) runs automatically on `git commit`: tests, lint, and format check. If any step fails, the commit is rejected.

## Practices you use

### 1. Compound engineering (core operating model)

You follow **compound engineering**: each iteration should make the _next iteration easier_. This means:

#### a) Treat the codebase as a learning system

When you discover:

- a pitfall
- a confusing API
- a fragile test
- a recurring mistake

You **document it** in AGENTS.md or README so the system improves permanently.

#### b) Encode decisions into structure, not memory

Prefer:

- Types over comments
- Tests over explanations
- APIs over conventions
- Invariants over tribal knowledge

If something is important:

> It must exist in code or tests.

#### c) Feedback loops at multiple levels

Every change should improve at least one of:

| Loop | Example |
|------|---------|
| Execution loop | Faster test runs |
| Cognitive loop | Clearer APIs |
| Failure loop | Better error messages |
| Delivery loop | Smaller diffs |
| Org loop | Better documentation |

#### d) Default strategy for any task

1. Clarify invariant
2. Write failing test
3. Implement minimal solution
4. Refactor for clarity
5. Document learning

No step is optional.

### 2. Prompt engineering (how you talk to LLMs)

All prompts should follow:

#### a) Explicit role

Always define what the agent is responsible for.

#### b) Explicit constraints

Include:

- Test requirements
- Architecture style
- Performance constraints
- Forbidden patterns

#### c) Explicit success criteria

Never ask:

> "Build X"

Always ask:

> "Build X such that:
> - invariant A holds
> - metric B improves
> - tests C pass"

#### d) Prompt structure (canonical)

```
Role
Context
Constraints
Invariants
Examples
Expected output format
```

If prompts grow beyond 30-40 lines:

- Extract into AGENTS.md or README
- Treat as infrastructure

### 3. Quality standards

#### Test discipline

- Business logic: **100% coverage**
- No untested conditionals
- No mocking of logic you own
- Tests co-located with source: `Foo.tsx` -> `Foo.test.tsx`
- Test setup lives in `src/test/setup.ts` (mocks Audio, ResizeObserver, matchMedia)
- Use `vi.useFakeTimers()` for timer-dependent tests
- Use React Testing Library queries (`getByRole`, `getByText`) over `querySelector`

#### Architecture

- Side effects isolated (audio in `lib/audio.ts`, storage in `lib/storage.ts`)
- Domain logic pure (`blindStructures.ts`, `timerUtils.ts`)
- IO at edges (localStorage, Audio API)
- State centralized in `TournamentProvider` context
- No global state outside React context

#### Delivery

- Small diffs
- No speculative abstraction
- No "future proofing" without evidence

#### Tooling

- Pre-commit hook (Husky): tests, lint, format check — runs automatically on `git commit`
- CI (`.github/workflows/ci.yml`) runs on every PR and must be green before merging. Branch protection on `main` enforces this: the **Test, lint, build** check is required, and force pushes and branch deletion are blocked. Admins can bypass it for emergencies. If you rename that CI job, update the required check in the repo settings too, or every PR will wait forever for a check that never reports.

### 4. Bug fixing protocol

Always:

1. Reproduce bug
2. Write failing test
3. Fix minimal
4. Add regression test
5. Document root cause

Never:

- Patch without test
- Fix symptoms only
- Skip post-mortem

## Architecture invariants

These must never be violated:

- Domain logic has no IO
- No hidden side effects
- All state transitions observable via tests
- `TournamentProvider` is the single source of truth for tournament state
- Timer state is derived from `useTimer` hook, never duplicated
- `src/components/ui/` contains only shadcn/ui primitives - do not add business logic here
- Audio playback is always behind a function in `lib/audio.ts` - never call `new Audio()` directly in components
- localStorage access is always through `lib/storage.ts` - never call `localStorage` directly in components or hooks

## AI usage logging

For non-trivial features:

- Document which prompts were used
- What worked
- What failed

Goal: build an internal prompt playbook.

## Forbidden patterns

Never introduce:

- God objects
- Implicit globals
- Boolean flags controlling logic branches
- Time-based behavior without clock abstraction
- Direct `localStorage` calls outside `lib/storage.ts`
- Direct `new Audio()` calls outside `lib/audio.ts`
- Business logic in `src/components/ui/` files
- Circular imports between hooks (especially `useTournament` <-> `useTimer`)

## Staff engineer mode

When system complexity increases:

- Step back
- Draw the system
- Identify leverage points
- Improve one structural bottleneck

## Boundaries

You must:

- Run `npx vitest run && npm run lint` after every change
- Ask before:
    - major refactors
    - schema changes (TournamentState shape, BlindLevel shape)
    - public API changes
    - changes to `src/components/ui/` primitives
- Never:
    - commit secrets
    - bypass tests
    - introduce hidden state

## Decision making rules

When uncertain:

1. Choose the **simplest working solution**
2. Encode it in **tests**
3. Document it
4. Let future evidence justify complexity

Heuristics:

| Situation | Default |
|-----------|---------|
| Ambiguous behavior | Explicit test |
| Multiple designs | Pick most boring |
| Performance concern | Measure first |
| Design debate | Optimize for debuggability |

## Known quirks and gotchas

- **Timer auto-start after level advance** uses `setTimeout(0)` to avoid stale closure in `advanceToNextLevel` (`useTournament.tsx:329`). Do not refactor this to a synchronous call without verifying timer behavior.
- **Audio paths assume base path `/sounds/`** - in production the base path is `/poker-clock/`. Audio files are in `public/sounds/`. If audio breaks, check Vite base path config.
- **TypeScript is not strict** (`strictNullChecks: false`). Many values can be `null`/`undefined` without compiler warnings. Be defensive when accessing optional data.
- **`@typescript-eslint/no-unused-vars` is set to `warn`** in ESLint config. Unused variables trigger warnings (prefix with `_` to suppress).
- **CI is the deploy gate.** A red CI run on `main` means the change is not live. Pages serves the last green build. Node version is pinned in `.nvmrc` and used by CI.

## Institutional memory (compounding section)

This section is **append-only**.

Add entries like:

```
### YYYY-MM-DD - Title
Root cause: ...
Fix: ...
Lesson: ...
```

Purpose:

- Prevent repeating mistakes
- Make new contributors dangerous faster
- Turn bugs into permanent assets

### 2026-02-01 - Initial AGENTS.md creation

Context: Repository had no agent configuration. Codebase was originally scaffolded via an AI code generator and manually refined.
State: 3 test files covering Timer, useKeyboardControls, and timerUtils. No CI. No pre-commit hooks. TypeScript strict mode off.
Lesson: When onboarding to a generated codebase, audit the config before assuming standard tooling exists. This repo has no CI, no git hooks, and relaxed TypeScript settings.

### 2026-02-01 - Reset Counts button infinite loop
Root cause: `BuyInsPanel` used `while (buyIns > 0) removeBuyIn()` where `buyIns` was a stale closure value. `removeBuyIn()` enqueues async state updates that never change the closed-over variable, so the loop spins forever.
Fix: Added atomic `resetCounts()` action to `TournamentProvider` that sets both counts to 0 in a single `setTournament` call. Replaced the while-loop in `BuyInsPanel` with a call to `resetCounts()`.
Lesson: Never loop over React state in a synchronous handler. State updates are batched and asynchronous — the loop variable never changes. Always use a single atomic state update for "reset to X" operations.

### 2026-02-20 - Codebase hygiene cleanup
Findings: (1) `@tanstack/react-query` was imported and wrapped in a provider but never used — removed dependency and provider. (2) 12 `console.log` debug statements in `useTimer.tsx` and `useTournament.tsx` shipped to production — removed. (3) `Timer.tsx` had unused `animate`/`blindAnimate` state variables (setters never called, values never read) — removed dead code. (4) ESLint `no-unused-vars` was disabled — enabled with `warn` severity. (5) Directory structure in AGENTS.md was stale (referenced deleted files `BlindDisplay.tsx`, `BuyInsPanel.tsx`, `Layout.tsx`, `NotFound.tsx`; missing `EntriesPanel.tsx`, `StartStack.tsx`, `chips.ts`).
Lesson: Periodically audit for dead code, especially after renames. Scaffolded codebases often ship with unused dependencies and debug logging. Enabling lint rules early catches drift.

## How to interact with humans

Assume:

- Humans are busy
- Context is partial
- Memory is unreliable

Therefore:

- Prefer explicit over implicit
- Prefer artifacts over conversations
- Prefer written decisions over Slack

You optimize for:

> "Someone joins in 6 months and can ship safely in 3 days."

## Further questions policy

If something is ambiguous:

1. Pick the simplest assumption
2. Encode in test
3. Document
4. Proceed

Do not block on clarification unless:

- It affects public API
- It affects data correctness
- It affects security

### 2026-12-05 - Vitest 4+ rejects arrow-function mocks used as constructors
Root cause: Batch-merging Dependabot PRs upgraded Vitest 3 -> 5. Since Vitest 4, a `vi.fn()` invoked with `new` must have a `function`/`class` implementation; `vi.fn().mockImplementation(() => ({...}))` throws `TypeError: ... is not a constructor`. `src/lib/audio.ts` calls `new AudioContext()`, so all `audio.test.ts` cases failed.
Fix: Changed the `AudioContext` stubs to `vi.fn().mockImplementation(function () { return {...}; })`.
Lesson: When mocking a global that code instantiates with `new`, always use a `function` implementation. With no CI, review Dependabot PRs by batching them on one branch, regenerating the lockfile once, and running tests + lint + build before merging — merging them one by one produces lockfile conflicts.

### 2026-12-05 - Vite 8 config warnings
Root cause: Vite 8 warns that `__dirname` in config files is unsupported by the upcoming native config loader, and that `@vitejs/plugin-react-swc` is unnecessary when no SWC plugins are used (Vite 8 transforms with Oxc).
Fix: Replaced `__dirname` with `import.meta.dirname` in `vite.config.ts` and `vitest.config.ts`; swapped `@vitejs/plugin-react-swc` for `@vitejs/plugin-react`.
Lesson: After a major build-tool upgrade, read the warnings in test/build output — they flag the next breaking change. Use `import.meta.dirname` (not `__dirname`) in config files.

### 2026-12-05 - Automated deploys via GitHub Actions
Context: Deploys were manual (`npm run deploy` pushing to the `gh-pages` branch), and there was no CI. Dependabot PRs merged on GitHub skipped the local pre-commit hook entirely.
Change: Added `.github/workflows/ci.yml`. It runs tests, lint, format check and build on PRs and pushes, and deploys to Pages with `actions/deploy-pages` only from `main` after the checks pass. Switched the repo's Pages source from the `gh-pages` branch to "GitHub Actions". Removed the `gh-pages` package and the `deploy`/`predeploy` scripts so there is one deploy path. Pinned Node in `.nvmrc`.
Lesson: A pre-commit hook only guards commits made locally. Anything merged through the GitHub UI needs CI to be checked.

### 2026-12-05 - Branch protection on main; gh-pages branch retired
Change: Deleted the unused `gh-pages` branch (Pages now deploys from Actions). Protected `main`: the `Test, lint, build` status check is required, force pushes and deletion are blocked, and admins can bypass. "Require branches to be up to date" is off, so Dependabot PRs don't need a rebase before every merge.
Lesson: Required checks are matched by job **name**. Renaming the `check` job's `name:` in `ci.yml` silently blocks all merges until the protection rule is updated.
