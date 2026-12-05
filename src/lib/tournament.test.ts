import { describe, it, expect } from 'vitest';
import {
  reduce,
  initialTournamentState,
  currentLevel,
  nextLevel,
  prizePool,
  prizes,
  canRemoveLevel,
  percentageTotal,
  isDistributionValid,
  nextLevelTemplate,
  parseDuration,
  formatDuration,
  isTournamentOver,
} from './tournament';
import { blindStructures, type BlindLevel } from './blindStructures';
import type { TournamentState } from './types';

const level = (id: number, smallBlind = id * 5, duration = 900): BlindLevel => ({
  id,
  smallBlind,
  bigBlind: smallBlind * 2,
  ante: 0,
  duration,
});

const state = (
  overrides: Partial<TournamentState> = {},
  levels = [level(1), level(2), level(3)],
) => {
  const base = initialTournamentState();
  return {
    ...base,
    settings: {
      ...base.settings,
      buyInAmount: 100,
      reBuyAmount: 50,
      rent: 0,
      blindStructure: { name: 'Test', levels },
    },
    ...overrides,
  };
};

describe('initialTournamentState', () => {
  it('starts on the first level of the default preset with no entries', () => {
    const s = initialTournamentState();
    expect(s.settings.blindStructure).toEqual(blindStructures.regular);
    expect(s.currentLevelId).toBe(1);
    expect(s.buyIns).toBe(0);
    expect(s.reBuys).toBe(0);
    expect(s.isPanelOpen).toBe(false);
  });
});

describe('current and next level', () => {
  it('finds the current level and the one after it', () => {
    const s = state({ currentLevelId: 2 });
    expect(currentLevel(s).id).toBe(2);
    expect(nextLevel(s)?.id).toBe(3);
  });

  it('has no next level on the last level', () => {
    expect(nextLevel(state({ currentLevelId: 3 }))).toBeNull();
  });

  it('agree with each other when currentLevelId is missing', () => {
    const s = state({ currentLevelId: 99 });
    expect(currentLevel(s).id).toBe(1);
    expect(nextLevel(s)?.id).toBe(2);
  });
});

describe('isTournamentOver', () => {
  it('is true when the final level has run out', () => {
    expect(isTournamentOver(state({ currentLevelId: 3 }), 0)).toBe(true);
  });

  it('is false while the final level still has time', () => {
    expect(isTournamentOver(state({ currentLevelId: 3 }), 1)).toBe(false);
  });

  it('is false when an earlier level runs out', () => {
    expect(isTournamentOver(state({ currentLevelId: 2 }), 0)).toBe(false);
  });
});

describe('prize pool', () => {
  it('is buy-ins plus rebuys minus rent', () => {
    const s = state({ buyIns: 3, reBuys: 2 });
    s.settings.rent = 100;
    expect(prizePool(s)).toBe(3 * 100 + 2 * 50 - 100);
  });

  it('never goes below zero', () => {
    const s = state({ buyIns: 1 });
    s.settings.rent = 1000;
    expect(prizePool(s)).toBe(0);
  });

  it('splits by percentage in percentage mode', () => {
    const s = state({ buyIns: 10 });
    s.settings.prizeDistribution = { type: 'percentage', first: 50, second: 30, third: 20 };
    expect(prizes(s)).toEqual({ first: 500, second: 300, third: 200 });
  });

  it('uses the fixed amounts in fixed mode', () => {
    const s = state({ buyIns: 10 });
    s.settings.prizeDistribution = { type: 'fixed', first: 70, second: 20, third: 10 };
    expect(prizes(s)).toEqual({ first: 70, second: 20, third: 10 });
  });
});

describe('prize distribution validity', () => {
  it('sums the three places', () => {
    expect(percentageTotal({ type: 'percentage', first: 50, second: 30, third: 15 })).toBe(95);
  });

  it('requires percentages to sum to 100', () => {
    expect(isDistributionValid({ type: 'percentage', first: 50, second: 30, third: 20 })).toBe(
      true,
    );
    expect(isDistributionValid({ type: 'percentage', first: 50, second: 30, third: 15 })).toBe(
      false,
    );
  });

  it('accepts any fixed amounts', () => {
    expect(isDistributionValid({ type: 'fixed', first: 5, second: 1, third: 1 })).toBe(true);
  });
});

describe('canRemoveLevel', () => {
  it('allows removing a level that is not current', () => {
    expect(canRemoveLevel(state({ currentLevelId: 1 }), 3)).toBe(true);
  });

  it('forbids removing the current level', () => {
    expect(canRemoveLevel(state({ currentLevelId: 2 }), 2)).toBe(false);
  });

  it('forbids removing the last remaining level', () => {
    expect(canRemoveLevel(state({ currentLevelId: 1 }, [level(1)]), 1)).toBe(false);
  });
});

describe('nextLevelTemplate', () => {
  it('doubles the blinds of the last level and keeps its duration', () => {
    const last = { id: 4, smallBlind: 100, bigBlind: 200, ante: 25, duration: 600 };
    expect(nextLevelTemplate([level(1), last])).toEqual({
      id: 5,
      smallBlind: 200,
      bigBlind: 400,
      ante: 50,
      duration: 600,
    });
  });
});

