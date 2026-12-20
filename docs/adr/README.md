# Architecture Decision Records

One file per decision that had real alternatives. An ADR records why the code has its shape. Once accepted, an ADR is never edited. To change a decision, write a new ADR and set the old one's status to `Superseded by NNNN`.

| ADR | Decision |
|---|---|
| [0001](0001-client-side-only.md) | Client-side only, state in localStorage |
| [0002](0002-react-context-for-state.md) | React Context for tournament state |
| [0003](0003-wall-clock-timer.md) | Timer measures wall-clock time (superseded by 0007) |
| [0004](0004-shadcn-ui-copied-components.md) | shadcn/ui components copied into the repo |
| [0005](0005-relaxed-typescript.md) | TypeScript strict mode off |
| [0006](0006-ci-gated-deploys.md) | CI-gated deploys to GitHub Pages |
| [0007](0007-atomic-timer-commands.md) | Timer measures wall-clock time, and its commands are atomic |
| [0008](0008-browser-layout-tests.md) | Browser layout tests with Playwright |

## Template

```markdown
# NNNN. Title

Status: Accepted (YYYY-MM-DD)

## Context
What forces made a decision necessary.

## Decision
What we chose.

## Consequences
What this makes easier or harder, and what must stay true.
```
