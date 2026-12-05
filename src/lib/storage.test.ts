import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  saveTournamentState,
  loadTournamentState,
  clearTournamentState,
  saveTimerRemaining,
  loadTimerRemaining,
  createTimerPersistence,
} from './storage';
import { TournamentState } from '@/hooks/useTournament';

const makeTournamentState = (overrides?: Partial<TournamentState>): TournamentState => ({
  settings: {
    title: 'Test Tournament',
    buyInAmount: 400,
    reBuyAmount: 400,
    rent: 0,
    blindStructure: {
      name: 'Test',
      levels: [{ id: 1, smallBlind: 10, bigBlind: 20, ante: 0, duration: 1200 }],
    },
    prizeDistribution: { type: 'percentage', first: 50, second: 35, third: 15 },
  },
  buyIns: 5,
  reBuys: 2,
  currentLevelId: 1,
  isPanelOpen: false,
  ...overrides,
});

describe('storage', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  describe('saveTournamentState', () => {
    it('serializes and stores state under the correct key', () => {
      const state = makeTournamentState();
      saveTournamentState(state);

      const raw = localStorage.getItem('poker-tournament-settings');
      expect(raw).not.toBeNull();
      expect(JSON.parse(raw!)).toEqual(state);
    });

    it('overwrites previously saved state', () => {
      saveTournamentState(makeTournamentState({ buyIns: 3 }));
      saveTournamentState(makeTournamentState({ buyIns: 7 }));

      const loaded = JSON.parse(localStorage.getItem('poker-tournament-settings')!);
      expect(loaded.buyIns).toBe(7);
    });

    it('handles localStorage errors gracefully', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('QuotaExceeded');
      });

      saveTournamentState(makeTournamentState());

      expect(consoleSpy).toHaveBeenCalledWith(
        'Failed to save state to localStorage:',
        expect.any(Error),
      );
    });
  });

  describe('loadTournamentState', () => {
    it('returns the saved state when present', () => {
      const state = makeTournamentState({ buyIns: 10 });
      localStorage.setItem('poker-tournament-settings', JSON.stringify(state));

      expect(loadTournamentState()).toEqual(state);
    });

    it('returns null when nothing is saved', () => {
      expect(loadTournamentState()).toBeNull();
    });

    it('defaults rent to 0 for state saved before rent existed', () => {
      const state = makeTournamentState();
      const { rent: _rent, ...settingsWithoutRent } = state.settings;
      localStorage.setItem(
        'poker-tournament-settings',
        JSON.stringify({ ...state, settings: settingsWithoutRent }),
      );

      expect(loadTournamentState()?.settings.rent).toBe(0);
    });

    it.each([
      ['a blind structure without levels', { name: 'Test' }],
      ['an empty level list', { name: 'Test', levels: [] }],
      [
        'a level missing its duration',
        { name: 'Test', levels: [{ id: 1, smallBlind: 10, bigBlind: 20, ante: 0 }] },
      ],
    ])('rejects %s and clears storage', (_label, blindStructure) => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const state = makeTournamentState();
      localStorage.setItem(
        'poker-tournament-settings',
        JSON.stringify({ ...state, settings: { ...state.settings, blindStructure } }),
      );

      expect(loadTournamentState()).toBeNull();
      expect(localStorage.getItem('poker-tournament-settings')).toBeNull();
    });

    it('drops the stored alert flag from state saved by older versions', () => {
      localStorage.setItem(
        'poker-tournament-settings',
        JSON.stringify({ ...makeTournamentState(), isBlindChangeAlert: true }),
      );

      expect(loadTournamentState()).not.toHaveProperty('isBlindChangeAlert');
    });

    it('rejects a current level that is not in the blind structure', () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      localStorage.setItem(
        'poker-tournament-settings',
        JSON.stringify(makeTournamentState({ currentLevelId: 7 })),
      );

      expect(loadTournamentState()).toBeNull();
    });

    it('returns null when stored JSON is invalid', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      localStorage.setItem('poker-tournament-settings', '{invalid json');

      expect(loadTournamentState()).toBeNull();
      expect(consoleSpy).toHaveBeenCalled();
    });
  });

  describe('clearTournamentState', () => {
    it('removes the saved state', () => {
      localStorage.setItem('poker-tournament-settings', '{}');
      clearTournamentState();

      expect(localStorage.getItem('poker-tournament-settings')).toBeNull();
    });

    it('does not throw when key does not exist', () => {
      expect(() => clearTournamentState()).not.toThrow();
    });

    it('handles localStorage errors gracefully', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
        throw new Error('SecurityError');
      });

      clearTournamentState();

      expect(consoleSpy).toHaveBeenCalledWith(
        'Failed to clear state from localStorage:',
        expect.any(Error),
      );
    });

    it('also clears timer remaining', () => {
      localStorage.setItem('poker-timer-remaining', '42');
      clearTournamentState();

      expect(localStorage.getItem('poker-timer-remaining')).toBeNull();
    });
  });

  describe('saveTimerRemaining', () => {
    it('stores the time under the correct key', () => {
      saveTimerRemaining(300);

      expect(localStorage.getItem('poker-timer-remaining')).toBe('300');
    });

    it('overwrites previously saved value', () => {
      saveTimerRemaining(300);
      saveTimerRemaining(150);

      expect(localStorage.getItem('poker-timer-remaining')).toBe('150');
    });

    it('handles localStorage errors gracefully', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('QuotaExceeded');
      });

      saveTimerRemaining(300);

      expect(consoleSpy).toHaveBeenCalledWith(
        'Failed to save timer remaining to localStorage:',
        expect.any(Error),
      );
    });
  });

  describe('loadTimerRemaining', () => {
    it('returns the saved value when present', () => {
      localStorage.setItem('poker-timer-remaining', '42');

      expect(loadTimerRemaining()).toBe(42);
    });

    it('returns null when nothing is saved', () => {
      expect(loadTimerRemaining()).toBeNull();
    });

    it('returns null for non-numeric values', () => {
      localStorage.setItem('poker-timer-remaining', 'abc');

      expect(loadTimerRemaining()).toBeNull();
    });

    it('returns null for negative values', () => {
      localStorage.setItem('poker-timer-remaining', '-5');

      expect(loadTimerRemaining()).toBeNull();
    });
  });

  describe('createTimerPersistence', () => {
    const saved = () => loadTimerRemaining();

    it('saves the first value right away', () => {
      createTimerPersistence().save(600);
      expect(saved()).toBe(600);
    });

    it('saves at most once per 5 timer-seconds', () => {
      const persistence = createTimerPersistence();
      persistence.save(600);
      persistence.save(599);
      persistence.save(596);
      expect(saved()).toBe(600);

      persistence.save(595);
      expect(saved()).toBe(595);
    });

    it('always saves zero', () => {
      const persistence = createTimerPersistence();
      persistence.save(3);
      persistence.save(0);
      expect(saved()).toBe(0);
    });

    it('flush writes the latest unsaved value', () => {
      const persistence = createTimerPersistence();
      persistence.save(600);
      persistence.save(598);
      persistence.flush();
      expect(saved()).toBe(598);
    });

    it('flush does nothing when everything is saved', () => {
      const persistence = createTimerPersistence();
      persistence.save(600);
      localStorage.clear();
      persistence.flush();
      expect(saved()).toBeNull();
    });
  });
});
