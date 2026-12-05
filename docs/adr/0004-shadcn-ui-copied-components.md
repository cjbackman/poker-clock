# 0004. shadcn/ui components copied into the repo

Status: Accepted (2026-02-01)

## Context
The project needs accessible primitives (dialogs, sliders, toasts) without taking on a component library as a runtime dependency.

## Decision
Use shadcn/ui: Radix-based components are copied into `src/components/ui/`, and the repo owns that code.

## Consequences
- `src/components/ui/` holds only generic primitives. Business logic goes in `src/components/`.
- Edits to the primitives should be rare and deliberate (ask first), so they stay easy to refresh from upstream.
- ESLint relaxes `no-empty-object-type` and `only-export-components` for that folder only.
