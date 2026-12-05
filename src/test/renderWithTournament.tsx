import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { TournamentProvider } from '@/hooks/useTournament';
import { saveTournamentState } from '@/lib/storage';
import type { TournamentState } from '@/lib/types';
import type { BlindLevel } from '@/lib/blindStructures';

export const level = (id: number, duration: number, smallBlind = id * 5): BlindLevel => ({
  id,
  smallBlind,
  bigBlind: smallBlind * 2,
  ante: 0,
  duration,
});

export const tournamentState = (overrides: Partial<TournamentState> = {}): TournamentState => ({
  settings: {
    title: 'Test Tournament',
    buyInAmount: 20,
    reBuyAmount: 20,
    rent: 0,
    blindStructure: { name: 'Test', levels: [level(1, 900), level(2, 900)] },
    prizeDistribution: { type: 'percentage', first: 60, second: 30, third: 10 },
  },
  buyIns: 0,
  reBuys: 0,
  currentLevelId: 1,
  isBlindChangeAlert: false,
  isPanelOpen: false,
  ...overrides,
});

/**
 * Render inside the real TournamentProvider, seeded through the storage
 * module the provider loads from on mount.
 */
export const renderWithTournament = (
  ui: ReactElement,
  state: TournamentState = tournamentState(),
) => {
  saveTournamentState(state);
  return render(<TournamentProvider>{ui}</TournamentProvider>);
};
