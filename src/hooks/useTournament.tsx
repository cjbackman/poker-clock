import { useState, useReducer, createContext, useContext, ReactNode, useEffect } from 'react';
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
import { useWakeLock } from './useWakeLock';
import { cuesFor } from '@/lib/timerUtils';
import { playBlindCountdownSound, playBlindRaiseSound } from '@/lib/audio';
import { useToast } from '@/components/ui/use-toast';
import {
  saveTournamentState,
  loadTournamentState,
  clearTournamentState,
  createTimerPersistence,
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

  const [timerPersistence] = useState(createTimerPersistence);

  // Save the latest remaining time whenever the page may go away. iOS Safari
  // doesn't reliably fire beforeunload, so also listen for pagehide and hidden.
  useEffect(() => {
    const flush = () => timerPersistence.flush();
    const flushWhenHidden = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('beforeunload', flush);
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', flushWhenHidden);
    return () => {
      window.removeEventListener('beforeunload', flush);
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', flushWhenHidden);
    };
  }, [timerPersistence]);

  // Timer setup with callbacks
  const timer = useTimer({
    initialTime: initialTimeRemaining,
    onTick: (remaining, previous) => {
      timerPersistence.save(remaining);
      for (const cue of cuesFor(previous, remaining)) {
        if (cue === 'countdown') playBlindCountdownSound();
        if (cue === 'raise') playBlindRaiseSound();
      }
    },
    onTimeChange: (newTime) => {
      // The time was set, not ticked: write it immediately.
      timerPersistence.save(newTime);
      timerPersistence.flush();
    },
    onComplete: () => {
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

  useWakeLock(timer.isRunning);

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
  const updateBlindLevel = (levelId: number, field: keyof BlindLevel, value: number) => {
    dispatch({ type: 'updateLevel', levelId, field, value });
    // Editing the current level's duration keeps the time already played.
    if (field === 'duration' && levelId === currentLevel.id) {
      timer.adjust(value - currentLevel.duration);
    }
  };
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
    dispatch({ type: 'resetLevels' });
    timer.reset(tournament.settings.blindStructure.levels[0].duration);
    toast({ title: 'Levels Reset', description: 'Reset to the first level' });
  };

  const resetCurrentTimer = () => {
    timer.reset(currentLevel.duration);
    toast({ title: 'Timer Reset', description: 'Timer reset to current level duration' });
  };

  const advanceToNextLevel = () => {
    if (!nextLevel) return;
    dispatch({ type: 'advanceLevel' });
    timer.restart(nextLevel.duration);

    toast({
      title: 'New Blind Level',
      description: `Level ${nextLevel.id}: ${nextLevel.smallBlind}/${nextLevel.bigBlind}`,
      variant: 'default',
    });
  };

  const resetTournament = () => {
    clearTournamentState();
    dispatch({ type: 'resetTournament' });
    timer.reset(initialTournamentState().settings.blindStructure.levels[0].duration);
    toast({
      title: 'Tournament Completely Reset',
      description: 'All settings restored to defaults',
    });
  };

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
