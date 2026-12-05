/**
 * Utility functions for handling local storage
 */

import { z } from 'zod';
import { TournamentState } from '@/lib/types';

// Validates persisted tournament state against the TournamentState shape.
// On failure the caller clears storage and falls back to defaults, so a stale
// or corrupt shape can never crash the app.
const BlindLevelSchema = z.object({
  id: z.number(),
  smallBlind: z.number(),
  bigBlind: z.number(),
  ante: z.number(),
  duration: z.number().positive(),
});

const TournamentStateSchema = z
  .object({
    settings: z.object({
      title: z.string(),
      buyInAmount: z.number(),
      reBuyAmount: z.number(),
      rent: z.number().default(0), // absent in state saved before rent existed
      blindStructure: z.object({
        name: z.string(),
        levels: z.array(BlindLevelSchema).min(1),
      }),
      prizeDistribution: z.object({
        type: z.enum(['percentage', 'fixed']),
        first: z.number(),
        second: z.number(),
        third: z.number(),
      }),
    }),
    buyIns: z.number(),
    reBuys: z.number(),
    currentLevelId: z.number(),
    isBlindChangeAlert: z.boolean(),
    isPanelOpen: z.boolean(),
  })
  .refine(
    (state) => state.settings.blindStructure.levels.some((l) => l.id === state.currentLevelId),
    { message: 'currentLevelId is not in the blind structure' },
  );

const STORAGE_KEY = 'poker-tournament-settings';
const TIMER_REMAINING_KEY = 'poker-timer-remaining';

/**
 * Save tournament state to local storage
 */
export const saveTournamentState = (state: TournamentState): void => {
  try {
    const serializedState = JSON.stringify(state);
    localStorage.setItem(STORAGE_KEY, serializedState);
  } catch (error) {
    console.error('Failed to save state to localStorage:', error);
  }
};

/**
 * Load tournament state from local storage.
 * Validates the persisted shape against TournamentStateSchema — if validation
 * fails (e.g. stale state from an older app version), storage is cleared and
 * null is returned so the app falls back to defaults.
 */
export const loadTournamentState = (): TournamentState | null => {
  try {
    const serializedState = localStorage.getItem(STORAGE_KEY);
    if (!serializedState) return null;
    const parsed = JSON.parse(serializedState);
    const result = TournamentStateSchema.safeParse(parsed);
    if (!result.success) {
      console.error(
        'Stored tournament state has unexpected shape, resetting:',
        result.error.message,
      );
      clearTournamentState();
      return null;
    }
    const state: TournamentState = result.data;
    return state;
  } catch (error) {
    console.error('Failed to load state from localStorage:', error);
    return null;
  }
};

/**
 * Clear tournament state from local storage
 */
export const clearTournamentState = (): void => {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(TIMER_REMAINING_KEY);
  } catch (error) {
    console.error('Failed to clear state from localStorage:', error);
  }
};

/**
 * Save timer remaining seconds to local storage
 */
export const saveTimerRemaining = (time: number): void => {
  try {
    localStorage.setItem(TIMER_REMAINING_KEY, String(time));
  } catch (error) {
    console.error('Failed to save timer remaining to localStorage:', error);
  }
};

/**
 * Load timer remaining seconds from local storage
 */
export const loadTimerRemaining = (): number | null => {
  try {
    const value = localStorage.getItem(TIMER_REMAINING_KEY);
    if (value === null) return null;
    const parsed = Number(value);
    if (Number.isNaN(parsed) || parsed < 0) return null;
    return parsed;
  } catch (error) {
    console.error('Failed to load timer remaining from localStorage:', error);
    return null;
  }
};

const SAVE_EVERY_SECONDS = 5;

/**
 * Persists the timer's remaining seconds without a synchronous localStorage
 * write on every tick: save() writes at most once per 5 timer-seconds (and
 * always at zero), and flush() writes whatever is still unsaved. Call flush()
 * whenever the time is set, and when the page may go away.
 */
export const createTimerPersistence = () => {
  let lastSaved: number | null = null;
  let pending: number | null = null;

  const write = (seconds: number) => {
    saveTimerRemaining(seconds);
    lastSaved = seconds;
    pending = null;
  };

  return {
    save(seconds: number) {
      if (lastSaved === null || seconds === 0 || lastSaved - seconds >= SAVE_EVERY_SECONDS) {
        write(seconds);
      } else {
        pending = seconds;
      }
    },
    flush() {
      if (pending !== null) write(pending);
    },
  };
};
