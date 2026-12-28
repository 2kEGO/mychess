// Words that appear in more than one place. Change them here.
import type { Colour, Ending, Level, PieceCode } from '../../core/types.ts';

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
