# 0008. Browser layout tests with Playwright

Status: Accepted (2026-12-20)

## Context

Vitest runs components in jsdom, which has no layout engine: every element has zero size, so no unit test can tell whether something fits on screen. In December 2026 the play button spilled out of the timer card on 1280×720 screens. The digits scaled with the card's width while its height was fixed, and every check in CI passed.

The clock is shown on phones, laptops and TVs, so layout is part of what the app must get right.

## Decision

Run layout tests in a real browser with Playwright, in `e2e/`, against the production build. They load the app at a fixed list of screen sizes and assert rules about the layout, such as "every element in the timer card stays inside it" and "the page doesn't scroll sideways". They run in the required CI check, in Chromium only.

We chose rule-based assertions over screenshot comparison. Screenshots catch more, but font rendering differs between macOS and Linux, and every intended visual change would need new reference images. For a one-person app that upkeep isn't worth it.

## Consequences

- Layout bugs that break a rule fail CI. Layout bugs no rule describes, such as text that is too small, still get through.
- CI takes longer: it downloads Chromium and builds the app a second time.
- Elements the tests find need a role, text or `data-testid`.
- The pre-commit hook doesn't run these tests, because they need a build. Run `npm run test:e2e` after changing layout.
