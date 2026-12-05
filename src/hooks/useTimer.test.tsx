import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useTimer } from './useTimer';

// Audio is mocked globally in test/setup.ts via HTMLMediaElement.prototype.play

vi.mock('@/lib/audio', () => ({
  playBlindCountdownSound: vi.fn(),
  playBlindRaiseSound: vi.fn(),
  playTournamentStartSound: vi.fn(),
}));

describe('useTimer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('initial state', () => {
    it('starts with the given initial time', () => {
      const { result } = renderHook(() => useTimer({ initialTime: 300 }));
      expect(result.current.timeRemaining).toBe(300);
    });

    it('starts paused by default', () => {
      const { result } = renderHook(() => useTimer({ initialTime: 300 }));
      expect(result.current.isRunning).toBe(false);
    });
  });

  describe('start / pause', () => {
    it('start() transitions from paused to running', () => {
      const { result } = renderHook(() => useTimer({ initialTime: 300 }));

      act(() => result.current.start());

      expect(result.current.isRunning).toBe(true);
    });

    it('pause() stops a running timer', () => {
      const { result } = renderHook(() => useTimer({ initialTime: 300 }));

      act(() => result.current.start());
      act(() => result.current.pause());

      expect(result.current.isRunning).toBe(false);
    });

    it('start() after pause() continues from the paused time', () => {
      const { result } = renderHook(() => useTimer({ initialTime: 300 }));

      act(() => result.current.start());
      act(() => vi.advanceTimersByTime(3000));
      act(() => result.current.pause());
      act(() => vi.advanceTimersByTime(5000));
      act(() => result.current.start());
      act(() => vi.advanceTimersByTime(2000));

      expect(result.current.timeRemaining).toBe(295);
    });

    it('start() does nothing when already running', () => {
      const { result } = renderHook(() => useTimer({ initialTime: 300 }));

      act(() => result.current.start());
      act(() => result.current.start()); // second call is a no-op

      expect(result.current.isRunning).toBe(true);
    });

    it('start() does nothing when timeRemaining is 0', () => {
      const { result } = renderHook(() => useTimer({ initialTime: 0 }));

      act(() => result.current.start());

      expect(result.current.isRunning).toBe(false);
    });
  });

  describe('countdown', () => {
    it('decrements timeRemaining each second', () => {
      const { result } = renderHook(() => useTimer({ initialTime: 5 }));

      act(() => result.current.start());
      act(() => vi.advanceTimersByTime(1000));

      expect(result.current.timeRemaining).toBeLessThanOrEqual(4);
    });

    it('calls onTick on each tick', () => {
      const onTick = vi.fn();
      const { result } = renderHook(() => useTimer({ initialTime: 5, onTick }));

      act(() => result.current.start());
      act(() => vi.advanceTimersByTime(1000));

      expect(onTick).toHaveBeenCalled();
    });
  });

  describe('completion', () => {
    it('stops and calls onComplete when the timer reaches 0', () => {
      const onComplete = vi.fn();
      const { result } = renderHook(() => useTimer({ initialTime: 2, onComplete }));

      act(() => result.current.start());
      act(() => vi.advanceTimersByTime(3000));

      expect(result.current.isRunning).toBe(false);
      expect(onComplete).toHaveBeenCalledTimes(1);
    });

    it('timeRemaining never goes below 0', () => {
      const { result } = renderHook(() => useTimer({ initialTime: 1 }));

      act(() => result.current.start());
      act(() => vi.advanceTimersByTime(5000));

      expect(result.current.timeRemaining).toBe(0);
    });
  });

  describe('reset', () => {
    it('resets to initialTime by default', () => {
      const { result } = renderHook(() => useTimer({ initialTime: 300 }));

      act(() => result.current.start());
      act(() => vi.advanceTimersByTime(2000));
      act(() => result.current.reset());

      expect(result.current.timeRemaining).toBe(300);
      expect(result.current.isRunning).toBe(false);
    });

    it('resets to a custom time when provided', () => {
      const { result } = renderHook(() => useTimer({ initialTime: 300 }));

      act(() => result.current.reset(600));

      expect(result.current.timeRemaining).toBe(600);
    });

    it('stops a running timer', () => {
      const { result } = renderHook(() => useTimer({ initialTime: 300 }));

      act(() => result.current.start());
      act(() => result.current.reset());

      expect(result.current.isRunning).toBe(false);
    });

    it('calls onTimeChange callback when resetting', () => {
      const onTimeChange = vi.fn();
      const { result } = renderHook(() => useTimer({ initialTime: 300, onTimeChange }));

      onTimeChange.mockClear();

      act(() => result.current.reset(900));
      expect(onTimeChange).toHaveBeenCalledWith(900);
    });
  });

  describe('initialTime changes', () => {
    it('updates timeRemaining when initialTime prop changes', () => {
      const { result, rerender } = renderHook(({ initialTime }) => useTimer({ initialTime }), {
        initialProps: { initialTime: 300 },
      });

      expect(result.current.timeRemaining).toBe(300);

      rerender({ initialTime: 600 });

      expect(result.current.timeRemaining).toBe(600);
    });
  });

  describe('restart', () => {
    it('sets the time and runs from it', () => {
      const { result } = renderHook(() => useTimer({ initialTime: 300 }));

      act(() => result.current.restart(60));
      act(() => vi.advanceTimersByTime(2000));

      expect(result.current.isRunning).toBe(true);
      expect(result.current.timeRemaining).toBe(58);
    });

    it('re-anchors when the timer is already running', () => {
      const { result } = renderHook(() => useTimer({ initialTime: 300 }));

      act(() => result.current.start());
      act(() => vi.advanceTimersByTime(5000));
      act(() => result.current.restart(60));
      act(() => vi.advanceTimersByTime(1000));

      expect(result.current.timeRemaining).toBe(59);
    });

    it('keeps running when called from onComplete', () => {
      const restartRef: { current?: (s: number) => void } = {};
      const { result } = renderHook(() =>
        useTimer({ initialTime: 2, onComplete: () => restartRef.current?.(10) }),
      );
      restartRef.current = result.current.restart;

      act(() => result.current.start());
      act(() => vi.advanceTimersByTime(2000));
      act(() => vi.advanceTimersByTime(3000));

      expect(result.current.isRunning).toBe(true);
      expect(result.current.timeRemaining).toBe(7);
    });

    it('calls onTimeChange with the new time', () => {
      const onTimeChange = vi.fn();
      const { result } = renderHook(() => useTimer({ initialTime: 300, onTimeChange }));
      onTimeChange.mockClear();

      act(() => result.current.restart(60));

      expect(onTimeChange).toHaveBeenCalledWith(60);
    });
  });

  describe('adjust', () => {
    it('shifts a paused timer', () => {
      const { result } = renderHook(() => useTimer({ initialTime: 300 }));

      act(() => result.current.adjust(-100));

      expect(result.current.timeRemaining).toBe(200);
      expect(result.current.isRunning).toBe(false);
    });

    it('shifts a running timer and keeps counting from the new time', () => {
      const { result } = renderHook(() => useTimer({ initialTime: 300 }));

      act(() => result.current.start());
      act(() => vi.advanceTimersByTime(10000));
      act(() => result.current.adjust(60));
      act(() => vi.advanceTimersByTime(2000));

      expect(result.current.timeRemaining).toBe(348);
    });

    it('completes the timer when the shift reaches zero', () => {
      const onComplete = vi.fn();
      const { result } = renderHook(() => useTimer({ initialTime: 300, onComplete }));

      act(() => result.current.start());
      act(() => result.current.adjust(-500));

      expect(result.current.timeRemaining).toBe(0);
      expect(result.current.isRunning).toBe(false);
      expect(onComplete).toHaveBeenCalledTimes(1);
    });

    it('reports the move to onTick with the previous time', () => {
      const onTick = vi.fn();
      const { result } = renderHook(() => useTimer({ initialTime: 300, onTick }));

      act(() => result.current.adjust(-290));

      expect(onTick).toHaveBeenCalledWith(10, 300);
    });
  });

  it('passes the previous time to onTick on each tick', () => {
    const onTick = vi.fn();
    const { result } = renderHook(() => useTimer({ initialTime: 300, onTick }));

    act(() => result.current.start());
    act(() => vi.advanceTimersByTime(1000));

    expect(onTick).toHaveBeenCalledWith(299, 300);
  });
});
