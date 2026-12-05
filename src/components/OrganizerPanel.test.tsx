import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, fireEvent, act } from '@testing-library/react';
import OrganizerPanel from './OrganizerPanel';
import Timer from './Timer';
import { blindStructures } from '@/lib/blindStructures';
import { renderWithTournament, tournamentState } from '@/test/renderWithTournament';

vi.mock('@/lib/audio', () => ({
  playBlindCountdownSound: vi.fn(),
  playBlindRaiseSound: vi.fn(),
  playTournamentStartSound: vi.fn(),
  unlockAudio: vi.fn(),
}));

const openPanel = tournamentState({ isPanelOpen: true });

const expandSection = (name: string) => fireEvent.click(screen.getByText(name));
const durationInput = (levelId: number) =>
  document.getElementById(`duration-${levelId}`) as HTMLInputElement;
const typeDuration = (levelId: number, value: string) =>
  fireEvent.change(durationInput(levelId), { target: { value } });
const panelIsOpen = () => screen.queryByText('Organizer Settings') !== null;

describe('OrganizerPanel duration editing', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('allows clearing the duration field', () => {
    renderWithTournament(<OrganizerPanel />, openPanel);
    expandSection('Blind Structure');

    expect(durationInput(1)).toHaveValue('15');
    typeDuration(1, '');
    expect(durationInput(1)).toHaveValue('');
  });

  it('marks an empty duration as required with a red border', () => {
    renderWithTournament(<OrganizerPanel />, openPanel);
    expandSection('Blind Structure');

    typeDuration(1, '');

    expect(screen.getByText('Required')).toBeInTheDocument();
    expect(durationInput(1)).toHaveClass('border-red-500');
  });

  it('blocks closing via the close button while a duration is invalid', () => {
    renderWithTournament(<OrganizerPanel />, openPanel);
    expandSection('Blind Structure');

    typeDuration(1, '');
    fireEvent.click(screen.getByRole('button', { name: /close/i }));

    expect(panelIsOpen()).toBe(true);
  });

  it('blocks closing via the overlay while a duration is invalid', () => {
    renderWithTournament(<OrganizerPanel />, openPanel);
    expandSection('Blind Structure');

    typeDuration(1, '');
    fireEvent.click(document.querySelector('.fixed.inset-0') as HTMLElement);

    expect(panelIsOpen()).toBe(true);
  });

  it('commits a minutes value on blur', () => {
    renderWithTournament(
      <>
        <Timer />
        <OrganizerPanel />
      </>,
      openPanel,
    );
    expandSection('Blind Structure');

    typeDuration(1, '2');
    fireEvent.blur(durationInput(1));

    expect(screen.getByRole('timer')).toHaveTextContent('02:00');
  });

  it('commits a seconds value on blur and shows whole minutes as minutes', () => {
    renderWithTournament(<OrganizerPanel />, openPanel);
    expandSection('Blind Structure');

    typeDuration(2, '600s');
    fireEvent.blur(durationInput(2));

    expect(durationInput(2)).toHaveValue('10');
  });

  it('does not commit an invalid duration on blur', () => {
    renderWithTournament(
      <>
        <Timer />
        <OrganizerPanel />
      </>,
      openPanel,
    );
    expandSection('Blind Structure');

    typeDuration(1, '');
    fireEvent.blur(durationInput(1));

    expect(screen.getByText('Required')).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent('15:00');
  });

  it('allows closing after the invalid duration is fixed', () => {
    renderWithTournament(<OrganizerPanel />, openPanel);
    expandSection('Blind Structure');

    typeDuration(1, '');
    fireEvent.click(screen.getByRole('button', { name: /close/i }));
    expect(panelIsOpen()).toBe(true);

    typeDuration(1, '5');
    fireEvent.blur(durationInput(1));
    fireEvent.click(screen.getByRole('button', { name: /close/i }));

    expect(panelIsOpen()).toBe(false);
  });
});

describe('OrganizerPanel duration edits while the clock runs', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const startClock = (seconds: number) => {
    fireEvent.click(screen.getByRole('button', { name: /play/i }));
    act(() => {
      vi.advanceTimersByTime(seconds * 1000);
    });
  };

  const renderClockAndPanel = () => {
    renderWithTournament(
      <>
        <Timer />
        <OrganizerPanel />
      </>,
      openPanel,
    );
    expandSection('Blind Structure');
  };

  it('keeps elapsed time when the current level gets longer', () => {
    renderClockAndPanel();
    startClock(3);

    typeDuration(1, '20');
    fireEvent.blur(durationInput(1));
    expect(screen.getByRole('timer')).toHaveTextContent('19:57');

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByRole('timer')).toHaveTextContent('19:56');
  });

  it('ends the level when the current level is shortened below the elapsed time', () => {
    renderClockAndPanel();
    startClock(90);

    typeDuration(1, '1');
    fireEvent.blur(durationInput(1));

    expect(screen.getByText('Level 2')).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent('15:00');
  });

  it('leaves the clock alone when another level changes', () => {
    renderClockAndPanel();
    startClock(3);

    typeDuration(2, '20');
    fireEvent.blur(durationInput(2));

    expect(screen.getByRole('timer')).toHaveTextContent('14:57');
  });
});

describe('OrganizerPanel levels', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('offers no remove button on the current level', () => {
    renderWithTournament(<OrganizerPanel />, openPanel);
    expandSection('Blind Structure');

    const removeButtons = screen.getAllByRole('button', { name: /remove level/i });
    expect(removeButtons).toHaveLength(1);

    fireEvent.click(removeButtons[0]);
    expect(durationInput(1)).toBeInTheDocument();
    expect(durationInput(2)).toBeNull();
  });

  it('adds a level with doubled blinds after the last one', () => {
    renderWithTournament(<OrganizerPanel />, openPanel);
    expandSection('Blind Structure');

    fireEvent.click(screen.getByRole('button', { name: /add level/i }));

    expect(durationInput(3)).toHaveValue('15');
  });
});

describe('OrganizerPanel selections', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('selects the radio of the active blind structure preset', () => {
    renderWithTournament(
      <OrganizerPanel />,
      tournamentState({
        isPanelOpen: true,
        settings: { ...openPanel.settings, blindStructure: blindStructures.regular },
      }),
    );
    expandSection('Blind Structure');

    expect(screen.getByRole('radio', { name: /Juldagspokern/ })).toBeChecked();
  });

  it('switches the prize distribution type', () => {
    renderWithTournament(<OrganizerPanel />, openPanel);
    expandSection('Prize Distribution');

    fireEvent.mouseDown(screen.getByRole('tab', { name: /Fixed/ }));

    expect(screen.getByRole('tab', { name: /Fixed/ })).toHaveAttribute('aria-selected', 'true');
  });
});
