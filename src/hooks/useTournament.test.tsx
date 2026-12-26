import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { TournamentProvider, useTournament } from './useTournament';
import { ReactNode } from 'react';
import * as storageModule from '@/lib/storage';
import * as audioModule from '@/lib/audio';
import { installFakeWakeLock } from '@/test/fakeWakeLock';

vi.mock('@/lib/audio', () => ({
  playBlindCountdownSound: vi.fn(),
  playBlindRaiseSound: vi.fn(),
  playTournamentStartSound: vi.fn(),
}));

vi.mock('@/components/ui/use-toast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <TournamentProvider>{children}</TournamentProvider>
);

describe('useTournament', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('throws when used outside TournamentProvider', () => {
    // Suppress console.error for expected error
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useTournament())).toThrow(
      'useTournament must be used within a TournamentProvider',
    );
  });

  describe('default state', () => {
    it('initializes with default settings when nothing in localStorage', () => {
      const { result } = renderHook(() => useTournament(), { wrapper });

      expect(result.current.tournament.settings.title).toBe(
        `♣♦ Juldagspokern ${new Date().getFullYear()} ♥♠`,
      );
      expect(result.current.tournament.settings.buyInAmount).toBe(400);
      expect(result.current.tournament.settings.reBuyAmount).toBe(400);
      expect(result.current.tournament.buyIns).toBe(0);
      expect(result.current.tournament.reBuys).toBe(0);
      expect(result.current.tournament.currentLevelId).toBe(1);
    });

    it('loads state from localStorage when available', () => {
      const saved = {
        settings: {
          title: 'Saved Game',
          buyInAmount: 200,
          reBuyAmount: 100,
          blindStructure: {
            name: 'Test',
            levels: [{ id: 1, smallBlind: 5, bigBlind: 10, ante: 0, duration: 600 }],
          },
          prizeDistribution: { type: 'percentage', first: 60, second: 30, third: 10 },
        },
        buyIns: 8,
        reBuys: 3,
        currentLevelId: 1,
        isPanelOpen: false,
      };
      localStorage.setItem('poker-tournament-settings', JSON.stringify(saved));

      const { result } = renderHook(() => useTournament(), { wrapper });

      expect(result.current.tournament.settings.title).toBe('Saved Game');
      expect(result.current.tournament.buyIns).toBe(8);
      expect(result.current.tournament.reBuys).toBe(3);
    });
  });

  describe('derived values', () => {
    it('calculates prizePool from buyIns and reBuys', () => {
      const { result } = renderHook(() => useTournament(), { wrapper });

      // Zero out rent so we can test buy-in math in isolation
      act(() => result.current.updateSettings({ rent: 0 }));

      // Start with 0 buyIns, 0 reBuys -> pool = 0
      expect(result.current.prizePool).toBe(0);

      act(() => result.current.addBuyIn());
      act(() => result.current.addBuyIn());
      act(() => result.current.addReBuy());

      // 2 * 400 + 1 * 400 = 1200
      expect(result.current.prizePool).toBe(1200);
    });
  });

  describe('blind structure presets', () => {
    it('updateBlindStructure changes to a predefined structure and resets to level 1', () => {
      const { result } = renderHook(() => useTournament(), { wrapper });

      // Advance to level 2 first
      act(() => result.current.advanceToNextLevel());

      // Now switch structure - should reset to level 1
      act(() => result.current.updateBlindStructure('regular'));

      expect(result.current.tournament.currentLevelId).toBe(1);
    });
  });

  describe('timer completion (onComplete callback)', () => {
    it('auto-advances and plays sound when timer reaches zero', () => {
      // Use a short-duration structure so the timer completes quickly
      const saved = {
        settings: {
          title: 'Short Game',
          buyInAmount: 100,
          reBuyAmount: 100,
          blindStructure: {
            name: 'Short',
            levels: [
              { id: 1, smallBlind: 5, bigBlind: 10, ante: 0, duration: 2 },
              { id: 2, smallBlind: 10, bigBlind: 20, ante: 0, duration: 2 },
            ],
          },
          prizeDistribution: { type: 'percentage', first: 50, second: 35, third: 15 },
        },
        buyIns: 0,
        reBuys: 0,
        currentLevelId: 1,
        isPanelOpen: false,
      };
      localStorage.setItem('poker-tournament-settings', JSON.stringify(saved));

      const { result } = renderHook(() => useTournament(), { wrapper });

      // Start the timer
      act(() => result.current.timer.start());

      // Advance past the 2-second duration so the timer completes
      act(() => vi.advanceTimersByTime(3000));

      // onComplete should have fired: blind raise sound played, level advanced
      expect(audioModule.playBlindRaiseSound).toHaveBeenCalled();
      expect(result.current.tournament.currentLevelId).toBe(2);
    });

    it('handles completion on the final level without advancing', () => {
      // Single-level structure: no next level exists
      const saved = {
        settings: {
          title: 'Final Level Test',
          buyInAmount: 100,
          reBuyAmount: 100,
          blindStructure: {
            name: 'Single',
            levels: [{ id: 1, smallBlind: 5, bigBlind: 10, ante: 0, duration: 2 }],
          },
          prizeDistribution: { type: 'percentage', first: 50, second: 35, third: 15 },
        },
        buyIns: 0,
        reBuys: 0,
        currentLevelId: 1,
        isPanelOpen: false,
      };
      localStorage.setItem('poker-tournament-settings', JSON.stringify(saved));

      const { result } = renderHook(() => useTournament(), { wrapper });

      act(() => result.current.timer.start());
      act(() => vi.advanceTimersByTime(3000));

      // Should have played sound and set alert, but NOT advanced (no next level)
      expect(audioModule.playBlindRaiseSound).toHaveBeenCalled();
      expect(result.current.tournament.currentLevelId).toBe(1);
    });
  });

  describe('level advancement', () => {
    it('advanceToNextLevel moves to the next level', () => {
      const { result } = renderHook(() => useTournament(), { wrapper });

      expect(result.current.tournament.currentLevelId).toBe(1);

      act(() => result.current.advanceToNextLevel());

      expect(result.current.tournament.currentLevelId).toBe(2);
    });
  });

  describe('reset levels', () => {
    it('resetLevels resets level to 1', () => {
      const { result } = renderHook(() => useTournament(), { wrapper });

      act(() => result.current.advanceToNextLevel());

      act(() => result.current.resetLevels());

      expect(result.current.tournament.currentLevelId).toBe(1);
    });
  });

  describe('reset timer', () => {
    it('resetTimer resets timer to current level duration', () => {
      const { result } = renderHook(() => useTournament(), { wrapper });

      // Start and partially run the timer
      act(() => result.current.timer.start());
      act(() => vi.advanceTimersByTime(5000));
      act(() => result.current.timer.pause());

      const levelDuration = result.current.currentLevel.duration;
      expect(result.current.timer.timeRemaining).toBeLessThan(levelDuration);

      act(() => result.current.resetTimer());

      expect(result.current.timer.timeRemaining).toBe(levelDuration);
    });

    it('resetTimer keeps current level and buy-ins unchanged', () => {
      const { result } = renderHook(() => useTournament(), { wrapper });

      act(() => result.current.addBuyIn());
      act(() => result.current.addBuyIn());
      act(() => result.current.advanceToNextLevel());

      const levelBefore = result.current.tournament.currentLevelId;
      const buyInsBefore = result.current.tournament.buyIns;

      act(() => result.current.resetTimer());

      expect(result.current.tournament.currentLevelId).toBe(levelBefore);
      expect(result.current.tournament.buyIns).toBe(buyInsBefore);
    });
  });

  describe('tournament reset', () => {
    it('resetTournament restores all defaults', () => {
      const { result } = renderHook(() => useTournament(), { wrapper });

      // Modify state
      act(() => result.current.addBuyIn());
      act(() => result.current.addReBuy());
      act(() => result.current.updateSettings({ title: 'Modified' }));

      act(() => result.current.resetTournament());

      expect(result.current.tournament.settings.title).toBe(
        `♣♦ Juldagspokern ${new Date().getFullYear()} ♥♠`,
      );
      expect(result.current.tournament.buyIns).toBe(0);
      expect(result.current.tournament.reBuys).toBe(0);
      expect(result.current.tournament.currentLevelId).toBe(1);
    });

    it('resetTournament clears localStorage', () => {
      const clearSpy = vi.spyOn(storageModule, 'clearTournamentState');
      const { result } = renderHook(() => useTournament(), { wrapper });

      act(() => result.current.resetTournament());

      expect(clearSpy).toHaveBeenCalled();
    });
  });

  describe('localStorage persistence', () => {
    it('saves state to localStorage on updates', () => {
      const saveSpy = vi.spyOn(storageModule, 'saveTournamentState');
      const { result } = renderHook(() => useTournament(), { wrapper });

      // Clear initial save calls
      saveSpy.mockClear();

      act(() => result.current.addBuyIn());

      expect(saveSpy).toHaveBeenCalled();
      const savedState = saveSpy.mock.calls[saveSpy.mock.calls.length - 1][0];
      expect(savedState.buyIns).toBe(1);
    });

    it.each([
      ['pagehide', () => window.dispatchEvent(new Event('pagehide'))],
      ['beforeunload', () => window.dispatchEvent(new Event('beforeunload'))],
      [
        'the page becoming hidden',
        () => {
          vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
          document.dispatchEvent(new Event('visibilitychange'));
        },
      ],
    ])('saves the latest remaining time on %s', (_label, leavePage) => {
      const { result } = renderHook(() => useTournament(), { wrapper });

      act(() => result.current.timer.start());
      act(() => vi.advanceTimersByTime(2000));
      const remaining = result.current.timer.timeRemaining;
      expect(storageModule.loadTimerRemaining()).not.toBe(remaining);

      leavePage();

      expect(storageModule.loadTimerRemaining()).toBe(remaining);
    });

    it('initializes timer with saved timeRemaining from localStorage', () => {
      const saved = {
        settings: {
          title: 'Saved Game',
          buyInAmount: 200,
          reBuyAmount: 100,
          blindStructure: {
            name: 'Test',
            levels: [{ id: 1, smallBlind: 5, bigBlind: 10, ante: 0, duration: 600 }],
          },
          prizeDistribution: { type: 'percentage', first: 60, second: 30, third: 10 },
        },
        buyIns: 0,
        reBuys: 0,
        currentLevelId: 1,
        isPanelOpen: false,
      };
      localStorage.setItem('poker-tournament-settings', JSON.stringify(saved));
      localStorage.setItem('poker-timer-remaining', '245');

      const { result } = renderHook(() => useTournament(), { wrapper });

      // Timer should show the saved 245 seconds, not the full 600 duration
      expect(result.current.timer.timeRemaining).toBe(245);
    });

    it('falls back to level duration when no saved timer remaining exists', () => {
      const saved = {
        settings: {
          title: 'Saved Game',
          buyInAmount: 200,
          reBuyAmount: 100,
          blindStructure: {
            name: 'Test',
            levels: [{ id: 1, smallBlind: 5, bigBlind: 10, ante: 0, duration: 600 }],
          },
          prizeDistribution: { type: 'percentage', first: 60, second: 30, third: 10 },
        },
        buyIns: 0,
        reBuys: 0,
        currentLevelId: 1,
        isPanelOpen: false,
      };
      localStorage.setItem('poker-tournament-settings', JSON.stringify(saved));

      const { result } = renderHook(() => useTournament(), { wrapper });

      expect(result.current.timer.timeRemaining).toBe(600);
    });
  });

  describe('screen wake lock', () => {
    let screen: ReturnType<typeof installFakeWakeLock>;

    beforeEach(() => {
      screen = installFakeWakeLock();
    });

    afterEach(() => {
      screen.uninstall();
    });

    it('keeps the screen on while the timer runs, including into the next level', async () => {
      const { result } = renderHook(() => useTournament(), { wrapper });
      expect(screen.heldLocks()).toBe(0);

      await act(async () => result.current.timer.start());
      expect(screen.heldLocks()).toBe(1);

      const levelSeconds = result.current.currentLevel.duration;
      await act(async () => vi.advanceTimersByTime(levelSeconds * 1000));
      expect(result.current.currentLevel.id).toBe(2);
      expect(screen.heldLocks()).toBe(1);
      expect(screen.requestCount()).toBe(1);

      await act(async () => result.current.timer.pause());
      expect(screen.heldLocks()).toBe(0);
    });
  });
});
