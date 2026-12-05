import {
  useState,
  useReducer,
  createContext,
  useContext,
  ReactNode,
  useEffect,
  useRef,
} from 'react';
import { BlindLevel, blindStructures } from '@/lib/blindStructures';
import { PrizeDistribution, TournamentSettings, TournamentState } from '@/lib/types';
import {
  reduce,
  initialTournamentState,
  currentLevel as currentLevelOf,
  nextLevel as nextLevelOf,
  prizePool as prizePoolOf,
  prizes as prizesOf,
} from '@/lib/tournament';
import { useTimer } from './useTimer';
import { playBlindCountdownSound, playBlindRaiseSound } from '@/lib/audio';
import { useToast } from '@/components/ui/use-toast';
import {
  saveTournamentState,
  loadTournamentState,
  clearTournamentState,
  saveTimerRemaining,
  loadTimerRemaining,
} from '@/lib/storage';

// Re-export types from lib/types for consumers that import from this hook
export type {
  PrizeDistributionType,
  PrizeDistribution,
  TournamentSettings,
  TournamentState,
} from '@/lib/types';

export interface TournamentContextValue {
  // State
  tournament: TournamentState;
  timer: ReturnType<typeof useTimer>;

  // Current info
  currentLevel: BlindLevel;
  nextLevel: BlindLevel | null;
  prizePool: number;
  prizes: { first: number; second: number; third: number };

  // Actions
  updateSettings: (settings: Partial<TournamentSettings>) => void;
  updateBlindStructure: (structureKey: string) => void;
  addBuyIn: () => void;
  removeBuyIn: () => void;
  addReBuy: () => void;
  removeReBuy: () => void;
  resetCounts: () => void;
  advanceToNextLevel: () => void;
  resetLevels: () => void;
  resetTimer: () => void;
  resetTournament: () => void;
  toggleSettingsPanel: () => void;

  // Prize distribution
  updatePrizeDistribution: (distribution: Partial<PrizeDistribution>) => void;

  // Custom blind structure management
  addBlindLevel: (level: BlindLevel) => void;
  removeBlindLevel: (levelId: number) => void;
  updateBlindLevel: (levelId: number, field: keyof BlindLevel, value: number) => void;
}

// Create context with a default value
const TournamentContext = createContext<TournamentContextValue | undefined>(undefined);

// Custom hook to use the tournament context
export const useTournament = (): TournamentContextValue => {
  const context = useContext(TournamentContext);
  if (!context) {
    throw new Error('useTournament must be used within a TournamentProvider');
  }
  return context;
};

