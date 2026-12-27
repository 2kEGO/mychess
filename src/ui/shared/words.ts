// Words that appear in more than one place. Change them here.
import type { Colour, Ending, PieceCode } from '../../core/types.ts';

export const COLOUR = { w: 'White', b: 'Black' } as const;

const PIECE: Record<string, string> = { K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight', P: 'pawn' };

/** For example "white pawn". */
export function pieceName(code: PieceCode): string {
  return `${COLOUR[code.charAt(0) as Colour].toLowerCase()} ${PIECE[code.charAt(1)]}`;
}

/** Says how a game ended. `halfMoves` counts the moves of both players. */
export function endingText({ winner, reason }: Ending, halfMoves: number): { head: string; why: string } {
  return {
    head: winner ? `${COLOUR[winner]} won` : 'Draw',
    why: {
      checkmate: `Checkmate on move ${Math.ceil(halfMoves / 2)}`,
      stalemate: 'Stalemate: no legal move left',
      insufficient: 'Too few pieces left to checkmate',
      threefold: 'The same position came up three times',
      fifty: '50 moves without a capture or pawn move',
    }[reason],
  };
}
