# 0003. Timer measures wall-clock time

Status: Superseded by [0007](0007-atomic-timer-commands.md)

## Context
Browsers throttle `setInterval` in background tabs, so a timer that counts ticks drifts. A blind clock that drifts is wrong in the one way that matters.

## Decision
`useTimer` records an anchor time (`Date.now()`) when it starts and computes the remaining time from the elapsed time on each tick. The interval only triggers re-renders; it is not the source of time.

When a level ends, `advanceToNextLevel` calls `timer.reset(nextLevel.duration)` and then calls `timer.start()` inside `setTimeout(..., 0)`, so the start runs after the reset has been processed. Calling it synchronously starts the timer from stale state.

## Consequences
- The timer stays correct after the tab has been in the background.
- Tests use `vi.useFakeTimers()`, which controls both `Date.now()` and intervals.
- Do not "simplify" the `setTimeout(0)` into a synchronous call without a test that covers the auto-start after a level advances.
