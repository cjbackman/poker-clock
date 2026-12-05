import { describe, it, expect } from 'vitest';
import { shouldShowBlindChangeAlert, cuesFor } from './timerUtils';

describe('timerUtils', () => {
  describe('shouldShowBlindChangeAlert', () => {
    it('should return true if time remaining is less than or equal to 10 seconds', () => {
      expect(shouldShowBlindChangeAlert(10)).toBe(true);
      expect(shouldShowBlindChangeAlert(5)).toBe(true);
      expect(shouldShowBlindChangeAlert(1)).toBe(true);
    });

    it('should return false if time remaining is greater than 10 seconds', () => {
      expect(shouldShowBlindChangeAlert(11)).toBe(false);
      expect(shouldShowBlindChangeAlert(60)).toBe(false);
    });

    it('should return false if time remaining is 0 or negative', () => {
      expect(shouldShowBlindChangeAlert(0)).toBe(false);
      expect(shouldShowBlindChangeAlert(-1)).toBe(false);
    });
  });

  describe('cuesFor', () => {
    it('cues the countdown when the clock crosses into the last 4 seconds', () => {
      expect(cuesFor(5, 4)).toEqual(['countdown']);
    });

    it('cues the countdown when a jump skips past 4 seconds', () => {
      expect(cuesFor(7, 2)).toEqual(['countdown']);
    });

    it('cues nothing inside or outside the countdown window', () => {
      expect(cuesFor(10, 9)).toEqual([]);
      expect(cuesFor(4, 3)).toEqual([]);
    });

    it('cues the blind raise when the clock reaches zero', () => {
      expect(cuesFor(1, 0)).toEqual(['raise']);
    });

    it('cues only the raise when a jump goes straight to zero', () => {
      expect(cuesFor(30, 0)).toEqual(['raise']);
    });

    it('cues nothing when the clock is already at zero', () => {
      expect(cuesFor(0, 0)).toEqual([]);
    });
  });
});
