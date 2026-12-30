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

/** How the bot plays at a level. The numbers of today are in engine/opponent/profiles.ts. */
export interface BotProfile {
  /** How many half-moves Stockfish looks ahead. */
  depth: number;
  /** Out of how many good moves the bot chooses: see movePicker.ts. */
  candidates: number;
  /** How far below the best move an ordinary move may be. Higher is weaker. */
  spread: number;
  /** How often the bot makes a real mistake on purpose: 0.1 is one move in ten. */
  slip: number;
  /** Whether it knows the openings in openings.ts. */
  openings: boolean;
  /** The bot never replies sooner, in milliseconds, so you can see what it moved. */
  replyAfter: number;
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

/** Hundredths of a pawn, or in how many moves checkmate can be forced. Above zero is good for the side it is seen from. */
export type Score = { cp: number } | { mate: number };

/** A move of a game, and when it was played. */
export interface TimedMove extends Move {
  /** In milliseconds, the way Date.now() counts them. */
  at: number;
  /** What Stockfish thinks of the position after the move, seen from White. Missing when it had no time to finish. */
  evaluation?: Score;
}

export type EndReason = 'checkmate' | 'resignation' | 'stalemate' | 'insufficient' | 'threefold' | 'fifty';

export interface Ending {
  winner: Colour | null;
  reason: EndReason;
}

/** Moves that were taken back. They are kept, because they are often the mistakes worth looking at later. */
export interface TakenBack {
  /** The position they were played in. */
  fen: string;
  moves: readonly TimedMove[];
  /** How the game had ended, when taking them back opened it again. */
  ending: Ending | null;
}

/** A game as it is stored. Everything that is missing here follows from the moves. */
export interface GameRecord extends GameSetup {
  /** Different for every game, so a stored game can be found again. */
  id: string;
  /** How the bot plays in this game. The levels may change later, and then this still says how strong it was. */
  profile: BotProfile;
  /** In milliseconds, the way Date.now() counts them. */
  startedAt: number;
  /** Null while the game goes on. */
  endedAt: number | null;
  moves: readonly TimedMove[];
  takenBack: readonly TakenBack[];
  ending: Ending | null;
}

/** A game that is over. */
export interface FinishedGame extends GameRecord {
  endedAt: number;
  ending: Ending;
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
