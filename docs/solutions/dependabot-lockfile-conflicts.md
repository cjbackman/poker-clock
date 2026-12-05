---
title: Merging many Dependabot PRs one at a time causes lockfile conflicts
date: 2026-12-05
tags: [dependencies, dependabot, npm]
symptoms:
  - Dependabot PRs conflict in package-lock.json after merging one of them
  - Several Dependabot PRs bump the same package to different versions
---

## Problem
Nineteen Dependabot PRs had piled up. Almost all of them edited `package-lock.json`, several overlapped (vite/vitest groups targeting different majors), and some lockfile diffs were large deletions (for example, esbuild entries no longer needed after vite 8). Merging them one by one would conflict on nearly every merge.

## Fix
Batch them on one branch:
1. Apply each target version with `npm install <pkg>@<version>` (direct deps) or `npm update <pkg>` (transitive deps), keeping the highest version where PRs overlap.
2. Run the full checks: `npx vitest run && npm run lint && npm run format:check && npm run build`.
3. Open one PR listing the PRs it replaces. After merging, close those with a "superseded by #N" comment.

## Lesson
Major-version bumps (vitest, vite, zod) can break tests even when the app code is unaffected. Read the changelog's breaking changes, and read the warnings in the test and build output: they point to the next breakage. CI now runs on every Dependabot PR (ADR 0006), so a single bump can be merged directly when its check passes. Batch only when the PRs conflict with each other.
