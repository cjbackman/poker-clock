import { useState, useEffect, useCallback, useRef } from 'react';

export interface TimerOptions {
  initialTime: number; // Initial time in seconds
  onTick?: (timeRemaining: number, previous: number) => void; // The clock moved (tick or adjust)
  onComplete?: () => void; // The clock reached zero
  onTimeChange?: (newTime: number) => void; // The time was set (reset, restart, adjust)
}

const TICK_MS = 1000;

/**
 * A countdown that measures wall-clock time (ADR 0003). Every command takes
 * effect immediately, so callers can chain them in one handler, including
 * restart() from inside onComplete (ADR 0007).
 */
export const useTimer = ({ initialTime, onTick, onComplete, onTimeChange }: TimerOptions) => {
  const [timeRemaining, setTimeRemaining] = useState<number>(initialTime);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  // Bumped on every run so the interval re-anchors even when isRunning does
  // not change (a restart while running, or a restart batched with a stop).
  const [run, setRun] = useState(0);

  const timeRemainingRef = useRef<number>(initialTime);
  const isRunningRef = useRef<boolean>(false);
  const runRef = useRef(0);
  const callbackRef = useRef({ onTick, onComplete, onTimeChange });

  useEffect(() => {
    callbackRef.current = { onTick, onComplete, onTimeChange };
  }, [onTick, onComplete, onTimeChange]);

  const setTime = useCallback((time: number) => {
    timeRemainingRef.current = time;
    setTimeRemaining(time);
  }, []);

  const setRunning = useCallback((running: boolean) => {
    isRunningRef.current = running;
    setIsRunning(running);
    if (running) {
      runRef.current += 1;
      setRun(runRef.current);
    }
  }, []);

  // Move the clock, report it, and complete at zero.
  const moveTo = useCallback(
    (next: number) => {
      const previous = timeRemainingRef.current;
      setTime(next);
      callbackRef.current.onTick?.(next, previous);
      if (next === 0) {
        setRunning(false);
        callbackRef.current.onComplete?.();
      }
    },
    [setTime, setRunning],
  );

  useEffect(() => {
    if (!isRunning) return;

    // Anchor: real clock time when this run started, and the value at that moment
    const thisRun = runRef.current;
    const anchorTime = Date.now();
    const anchorValue = timeRemainingRef.current;

    const id = setInterval(() => {
      // A pause, reset or newer run since this interval started makes it stale.
      if (!isRunningRef.current || runRef.current !== thisRun) return;
      const elapsed = Math.floor((Date.now() - anchorTime) / 1000);
      const next = Math.max(0, anchorValue - elapsed);
      if (next !== timeRemainingRef.current) moveTo(next);
    }, TICK_MS);

    return () => clearInterval(id);
  }, [isRunning, run, moveTo]);

  // Effect to update timeRemaining when initialTime changes
  useEffect(() => {
    setTime(initialTime);
    callbackRef.current.onTimeChange?.(initialTime);
  }, [initialTime, setTime]);

  const start = useCallback(() => {
    if (!isRunningRef.current && timeRemainingRef.current > 0) setRunning(true);
  }, [setRunning]);

  const pause = useCallback(() => {
    if (isRunningRef.current) setRunning(false);
  }, [setRunning]);

  /** Stop and set the time. */
  const reset = useCallback(
    (newTime: number = initialTime) => {
      setRunning(false);
      setTime(newTime);
      callbackRef.current.onTimeChange?.(newTime);
    },
    [initialTime, setRunning, setTime],
  );

  /** Set the time and run from it. */
  const restart = useCallback(
    (newTime: number) => {
      setTime(newTime);
      callbackRef.current.onTimeChange?.(newTime);
      setRunning(newTime > 0);
    },
    [setRunning, setTime],
  );

  /** Shift the time by deltaSeconds, never below zero; reaching zero completes. */
  const adjust = useCallback(
    (deltaSeconds: number) => {
      const next = Math.max(0, timeRemainingRef.current + deltaSeconds);
      if (next === timeRemainingRef.current) return;
      callbackRef.current.onTimeChange?.(next);
      moveTo(next);
      if (next > 0 && isRunningRef.current) setRunning(true); // re-anchor
    },
    [moveTo, setRunning],
  );

  return {
    timeRemaining,
    isRunning,
    start,
    pause,
    reset,
    restart,
    adjust,
  };
};