describe('durations', () => {
  it('parses minutes', () => {
    expect(parseDuration('15')).toBe(900);
    expect(parseDuration(' 2 ')).toBe(120);
  });

  it('parses seconds with an s suffix', () => {
    expect(parseDuration('45s')).toBe(45);
  });

  it('rejects empty, zero and non-numeric input', () => {
    expect(parseDuration('')).toBeNull();
    expect(parseDuration('0')).toBeNull();
    expect(parseDuration('0s')).toBeNull();
    expect(parseDuration('abc')).toBeNull();
  });

  it('formats whole minutes as minutes and the rest as seconds', () => {
    expect(formatDuration(900)).toBe('15');
    expect(formatDuration(90)).toBe('90s');
  });
});

describe('reduce', () => {
  describe('entries', () => {
    it('adds and removes buy-ins and rebuys, never below zero', () => {
      let s = state();
      s = reduce(s, { type: 'addBuyIn' });
      s = reduce(s, { type: 'addBuyIn' });
      s = reduce(s, { type: 'addReBuy' });
      s = reduce(s, { type: 'removeBuyIn' });
      expect([s.buyIns, s.reBuys]).toEqual([1, 1]);

      s = reduce(s, { type: 'removeReBuy' });
      s = reduce(s, { type: 'removeReBuy' });
      expect(s.reBuys).toBe(0);
    });

    it('resets both counts', () => {
      const s = reduce(state({ buyIns: 4, reBuys: 2 }), { type: 'resetCounts' });
      expect([s.buyIns, s.reBuys]).toEqual([0, 0]);
    });
  });

  describe('settings', () => {
    it('merges a partial update', () => {
      const s = reduce(state(), { type: 'updateSettings', settings: { title: 'Friday' } });
      expect(s.settings.title).toBe('Friday');
      expect(s.settings.buyInAmount).toBe(100);
    });

    it('keeps buy-in and rebuy amounts at 1 or more and rent at 0 or more', () => {
      const s = reduce(state(), {
        type: 'updateSettings',
        settings: { buyInAmount: 0, reBuyAmount: -5, rent: -1 },
      });
      expect(s.settings.buyInAmount).toBe(1);
      expect(s.settings.reBuyAmount).toBe(1);
      expect(s.settings.rent).toBe(0);
    });

    it('merges a partial prize distribution', () => {
      const s = reduce(state(), { type: 'updatePrizeDistribution', distribution: { first: 70 } });
      expect(s.settings.prizeDistribution.first).toBe(70);
      expect(s.settings.prizeDistribution.type).toBe('percentage');
    });

    it('toggles the settings panel', () => {
      const s = reduce(state(), { type: 'togglePanel' });
      expect(s.isPanelOpen).toBe(true);
    });
  });

  describe('levels', () => {
    it('advances to the next level', () => {
      const s = reduce(state({ currentLevelId: 1 }), { type: 'advanceLevel' });
      expect(s.currentLevelId).toBe(2);
    });

    it('stays on the last level when advancing past it', () => {
      const s = state({ currentLevelId: 3 });
      expect(reduce(s, { type: 'advanceLevel' })).toBe(s);
    });

    it('resets to the first level even when level 1 was removed', () => {
      let s = state({ currentLevelId: 3 });
      s = reduce(s, { type: 'removeLevel', levelId: 1 });
      s = reduce(s, { type: 'resetLevels' });
      expect(s.currentLevelId).toBe(2);
      expect(nextLevel(s)?.id).toBe(3);
    });

    it('switches to a preset and starts on its first level', () => {
      const s = reduce(state({ currentLevelId: 3 }), {
        type: 'selectStructure',
        structureKey: 'regular',
      });
      expect(s.settings.blindStructure).toEqual(blindStructures.regular);
      expect(s.currentLevelId).toBe(1);
    });

    it('ignores an unknown preset', () => {
      const s = state();
      expect(reduce(s, { type: 'selectStructure', structureKey: 'nope' })).toBe(s);
    });

    it('adds a level in id order', () => {
      const s = reduce(state({}, [level(1), level(3)]), { type: 'addLevel', level: level(2) });
      expect(s.settings.blindStructure.levels.map((l) => l.id)).toEqual([1, 2, 3]);
    });

    it('removes a level that may be removed', () => {
      const s = reduce(state({ currentLevelId: 1 }), { type: 'removeLevel', levelId: 2 });
      expect(s.settings.blindStructure.levels.map((l) => l.id)).toEqual([1, 3]);
    });

    it('ignores removing the current level', () => {
      const s = state({ currentLevelId: 2 });
      expect(reduce(s, { type: 'removeLevel', levelId: 2 })).toBe(s);
    });

    it('ignores removing the last remaining level', () => {
      const s = state({ currentLevelId: 1 }, [level(1)]);
      expect(reduce(s, { type: 'removeLevel', levelId: 1 })).toBe(s);
    });

    it('updates one field of one level', () => {
      const s = reduce(state(), { type: 'updateLevel', levelId: 2, field: 'bigBlind', value: 99 });
      expect(s.settings.blindStructure.levels[1].bigBlind).toBe(99);
      expect(s.settings.blindStructure.levels[0].bigBlind).toBe(10);
    });
  });

  it('resets the whole tournament to its initial state', () => {
    const s = reduce(state({ buyIns: 5, currentLevelId: 3, isPanelOpen: true }), {
      type: 'resetTournament',
    });
    expect(s).toEqual(initialTournamentState());
  });
});
