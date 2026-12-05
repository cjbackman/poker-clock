---
title: Remaining time is lost when a phone locks or the tab is closed
date: 2026-12-05
tags: [storage, mobile, ios, timer]
symptoms:
  - After reopening the app on a phone, the clock shows several seconds more than it should
  - Remaining time is restored from an older value after locking the phone or switching apps
---

## Problem
To avoid a synchronous localStorage write every second, the remaining time is saved at most once per 5 timer-seconds, and the latest value is kept pending. The pending value was only written on `beforeunload`. iOS Safari (and mobile browsers in general) often doesn't fire `beforeunload` when the page is backgrounded, the phone locks, or the tab is closed from the app switcher. The page can then be discarded with up to 4 seconds unsaved.

## Fix
`createTimerPersistence()` in `src/lib/storage.ts` owns the throttle and the pending value. `TournamentProvider` calls its `flush()` on `beforeunload`, `pagehide`, and `visibilitychange` when `document.visibilityState === 'hidden'`. The last two fire reliably on mobile, including when the phone locks. The provider tests cover all three.

## Lesson
On mobile, treat "the page became hidden" as the last chance to save. Don't rely on `beforeunload`, or on `unload`, which is deprecated.
