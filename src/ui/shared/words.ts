// Words that appear in more than one place. Change them here.
import type { Colour, Ending, Level, PieceCode } from '../../core/types.ts';
import type { Restored } from '../../storage/backup.ts';

export const COLOUR = { w: 'White', b: 'Black' } as const;

export const LEVEL = { easy: 'Easy', medium: 'Medium', hard: 'Hard' } as const;

export function botName(level: Level): string {
  return `${LEVEL[level]} bot`;
}

const PIECE: Record<string, string> = { K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight', P: 'pawn' };

/** For example "white pawn". */
export function pieceName(code: PieceCode): string {
  return `${COLOUR[code.charAt(0) as Colour].toLowerCase()} ${PIECE[code.charAt(1)]}`;
}

const SCORES = {
  w: { text: '1–0', w: '1', b: '0' },
  b: { text: '0–1', w: '0', b: '1' },
  draw: { text: '½–½', w: '½', b: '½' },
} as const;

/** The score of a finished game, White first, and the points of each side. */
export function resultScore(winner: Colour | null) {
  return SCORES[winner ?? 'draw'];
}

const REASONS = {
  checkmate: 'Checkmate',
  resignation: 'You resigned',
  stalemate: 'Stalemate',
  insufficient: 'Too few pieces',
  threefold: 'Repeated position',
  fifty: '50-move rule',
} as const;

/** How a game ended for you, short enough for a list. */
export function outcomeText({ winner, reason }: Ending, you: Colour): { head: string; why: string } {
  return { head: winner === null ? 'Draw' : winner === you ? 'Won' : 'Lost', why: REASONS[reason] };
}

/** What happened to the games of a backup file. */
export function restoredText({ restored, known, broken }: Restored): string {
  if (restored + known + broken === 0) return 'Nothing to restore. There are no games in this file.';
  if (restored + broken === 0) return 'Nothing to restore. Every game in this file is already here.';
  return [
    restored ? `Restored ${restored} ${restored === 1 ? 'game' : 'games'}.` : 'Nothing to restore.',
    known && `${known} ${known === 1 ? 'was' : 'were'} already here.`,
    broken && `${broken} could not be read.`,
  ]
    .filter(Boolean)
    .join(' ');
}

/** For example "3 Dec 2026". */
export function dateText(time: number): string {
  return new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Says how a game ended for you. `halfMoves` counts the moves of both players. */
export function endingText({ winner, reason }: Ending, you: Colour, halfMoves: number): { head: string; why: string } {
  const moves = Math.ceil(halfMoves / 2);
  return {
    head: winner === null ? 'Draw' : winner === you ? 'You won' : 'You lost',
    why: {
      checkmate: `Checkmate on move ${moves}`,
      resignation: `You resigned after ${moves} ${moves === 1 ? 'move' : 'moves'}`,
      stalemate: 'Stalemate: no legal move left',
      insufficient: 'Too few pieces left to checkmate',
      threefold: 'The same position came up three times',
      fifty: '50 moves without a capture or pawn move',
    }[reason],
  };
}
