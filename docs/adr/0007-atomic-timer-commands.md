# 0007. Timer measures wall-clock time, and its commands are atomic

Status: Accepted (2026-12-05). Replaces [0003](0003-wall-clock-timer.md).

## Context
ADR 0003 made the timer measure wall-clock time, which stays correct. It also made `advanceToNextLevel` call `timer.reset()` and then `timer.start()` inside `setTimeout(0)`. That delay worked around `useTimer` syncing its running flag in an effect: a `start()` right after a `reset()` read stale state and did nothing.

The workaround was itself a race. When a level ends, `useTimer` queues `isRunning = false`. If the delayed `start()` queued `isRunning = true` before React rendered the `false`, React merged them, the flag never changed, the interval was never re-created, and the clock froze on the new level while showing Pause. In browsers React usually renders first, so it mostly worked, but it depended on the order of React's scheduler, and tests could reproduce the freeze. Every caller also had to know about `useTimer`'s internal ordering.

A second effect in the provider reset the clock whenever the current level's duration changed. It reset the clock a second time on every advance, and editing the current level's duration threw away the time already played.

## Decision
- `useTimer` still records an anchor (`Date.now()` and the remaining time) when a run starts, and computes the remaining time from the elapsed time on each tick. The interval only triggers re-renders. It is not the source of time.
- Every command takes effect immediately. `start`, `pause`, `reset(seconds)`, `restart(seconds)` (set and run) and `adjust(deltaSeconds)` update their refs synchronously. Each run gets a new run number, which re-creates the interval and makes older intervals ignore their ticks. Callers can chain commands in one handler, including `restart()` from inside `onComplete`.
- `advanceToNextLevel` calls `timer.restart(nextLevel.duration)`. There is no `setTimeout`.
- The provider issues timer commands explicitly in each action, with no effect watching the level. Editing the current level's duration calls `timer.adjust(new - old)`, which keeps the time already played. Shortening it below the time played ends the level.
- `onTick(remaining, previous)` reports each move of the clock. The sound cues come from the pure `cuesFor(previous, remaining)` in `lib/timerUtils.ts`.

## Consequences
- The timer stays correct after the tab has been in the background.
- Auto-advance into a level with a different duration is covered by `Timer.test.tsx`.
- Tests use `vi.useFakeTimers()`. Don't use `vi.runAllTimers()` while the clock runs: the interval never ends.
- Don't reintroduce a delayed `start()` or an effect that resets the timer when level data changes. Add a timer command instead.
