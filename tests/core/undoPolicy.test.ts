import { expect, test } from 'vitest';
import type { Level } from '../../src/core/types.ts';
import { canUndo, UNDO_LIMIT } from '../../src/core/undoPolicy.ts';
import { setUp } from './testBot.ts';

const LEVELS: Level[] = ['easy', 'medium', 'hard'];

/** A game in which you have taken back this many moves, and can take back one more. */
async function gameWith(undos: number, level: Level) {
  const { session, go } = setUp();
  session.start({ you: 'w', level });
  for (let i = 0; i < undos; i++) {
    await go('e4 e5');
    session.undo();
  }
  await go('e4 e5');
  const game = session.getState();
  if (!game) throw new Error('there is no game');
  return game;
}

test.each(LEVELS)('at the %s level you can take back as many moves as you like', async (level) => {
  expect(canUndo(await gameWith(25, level))).toBe(true);
});

test('a level can get a limit later', async () => {
  const limits = { ...UNDO_LIMIT, medium: 3, hard: 0 };
  expect(canUndo(await gameWith(2, 'medium'), limits)).toBe(true);
  expect(canUndo(await gameWith(3, 'medium'), limits)).toBe(false);
  expect(canUndo(await gameWith(0, 'hard'), limits)).toBe(false);
  expect(canUndo(await gameWith(3, 'easy'), limits)).toBe(true);
});
