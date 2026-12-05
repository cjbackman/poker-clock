# 0002. React Context for tournament state

Status: Accepted (2026-02-01)

## Context
The state graph is one tournament: settings, entry counts, current level, and UI flags. Redux or Zustand would add a dependency and boilerplate without a matching benefit.

## Decision
`TournamentProvider` in `src/hooks/useTournament.tsx` is the single source of truth for tournament state. It exposes atomic actions (for example `resetCounts()`) instead of raw setters. Timer state lives only in `useTimer`, and `TournamentProvider` consumes it. `useTimer` never imports `useTournament`.

## Consequences
- Derived values such as `prizePool` are computed in the provider, never stored.
- State changes are a single `setTournament` call. Don't loop over state in a handler; see [the Reset Counts infinite loop](../solutions/react-state-loop-in-handler.md).
- If the state graph grows (multiple tournaments, history), revisit this decision.
