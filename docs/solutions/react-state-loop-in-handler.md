---
title: Looping over React state in an event handler hangs the tab
date: 2026-02-01
tags: [react, state, hooks]
symptoms:
  - Clicking a reset button freezes the browser tab
  - Infinite loop in an event handler that reads state
---

## Problem
The Reset Counts button ran `while (buyIns > 0) removeBuyIn()`. `buyIns` was the value captured when the handler was created. `removeBuyIn()` queues a state update but never changes that captured variable, so the loop never ends.

## Fix
Added an atomic `resetCounts()` action to `TournamentProvider` that sets both counts to 0 in a single `setTournament` call, and called it from the button.

## Lesson
State updates are queued and applied after the handler returns, so a loop condition that reads state never sees them. For "reset to X" or bulk changes, add one action to the provider that does a single state update.
