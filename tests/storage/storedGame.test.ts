import { expect, test } from 'vitest';
import type { TakenBack, TimedMove } from '../../src/core/types.ts';
import { fromVersion1, isFinished } from '../../src/storage/storedGame.ts';
import { GAMES } from '../core/games.ts';
import { finishedGame } from '../core/records.ts';

/** A game as milestones 6 to 9 stored it. */
function oldGame(game: string, hasEnded: boolean) {
  const { profile, endedAt, ending, ...rest } = finishedGame(game, { level: 'medium' });
  const takenBack: TakenBack[] = [{ fen: 'somewhere', moves: [], ending: null }];
  return { ...rest, takenBack, ending: hasEnded ? ending : null, version: 1 as const };
}

test('a game from before there was a history keeps everything, and gets how the bot played then', () => {
  const old = oldGame('e4 e5 Nf3', false);
  const { version, profile, endedAt, ...rest } = fromVersion1(old);
  const { version: _, ...before } = old;
  expect(rest).toEqual(before);
  expect(version).toBe(2);
  expect(profile).toEqual({ depth: 5, candidates: 14, spread: 3, slip: 0, openings: true, replyAfter: 500 });
  expect(endedAt).toBeNull();
});

test('one that had ended did so with its last move, as far as anyone knows', () => {
  const old = oldGame(GAMES.blackMates, true);
  const game = fromVersion1(old);
  expect(game.endedAt).toBe((old.moves.at(-1) as TimedMove).at);
  expect(isFinished(game)).toBe(true);
  expect(isFinished(fromVersion1(oldGame('e4', false)))).toBe(false);
});
