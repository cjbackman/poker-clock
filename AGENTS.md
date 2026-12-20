# AGENTS.md

Poker Clock is a poker tournament timer for home games: blind levels with a countdown, buy-in and rebuy tracking, prize pool, and blind structures. React 18, TypeScript, Vite, Tailwind with shadcn/ui, and Vitest. It runs entirely in the browser with no backend, and state persists in localStorage.

Live at https://cjbackman.github.io/poker-clock/. Every push to `main` deploys automatically once CI passes ([ADR 0006](docs/adr/0006-ci-gated-deploys.md)).

## Commands

| Task                  | Command                                                 |
| --------------------- | ------------------------------------------------------- |
| Dev server            | `npm run dev` (port 8080)                               |
| Test (single run)     | `npx vitest run`                                        |
| Layout tests          | `npm run test:e2e` (Playwright, builds the app first)   |
| Lint / types / format | `npm run lint` / `npm run typecheck` / `npm run format` |
| Build                 | `npm run build`                                         |

Before finishing any change, run `npx vitest run && npm run lint && npm run typecheck && npm run format:check`. After changing layout or styles, also run `npm run test:e2e`. The pre-commit hook runs the first four commands; CI runs them plus the build and the layout tests ([ADR 0008](docs/adr/0008-browser-layout-tests.md)).

## Where things live

- `src/lib/`: pure domain logic, the domain types (`types.ts`), and the only IO modules (`storage.ts`, `audio.ts`). ESLint fails on localStorage or audio use anywhere else.
  - `tournament.ts`: the tournament rules. `reduce(state, action)` holds every state transition, and lookups like `currentLevel`, `prizePool` and `canRemoveLevel` hold every derived value. New rules go here, tested directly, not in the provider or components.
  - `blindStructures.ts` (preset data), `timerUtils.ts`, `chips.ts`.
- `src/hooks/useTournament.tsx`: `TournamentProvider`, the single source of truth for tournament state. It runs `lib/tournament.ts` through `useReducer` and adds the timer, sound and toast side effects.
- `src/hooks/useTimer.tsx`: the timer state.
- `src/components/ui/`: shadcn/ui primitives only ([ADR 0004](docs/adr/0004-shadcn-ui-copied-components.md)).
- `src/test/setup.ts`: global test mocks (Audio, ResizeObserver, matchMedia). `src/test/renderWithTournament.tsx` renders components inside the real provider.
- `GLOSSARY.md`: the domain language. Use its terms in code, tests and docs.

## Invariants

- `lib/` never imports from `hooks/` or `components/`. `useTimer` never imports `useTournament`.
- Tournament state lives only in `TournamentProvider`, and timer state only in `useTimer`. Derived values like `prizePool` are computed, never stored.
- The timer measures elapsed wall-clock time and never counts interval ticks ([ADR 0007](docs/adr/0007-atomic-timer-commands.md)).
- Domain rules:
  - Blind levels are sequential by `id`. When a level reaches 0, the next level starts automatically.
  - The current level and the last remaining level can't be removed.
  - In percentage mode, the three prize places must sum to 100.
  - `prizePool = max(0, buyIns * buyInAmount + reBuys * reBuyAmount - rent)`
  - The blind change alert shows when 10 seconds or less remain.

## How to work

- Use test-driven development: write a failing test first. Every bug fix gets a regression test.
- Put tests next to the source (`Foo.tsx` → `Foo.test.tsx`). Use React Testing Library role/text queries. Use `vi.useFakeTimers()` for anything time-based. Don't mock logic the repo owns.
- Keep diffs small. Prefer the simplest design that works; no speculative abstractions. Avoid boolean parameters that switch a function between behaviors.
- Ask before you:
  - change the `TournamentState` or `BlindLevel` shape. It is stored in users' localStorage, and the zod schema in `storage.ts` must match ([ADR 0001](docs/adr/0001-client-side-only.md)).
  - edit `src/components/ui/` primitives.
  - make major refactors.

## Gotchas

- `strictNullChecks` is off, so the compiler won't catch null mistakes ([ADR 0005](docs/adr/0005-relaxed-typescript.md)).
- `useTimer` commands (`start`, `pause`, `reset`, `restart`, `adjust`) take effect immediately and can be chained. Change the clock through a command, never with a `setTimeout` or an effect that watches level data ([ADR 0007](docs/adr/0007-atomic-timer-commands.md)).
- Prefix runtime asset paths with `import.meta.env.BASE_URL`; production is served from `/poker-clock/`.
- The `cqi`/`cqh` font sizes in `Timer.tsx` depend on the inline `containerType: 'size'` style in `Index.tsx`. The timer digits shrink by the card's height minus the badge and button below them; if you add anything to that column, update the `rem` offsets for each layout (`md:` and `short:`, a phone held sideways).
- Mocks of globals that code creates with `new` (like `AudioContext`) need a `function` implementation, not an arrow function ([details](docs/solutions/vitest-constructor-mocks.md)).
- The CI job name `Test, lint, build` is a required check on `main`. If you rename it, update the branch protection rule too.

## Recording what you learn

1. If a test, lint rule or CI check can prevent the mistake, add that first.
2. When choosing between real alternatives, add an ADR in `docs/adr/` (the template is in its README). Don't edit accepted ADRs; replace them with a new one.
3. When a fix needed reasoning that isn't visible in the code, add a write-up in `docs/solutions/`.
4. Add a line here only if agents need it on most tasks, and keep this file under about 100 lines. Git history is the changelog; don't log changes here.
