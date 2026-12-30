import type { BotProfile, Level } from '../../core/types.ts';

/** How each level plays. These are the numbers to change when a level is too strong or too weak. */
export const PROFILES: Record<Level, BotProfile> = {
  easy: { depth: 3, candidates: 14, spread: 5, slip: 0.03, openings: false, replyAfter: 500 },
  medium: { depth: 5, candidates: 14, spread: 3, slip: 0, openings: true, replyAfter: 500 },
  hard: { depth: 8, candidates: 5, spread: 1, slip: 0, openings: true, replyAfter: 500 },
};

/**
 * A bot that knows openings chooses twice as strictly during this many moves of each side. Early moves all score about
 * the same, so without this it would play strange ones as soon as you leave its openings.
 */
export const FIRST_MOVES = { moves: 8, stricter: 2 };

/** The longest a bot may think about a move, in milliseconds. Nearly all moves take less than a tenth of this. */
export const THINKING_LIMIT = 1500;

/**
 * With this few pieces left (kings included), and pieces worth this many pawns more than yours, a bot stops holding
 * back, except when it slips. Otherwise it finds all its moves equally good, and wanders about with a queen until the
 * game is a draw.
 */
export const FINISHING = { pieces: 5, ahead: 5, depth: 18, atMost: 300 };
