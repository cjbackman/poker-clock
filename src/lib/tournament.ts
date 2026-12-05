import { blindStructures, type BlindLevel } from './blindStructures';
import type { PrizeDistribution, TournamentSettings, TournamentState } from './types';

// The tournament rules: every state transition and every derived value.
// Pure, so the provider only wires it to React, the timer, sound and toasts.

export type TournamentAction =
  | { type: 'updateSettings'; settings: Partial<TournamentSettings> }
  | { type: 'updatePrizeDistribution'; distribution: Partial<PrizeDistribution> }
  | { type: 'selectStructure'; structureKey: string }
  | { type: 'addLevel'; level: BlindLevel }
  | { type: 'removeLevel'; levelId: number }
  | { type: 'updateLevel'; levelId: number; field: keyof BlindLevel; value: number }
  | { type: 'addBuyIn' }
  | { type: 'removeBuyIn' }
  | { type: 'addReBuy' }
  | { type: 'removeReBuy' }
  | { type: 'resetCounts' }
  | { type: 'advanceLevel' }
  | { type: 'resetLevels' }
  | { type: 'resetTournament' }
  | { type: 'togglePanel' };

export const initialTournamentState = (): TournamentState => ({
  settings: {
    title: `♣♦ Juldagspokern ${new Date().getFullYear()} ♥♠`,
    buyInAmount: 400,
    reBuyAmount: 400,
    rent: 1500,
    blindStructure: blindStructures.regular,
    prizeDistribution: { type: 'percentage', first: 60, second: 25, third: 15 },
  },
  buyIns: 0,
  reBuys: 0,
  currentLevelId: 1,
  isPanelOpen: false,
});

// A missing currentLevelId reads as the first level, for both lookups.
const currentIndex = (state: TournamentState): number =>
  Math.max(
    0,
    state.settings.blindStructure.levels.findIndex((l) => l.id === state.currentLevelId),
  );

export const currentLevel = (state: TournamentState): BlindLevel =>
  state.settings.blindStructure.levels[currentIndex(state)];

export const nextLevel = (state: TournamentState): BlindLevel | null =>
  state.settings.blindStructure.levels[currentIndex(state) + 1] ?? null;

/** The final level has run out: the clock has nothing left to advance to. */
export const isTournamentOver = (state: TournamentState, timeRemaining: number): boolean =>
  timeRemaining === 0 && nextLevel(state) === null;

export const prizePool = ({ buyIns, reBuys, settings }: TournamentState): number =>
  Math.max(0, buyIns * settings.buyInAmount + reBuys * settings.reBuyAmount - settings.rent);

export const prizes = (state: TournamentState) => {
  const { type, first, second, third } = state.settings.prizeDistribution;
  if (type === 'fixed') return { first, second, third };
  const pool = prizePool(state);
  return {
    first: (pool * first) / 100,
    second: (pool * second) / 100,
    third: (pool * third) / 100,
  };
};

export const percentageTotal = ({ first, second, third }: PrizeDistribution): number =>
  first + second + third;

export const isDistributionValid = (distribution: PrizeDistribution): boolean =>
  distribution.type === 'fixed' || percentageTotal(distribution) === 100;

export const canRemoveLevel = (state: TournamentState, levelId: number): boolean =>
  state.settings.blindStructure.levels.length > 1 && levelId !== currentLevel(state).id;

export const nextLevelTemplate = (levels: BlindLevel[]): BlindLevel => {
  const last = levels[levels.length - 1];
  return {
    id: last.id + 1,
    smallBlind: last.smallBlind * 2,
    bigBlind: last.bigBlind * 2,
    ante: last.ante > 0 ? last.ante * 2 : 0,
    duration: last.duration,
  };
};

/** Minutes ("15") or seconds with an s suffix ("45s"); null when not a positive number. */
export const parseDuration = (value: string): number | null => {
  const trimmed = value.trim();
  if (trimmed === '') return null;
  if (trimmed.endsWith('s')) {
    const seconds = parseInt(trimmed.slice(0, -1));
    return !isNaN(seconds) && seconds > 0 ? seconds : null;
  }
  const minutes = parseInt(trimmed);
  return !isNaN(minutes) && minutes > 0 ? minutes * 60 : null;
};

export const formatDuration = (seconds: number): string =>
  seconds % 60 === 0 ? String(seconds / 60) : `${seconds}s`;

const clampSettings = (settings: TournamentSettings): TournamentSettings => ({
  ...settings,
  buyInAmount: Math.max(1, settings.buyInAmount),
  reBuyAmount: Math.max(1, settings.reBuyAmount),
  rent: Math.max(0, settings.rent),
});

const withLevels = (state: TournamentState, levels: BlindLevel[]): TournamentState => ({
  ...state,
  settings: {
    ...state.settings,
    blindStructure: { ...state.settings.blindStructure, levels },
  },
});

export const reduce = (state: TournamentState, action: TournamentAction): TournamentState => {
  const levels = state.settings.blindStructure.levels;

  switch (action.type) {
    case 'updateSettings':
      return { ...state, settings: clampSettings({ ...state.settings, ...action.settings }) };

    case 'updatePrizeDistribution':
      return {
        ...state,
        settings: {
          ...state.settings,
          prizeDistribution: { ...state.settings.prizeDistribution, ...action.distribution },
        },
      };

    case 'selectStructure': {
      const structure = blindStructures[action.structureKey];
      if (!structure) return state;
      return {
        ...state,
        settings: { ...state.settings, blindStructure: structure },
        currentLevelId: structure.levels[0].id,
      };
    }

    case 'addLevel':
      return withLevels(
        state,
        [...levels, action.level].sort((a, b) => a.id - b.id),
      );

    case 'removeLevel':
      if (!canRemoveLevel(state, action.levelId)) return state;
      return withLevels(
        state,
        levels.filter((l) => l.id !== action.levelId),
      );

    case 'updateLevel':
      return withLevels(
        state,
        levels.map((l) => (l.id === action.levelId ? { ...l, [action.field]: action.value } : l)),
      );

    case 'addBuyIn':
      return { ...state, buyIns: state.buyIns + 1 };
    case 'removeBuyIn':
      return { ...state, buyIns: Math.max(0, state.buyIns - 1) };
    case 'addReBuy':
      return { ...state, reBuys: state.reBuys + 1 };
    case 'removeReBuy':
      return { ...state, reBuys: Math.max(0, state.reBuys - 1) };
    case 'resetCounts':
      return { ...state, buyIns: 0, reBuys: 0 };

    case 'advanceLevel': {
      const next = nextLevel(state);
      if (!next) return state;
      return { ...state, currentLevelId: next.id };
    }

    case 'resetLevels':
      return { ...state, currentLevelId: levels[0].id };

    case 'resetTournament':
      return initialTournamentState();

    case 'togglePanel':
      return { ...state, isPanelOpen: !state.isPanelOpen };
  }
};