// Provider component
export const TournamentProvider = ({ children }: { children: ReactNode }) => {
  const { toast } = useToast();

  // Initialize tournament state, checking local storage first
  const [tournament, dispatch] = useReducer(
    reduce,
    undefined,
    () => loadTournamentState() ?? initialTournamentState(),
  );

  const currentLevel = currentLevelOf(tournament);
  const nextLevel = nextLevelOf(tournament);
  const prizePool = prizePoolOf(tournament);
  const prizes = prizesOf(tournament);

  // Compute initial timer value once at mount (restore from localStorage if available)
  const [initialTimeRemaining] = useState(() => {
    return loadTimerRemaining() ?? currentLevel.duration;
  });

  // Track initial mount to skip the duration-reset effect on first render
  const isInitialMount = useRef(true);

  // Track whether the countdown sound has been played for the current level
  const countdownPlayed = useRef(false);

  // Throttle localStorage timer writes: track the last saved value and the
  // latest pending value so we can flush on page unload.
  const lastSavedRemaining = useRef<number>(0);
  const pendingTimerRemaining = useRef<number | null>(null);

  // Flush latest pending value on page unload so recovery is accurate.
  useEffect(() => {
    const flush = () => {
      if (pendingTimerRemaining.current !== null) {
        saveTimerRemaining(pendingTimerRemaining.current);
      }
    };
    window.addEventListener('beforeunload', flush);
    return () => window.removeEventListener('beforeunload', flush);
  }, []);

  // Timer setup with callbacks
  const timer = useTimer({
    initialTime: initialTimeRemaining,
    onTick: (remaining) => {
      // Write to localStorage at most every 5 seconds to reduce sync I/O.
      // Track by timer-seconds elapsed (1 tick = 1 second in production).
      pendingTimerRemaining.current = remaining;
      if (lastSavedRemaining.current === 0 || lastSavedRemaining.current - remaining >= 5) {
        saveTimerRemaining(remaining);
        lastSavedRemaining.current = remaining;
        pendingTimerRemaining.current = null;
      }

      // Play countdown sound 4 seconds before blind change
      if (remaining <= 4 && remaining > 0 && !countdownPlayed.current) {
        playBlindCountdownSound();
        countdownPlayed.current = true;
      }
    },
    onTimeChange: (newTime) => {
      // Level changes are infrequent — write immediately for accurate recovery
      saveTimerRemaining(newTime);
      lastSavedRemaining.current = 0;
      pendingTimerRemaining.current = null;
    },
    onComplete: () => {
      // When the timer completes, show the blind change alert and play a sound
      dispatch({ type: 'levelComplete' });
      playBlindRaiseSound();

      // Show a toast notification
      toast({
        title: 'Blind Level Complete',
        description: nextLevel
          ? `New blinds: ${nextLevel.smallBlind}/${nextLevel.bigBlind}`
          : 'This is the final level',
        variant: 'default',
      });

      // Auto-advance to the next level
      if (nextLevel) {
        advanceToNextLevel();
      }
    },
  });

  // Save tournament state to local storage whenever it changes
  useEffect(() => {
    saveTournamentState(tournament);
  }, [tournament]);

  const updateSettings = (settings: Partial<TournamentSettings>) =>
    dispatch({ type: 'updateSettings', settings });
  const updatePrizeDistribution = (distribution: Partial<PrizeDistribution>) =>
    dispatch({ type: 'updatePrizeDistribution', distribution });
  const addBlindLevel = (level: BlindLevel) => dispatch({ type: 'addLevel', level });
  const removeBlindLevel = (levelId: number) => dispatch({ type: 'removeLevel', levelId });
  const updateBlindLevel = (levelId: number, field: keyof BlindLevel, value: number) =>
    dispatch({ type: 'updateLevel', levelId, field, value });
  const addBuyIn = () => dispatch({ type: 'addBuyIn' });
  const removeBuyIn = () => dispatch({ type: 'removeBuyIn' });
  const addReBuy = () => dispatch({ type: 'addReBuy' });
  const removeReBuy = () => dispatch({ type: 'removeReBuy' });
  const resetCounts = () => dispatch({ type: 'resetCounts' });
  const toggleSettingsPanel = () => dispatch({ type: 'togglePanel' });

  const updateBlindStructure = (structureKey: string) => {
    const structure = blindStructures[structureKey];
    if (!structure) return;
    dispatch({ type: 'selectStructure', structureKey });
    timer.reset(structure.levels[0].duration);
  };

  const resetLevels = () => {
    countdownPlayed.current = false;
    dispatch({ type: 'resetLevels' });
    timer.reset(tournament.settings.blindStructure.levels[0].duration);
    toast({ title: 'Levels Reset', description: 'Reset to the first level' });
  };

  const resetCurrentTimer = () => {
    countdownPlayed.current = false;
    timer.reset(currentLevel.duration);
    toast({ title: 'Timer Reset', description: 'Timer reset to current level duration' });
  };

  const advanceToNextLevel = () => {
    if (!nextLevel) return;
    dispatch({ type: 'advanceLevel' });
    countdownPlayed.current = false;
    timer.reset(nextLevel.duration);

    // Start AFTER the reset is processed (ADR 0003)
    setTimeout(() => {
      timer.start();
    }, 0);

    toast({
      title: 'New Blind Level',
      description: `Level ${nextLevel.id}: ${nextLevel.smallBlind}/${nextLevel.bigBlind}`,
      variant: 'default',
    });
  };

  const resetTournament = () => {
    countdownPlayed.current = false;
    clearTournamentState();
    dispatch({ type: 'resetTournament' });
    timer.reset(initialTournamentState().settings.blindStructure.levels[0].duration);
    toast({
      title: 'Tournament Completely Reset',
      description: 'All settings restored to defaults',
    });
  };

  // Reset timer when current level changes (skip on initial mount to preserve saved time)
  const { reset: timerReset } = timer;
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    timerReset(currentLevel.duration);
  }, [currentLevel.duration, timerReset]);

  // Create the context value
  const contextValue: TournamentContextValue = {
    tournament,
    timer,
    currentLevel,
    nextLevel,
    prizePool,
    prizes,
    updateSettings,
    updateBlindStructure,
    addBuyIn,
    removeBuyIn,
    addReBuy,
    removeReBuy,
    resetCounts,
    resetLevels,
    resetTimer: resetCurrentTimer,
    advanceToNextLevel,
    resetTournament,
    toggleSettingsPanel,
    updatePrizeDistribution,
    addBlindLevel,
    removeBlindLevel,
    updateBlindLevel,
  };

  return <TournamentContext.Provider value={contextValue}>{children}</TournamentContext.Provider>;
};
