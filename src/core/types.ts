import type { Square } from 'chess.js';

export type { Square };

export type Colour = 'w' | 'b';

export type Level = 'easy' | 'medium' | 'hard';

/** What you choose before a game. */
export interface GameSetup {
  /** Your colour. The bot plays the other one. */
  you: Colour;
  level: Level;
}

export type Promotion = 'q' | 'r' | 'b' | 'n';

/** A colour and a piece, for example wK for the white king. */
export type PieceCode = `${Colour}${'K' | 'Q' | 'R' | 'B' | 'N' | 'P'}`;

/** What a player does on the board. */
export interface MoveChoice {
  from: Square;
  to: Square;
  promotion?: Promotion;
}

export interface LegalMove extends MoveChoice {
  capture: boolean;
}

/** A move that was played. */
export interface Move extends MoveChoice {
  /** As written on a scoresheet: "Nf3", "O-O", "exd6". */
  san: string;
  /** The position after the move, in the standard FEN notation. */
  fen: string;
}

export type EndReason = 'checkmate' | 'stalemate' | 'insufficient' | 'threefold' | 'fifty';

export interface Ending {
  winner: Colour | null;
  reason: EndReason;
}

export interface Position {
  fen: string;
  turn: Colour;
  /** The square of the king that is in check. */
  check: Square | null;
  /** Empty once the game has ended. */
  legalMoves: readonly LegalMove[];
  ending: Ending | null;
}
