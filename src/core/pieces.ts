import type { Colour, Move, PieceCode, Square } from './types.ts';

export interface PlacedPiece {
  /** The square where this piece started. It names the piece for the whole game, so the screen can let it glide. */
  id: Square;
  code: PieceCode;
  square: Square;
}

const FILES = 'abcdefgh';
const HOME_ROW = 'RNBQKBNR';

function rowOfPieces(colour: Colour, rank: number, letters: string): PlacedPiece[] {
  return [...letters].map((letter, column) => {
    const square = `${FILES[column]}${rank}` as Square;
    return { id: square, code: `${colour}${letter}` as PieceCode, square };
  });
}

/** Where every piece stands after these moves. Expects legal moves, the rules are checked before. */
export function piecesAfter(moves: readonly Move[]): PlacedPiece[] {
  let pieces = [
    ...rowOfPieces('w', 1, HOME_ROW),
    ...rowOfPieces('w', 2, 'PPPPPPPP'),
    ...rowOfPieces('b', 7, 'PPPPPPPP'),
    ...rowOfPieces('b', 8, HOME_ROW),
  ];
  const on = (square: string) => pieces.find((piece) => piece.square === square);

  for (const { from, to, promotion } of moves) {
    const moving = on(from);
    if (!moving) throw new Error(`no piece on ${from}`);
    const sideways = from.charAt(0) !== to.charAt(0);
    const rank = from.charAt(1);

    // A pawn that moves sideways to an empty square takes en passant: the taken pawn stands beside it.
    const enPassant = moving.code.endsWith('P') && sideways && !on(to);
    const taken = on(enPassant ? to.charAt(0) + rank : to);

    // A king that moves two squares castles: the rook jumps over it.
    const steps = FILES.indexOf(to.charAt(0)) - FILES.indexOf(from.charAt(0));
    const castling = moving.code.endsWith('K') && Math.abs(steps) === 2;
    const rook = castling ? on((steps > 0 ? 'h' : 'a') + rank) : undefined;

    pieces = pieces
      .filter((piece) => piece !== taken)
      .map((piece) => {
        if (piece === rook) return { ...piece, square: ((steps > 0 ? 'f' : 'd') + rank) as Square };
        if (piece !== moving) return piece;
        const code = promotion ? (`${piece.code.charAt(0)}${promotion.toUpperCase()}` as PieceCode) : piece.code;
        return { ...piece, code, square: to };
      });
  }
  return pieces;
}
