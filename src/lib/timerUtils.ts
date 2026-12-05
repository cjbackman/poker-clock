/**
 * Check if the timer should show a blind change alert
 * @param timeRemaining Time remaining in seconds
 * @returns Boolean indicating whether to show the alert
 */
export const shouldShowBlindChangeAlert = (timeRemaining: number): boolean => {
  return timeRemaining > 0 && timeRemaining <= 10;
};

export type Cue = 'countdown' | 'raise';

const COUNTDOWN_SECONDS = 4;

/**
 * The sound cues for one move of the clock from `previous` to `remaining`
 * seconds: the countdown on entering the last 4 seconds, the blind raise on
 * reaching zero.
 */
export const cuesFor = (previous: number, remaining: number): Cue[] => {
  if (remaining === 0) return previous > 0 ? ['raise'] : [];
  if (previous > COUNTDOWN_SECONDS && remaining <= COUNTDOWN_SECONDS) return ['countdown'];
  return [];
};
