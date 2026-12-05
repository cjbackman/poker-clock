# 0005. TypeScript strict mode off

Status: Accepted (2026-02-01)

## Context
The codebase was scaffolded by an AI code generator with `strict: false`, `strictNullChecks: false` and `noImplicitAny: false`. Turning strict mode on in one step would mean a large diff that touches every file.

## Decision
Keep the relaxed settings for now. Tightening them gradually is welcome but not required.

## Consequences
- The compiler does not catch `null`/`undefined` mistakes. Guard optional data explicitly, and rely on tests (and the zod schema at the storage boundary) instead.
- `tsconfig.node.json` (config files) is already strict.
