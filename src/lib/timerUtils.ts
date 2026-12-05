/**
 * Check if the timer should show a blind change alert
 * @param timeRemaining Time remaining in seconds
 * @returns Boolean indicating whether to show the alert
 */
export const shouldShowBlindChangeAlert = (timeRemaining: number): boolean => {
  return timeRemaining > 0 && timeRemaining <= 10;
};
