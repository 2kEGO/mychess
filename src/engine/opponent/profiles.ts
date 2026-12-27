import type { Level } from '../../core/types.ts';

/** Our own way to play below full strength: see movePicker.ts. */
export interface PickerStyle {
  /** Out of how many good moves the bot chooses. */
  candidates: number;
  /** How far below the best move an ordinary move may be. Higher is weaker. */
  spread: number;
  /** How often the bot makes a real mistake: 0.1 is one move in ten. */
  slip: number;
}

/** Stockfish's own way: it plays like a player with this rating. */
export interface RatingStyle {
  elo: number;
}

export interface Profile {
  /** How many half-moves Stockfish looks ahead. */
  depth: number;
  style: PickerStyle | RatingStyle;
  /** The bot never replies sooner, in milliseconds, so you can see what it moved. */
  replyAfter: number;
}

/** How each level plays. These are the numbers to change when a level is too strong or too weak. */
export const PROFILES: Record<Level, Profile> = {
  easy: { depth: 7, style: { candidates: 14, spread: 18, slip: 0.22 }, replyAfter: 500 },
  medium: { depth: 7, style: { candidates: 14, spread: 9, slip: 0.1 }, replyAfter: 500 },
  hard: { depth: 5, style: { elo: 1400 }, replyAfter: 500 },
};

/** The longest a bot may think about a move, in milliseconds. Nearly all moves take less than a tenth of this. */
export const THINKING_LIMIT = 1500;

/**
 * With this few pieces left (kings included), and pieces worth this many pawns more than yours, a bot stops holding
 * back, except when it slips. Otherwise it finds all its moves equally good, and wanders about with a queen until the
 * game is a draw.
 */
export const FINISHING = { pieces: 5, ahead: 5, depth: 18, atMost: 300 };
