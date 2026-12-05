import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, fireEvent, act } from '@testing-library/react';
import Timer from './Timer';
import * as audioModule from '@/lib/audio';
import { renderWithTournament, tournamentState, level } from '@/test/renderWithTournament';
import { saveTimerRemaining } from '@/lib/storage';

vi.mock('@/lib/audio', () => ({
  playBlindCountdownSound: vi.fn(),
  playBlindRaiseSound: vi.fn(),
  playTournamentStartSound: vi.fn(),
  unlockAudio: vi.fn(),
}));

const withLevels = (...levels: ReturnType<typeof level>[]) =>
  tournamentState({
    settings: { ...tournamentState().settings, blindStructure: { name: 'Test', levels } },
  });

const clock = () => screen.getByRole('timer').textContent;
const advanceSeconds = (seconds: number) =>
  act(() => {
    vi.advanceTimersByTime(seconds * 1000);
  });

describe('Timer', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows the current level's duration, blinds and next level", () => {
    renderWithTournament(<Timer />, withLevels(level(1, 900, 5), level(2, 900, 10)));

    expect(clock()).toBe('15:00');
    expect(screen.getByText('Level 1')).toBeInTheDocument();
    expect(screen.getByText('5 / 10')).toBeInTheDocument();
    expect(screen.getByText('10 / 20')).toBeInTheDocument();
  });

  it('shows Final Level on the last level', () => {
    renderWithTournament(<Timer />, withLevels(level(1, 900)));

    expect(screen.getByText('Final Level')).toBeInTheDocument();
  });

  it('counts down while running and stops when paused', () => {
    renderWithTournament(<Timer />);

    fireEvent.click(screen.getByRole('button', { name: /play/i }));
    advanceSeconds(3);
    expect(clock()).toBe('14:57');

    fireEvent.click(screen.getByRole('button', { name: /pause/i }));
    advanceSeconds(3);
    expect(clock()).toBe('14:57');
    expect(screen.getByRole('button', { name: /play/i })).toBeInTheDocument();
  });

  it('plays the tournament start sound only when starting level 1 from the top', () => {
    renderWithTournament(<Timer />);

    fireEvent.click(screen.getByRole('button', { name: /play/i }));
    advanceSeconds(1);
    fireEvent.click(screen.getByRole('button', { name: /pause/i }));
    fireEvent.click(screen.getByRole('button', { name: /play/i }));

    expect(audioModule.playTournamentStartSound).toHaveBeenCalledTimes(1);
  });

  it('toggles play and pause with the spacebar', () => {
    renderWithTournament(<Timer />);

    fireEvent.keyDown(window, { code: 'Space' });
    expect(screen.getByRole('button', { name: /pause/i })).toBeInTheDocument();

    fireEvent.keyDown(window, { code: 'Space' });
    expect(screen.getByRole('button', { name: /play/i })).toBeInTheDocument();
  });

  it('turns the clock red in the last 10 seconds', () => {
    renderWithTournament(<Timer />, withLevels(level(1, 12), level(2, 12)));

    fireEvent.click(screen.getByRole('button', { name: /play/i }));
    expect(screen.getByRole('timer')).not.toHaveClass('text-poker-red');
    advanceSeconds(2);
    expect(screen.getByRole('timer')).toHaveClass('text-poker-red');
  });

  it('plays the countdown sound once when 4 seconds remain', () => {
    renderWithTournament(<Timer />, withLevels(level(1, 10), level(2, 10)));

    fireEvent.click(screen.getByRole('button', { name: /play/i }));
    advanceSeconds(5);
    expect(audioModule.playBlindCountdownSound).not.toHaveBeenCalled();

    advanceSeconds(1);
    expect(audioModule.playBlindCountdownSound).toHaveBeenCalledTimes(1);

    advanceSeconds(2);
    expect(audioModule.playBlindCountdownSound).toHaveBeenCalledTimes(1);
  });

  it('advances to the next level when the clock hits zero', () => {
    renderWithTournament(<Timer />, withLevels(level(1, 2, 5), level(2, 2, 10)));

    fireEvent.click(screen.getByRole('button', { name: /play/i }));
    advanceSeconds(2);

    expect(screen.getByText('Level 2')).toBeInTheDocument();
    expect(screen.getByText('10 / 20')).toBeInTheDocument();
    expect(clock()).toBe('00:02');
    expect(audioModule.playBlindRaiseSound).toHaveBeenCalledTimes(1);
  });

  it('keeps counting down on the new level after auto-advancing', () => {
    renderWithTournament(<Timer />, withLevels(level(1, 2), level(2, 5)));

    fireEvent.click(screen.getByRole('button', { name: /play/i }));
    advanceSeconds(2);
    advanceSeconds(1);

    expect(clock()).toBe('00:04');
  });

  describe('tournament over', () => {
    const currentBlinds = () => screen.getByText('Current Blinds').parentElement;

    it('pulses the current blinds when the final level runs out', () => {
      renderWithTournament(<Timer />, withLevels(level(1, 2)));

      fireEvent.click(screen.getByRole('button', { name: /play/i }));
      advanceSeconds(1);
      expect(currentBlinds()).not.toHaveClass('animate-pulse-alert');

      advanceSeconds(1);
      expect(currentBlinds()).toHaveClass('animate-pulse-alert');
    });

    it('does not pulse when an earlier level runs out and the next one starts', () => {
      renderWithTournament(<Timer />, withLevels(level(1, 2), level(2, 5)));

      fireEvent.click(screen.getByRole('button', { name: /play/i }));
      advanceSeconds(2);

      expect(currentBlinds()).not.toHaveClass('animate-pulse-alert');
    });

    it('still pulses after a reload at the end of the final level', () => {
      saveTimerRemaining(0);
      renderWithTournament(<Timer />, withLevels(level(1, 2)));

      expect(currentBlinds()).toHaveClass('animate-pulse-alert');
    });
  });
});
