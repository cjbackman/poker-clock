---
title: Vitest 4+ rejects arrow-function mocks called with `new`
date: 2026-12-05
tags: [vitest, testing, mocks, upgrade]
symptoms:
  - "TypeError: ()=>({...}) is not a constructor"
  - audio.test.ts fails after a Vitest major upgrade
---

## Problem
Since Vitest 4, a `vi.fn()` that the code under test calls with `new` must have a `function` or `class` implementation. `src/lib/audio.ts` calls `new AudioContext()`, and the test stubbed it with `vi.fn().mockImplementation(() => ({ ... }))`. Arrow functions can't be called with `new`, so every audio test failed.

## Fix
```ts
vi.stubGlobal(
  'AudioContext',
  vi.fn().mockImplementation(function () {
    return { /* ... */ };
  }),
);
```

## Lesson
When mocking a global that the code creates with `new` (`AudioContext`, `ResizeObserver`, `IntersectionObserver`, ...), use a `function` implementation.

The shared mock in `src/test/setup.ts` had the same bug, unnoticed because nothing constructed it under the shared setup. `src/test/setup.test.ts` now constructs the global `AudioContext` mock, so a regression there fails immediately.
