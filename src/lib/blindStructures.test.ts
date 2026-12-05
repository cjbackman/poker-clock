import { describe, it, expect } from 'vitest';
import { blindStructures } from './blindStructures';

describe('blindStructures', () => {
  describe('predefined structures', () => {
    it('regular structure has sequential level ids starting at 1', () => {
      const { levels } = blindStructures.regular;
      levels.forEach((level, index) => {
        expect(level.id).toBe(index + 1);
      });
    });

    it('regular structure has 20 levels', () => {
      expect(blindStructures.regular.levels).toHaveLength(20);
    });

    it('every level has positive smallBlind, bigBlind, and duration', () => {
      for (const level of blindStructures.regular.levels) {
        expect(level.smallBlind).toBeGreaterThan(0);
        expect(level.bigBlind).toBeGreaterThan(0);
        expect(level.duration).toBeGreaterThan(0);
      }
    });

    it('bigBlind is always greater than smallBlind', () => {
      for (const level of blindStructures.regular.levels) {
        expect(level.bigBlind).toBeGreaterThan(level.smallBlind);
      }
    });

    it('blinds increase monotonically across levels', () => {
      const { levels } = blindStructures.regular;
      for (let i = 1; i < levels.length; i++) {
        expect(levels[i].smallBlind).toBeGreaterThan(levels[i - 1].smallBlind);
        expect(levels[i].bigBlind).toBeGreaterThan(levels[i - 1].bigBlind);
      }
    });
  });
});
