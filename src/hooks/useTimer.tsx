import { useState, useEffect, useCallback, useRef } from 'react';

export interface TimerOptions {
  initialTime: number; // Initial time in seconds
  onTick?: (timeRemaining: number) => void; // Callback on each tick
  onComplete?: () => void; // Callback when timer reaches zero
  onTimeChange?: (newTime: number) => void; // Callback when time is changed
}

const TICK_MS = 1000;

export const useTimer = ({ initialTime, onTick, onComplete, onTimeChange }: TimerOptions) => {
  const [timeRemaining, setTimeRemaining] = useState<number>(initialTime);
  const [isRunning, setIsRunning] = useState<boolean>(false);

  // Use refs to avoid stale closures in useEffect
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timeRemainingRef = useRef<number>(initialTime);
  const isRunningRef = useRef<boolean>(false);
  const callbackRef = useRef({ onTick, onComplete, onTimeChange });

  // Update callback refs when they change
  useEffect(() => {
    callbackRef.current = { onTick, onComplete, onTimeChange };
  }, [onTick, onComplete, onTimeChange]);

  // Timer setup and cleanup
  useEffect(() => {
    // Clear interval on unmount
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, []);

  // Effect to start/stop timer when isRunning changes
  useEffect(() => {
    if (isRunning) {
      // Clear any existing interval
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }

      // Anchor: real clock time when this run started, and the value at that moment
      const anchorTime = Date.now();
      const anchorValue = timeRemainingRef.current;

      // Create a new interval
      intervalRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - anchorTime) / 1000);
        const newRemaining = Math.max(0, anchorValue - elapsed);

        if (newRemaining !== timeRemainingRef.current) {
          timeRemainingRef.current = newRemaining;
          setTimeRemaining(newRemaining);

          // Call onTick callback
          if (callbackRef.current.onTick) {
            callbackRef.current.onTick(newRemaining);
          }

          // Check if timer is complete
          if (newRemaining === 0) {
            // Stop the timer
            setIsRunning(false);
            isRunningRef.current = false;

            if (intervalRef.current) {
              clearInterval(intervalRef.current);
              intervalRef.current = null;
            }

            // Call onComplete callback
            if (callbackRef.current.onComplete) {
              callbackRef.current.onComplete();
            }
          }
        }
      }, TICK_MS);
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    isRunningRef.current = isRunning;
  }, [isRunning]);

  // Effect to update timeRemaining when initialTime changes
  useEffect(() => {
    setTimeRemaining(initialTime);
    timeRemainingRef.current = initialTime;

    // Call onTimeChange callback
    if (callbackRef.current.onTimeChange) {
      callbackRef.current.onTimeChange(initialTime);
    }
  }, [initialTime]);

  // Start the timer
  const start = useCallback(() => {
    if (!isRunningRef.current && timeRemainingRef.current > 0) {
      setIsRunning(true);
    }
  }, []);

  // Pause the timer
  const pause = useCallback(() => {
    if (isRunningRef.current) {
      setIsRunning(false);
    }
  }, []);

  // Reset the timer
  const reset = useCallback(
    (newTime?: number) => {
      const resetTime = newTime !== undefined ? newTime : initialTime;

      // First stop the timer if it's running
      if (isRunningRef.current) {
        setIsRunning(false);
      }

      // Then update the time
      setTimeRemaining(resetTime);
      timeRemainingRef.current = resetTime;

      // Call onTimeChange callback
      if (callbackRef.current.onTimeChange) {
        callbackRef.current.onTimeChange(resetTime);
      }
    },
    [initialTime],
  );

  return {
    timeRemaining,
    isRunning,
    start,
    pause,
    reset,
  };
};
