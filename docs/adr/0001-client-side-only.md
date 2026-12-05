# 0001. Client-side only, state in localStorage

Status: Accepted (2026-02-01)

## Context
The app serves single organizers running a home game. There are no user accounts and no shared state between devices, and hosting must be free: GitHub Pages serves static files only.

## Decision
No backend. Tournament state is serialized as JSON in localStorage under the `poker-tournament-settings` key. All localStorage access goes through `src/lib/storage.ts`, which validates loaded state with a zod schema (`TournamentStateSchema`) and falls back to defaults when the data is invalid.

## Consequences
- The app works offline after the first load and survives page refreshes.
- Organizers' saved tournaments are stored in the `TournamentState` shape. Changing that shape (or `BlindLevel`) requires updating the zod schema, and possibly a migration. Otherwise existing saved state fails validation and is reset to defaults.
- Keeping IO in `storage.ts` lets the rest of the code be tested without touching localStorage.
