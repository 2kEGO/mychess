import { Chess } from 'chess.js';
import { describe, expect, test, vi } from 'vitest';
import { type GameSession, type GameState, recordOf } from '../../src/core/gameSession.ts';
import type { TimedMove } from '../../src/core/types.ts';
import { GAMES } from './games.ts';
import { setUp, written } from './testBot.ts';

const asWhite = { you: 'w', level: 'medium' } as const;
const asBlack = { you: 'b', level: 'easy' } as const;

/** The position after a written game, worked out without the app. */
function fenAfter(game: string): string {
  const chess = new Chess();
  for (const san of game.split(' ')) chess.move(san);
  return chess.fen();
}

describe('taking back a move', () => {
  test('takes back your move together with the answer of the bot', async () => {
    const { session, go } = setUp();
    session.start(asWhite);
    await go('e4 e5 Nf3 Nc6');
    session.undo();
    expect(written(session)).toBe('e4 e5');
    expect(session.getState()).toMatchObject({ status: 'you', turn: 'w', fen: fenAfter('e4 e5') });
    session.undo();
    expect(session.getState()).toMatchObject({ status: 'you', turn: 'w', moves: [] });
  });

  test('while the bot is thinking, takes back only your move and throws its answer away', async () => {
    const { session, bot, go } = setUp();
    session.start(asWhite);
    await go('e4 e5 Nf3');
    session.undo();
    expect(session.getState()).toMatchObject({ status: 'you', fen: fenAfter('e4 e5') });
    expect(bot.asked.at(-1)?.signal.aborted).toBe(true);
    await bot.plays('b8c6');
    expect(written(session)).toBe('e4 e5');
  });

  test('works the same when the bot could not answer', async () => {
    const { session, bot, go } = setUp();
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    session.start(asWhite);
    await go('e4 e5 Nf3');
    await bot.breaks();
    expect(session.getState()?.status).toBe('stuck');
    session.undo();
    expect(session.getState()).toMatchObject({ status: 'you', fen: fenAfter('e4 e5') });
    log.mockRestore();
  });

  test('with Black, the first move of the bot stays', async () => {
    const { session, go } = setUp();
    session.start(asBlack);
    await go('d4 d5 c4');
    session.undo();
    expect(session.getState()).toMatchObject({ status: 'you', turn: 'b', fen: fenAfter('d4') });
  });

  test('does nothing until you have made a move', async () => {
    const { session, bot, go } = setUp();
    session.undo();
    expect(session.getState()).toBeNull();
    session.start(asWhite);
    session.undo();
    expect(session.getState()).toMatchObject({ status: 'you', moves: [] });
    session.start(asBlack);
    session.undo();
    expect(session.getState()?.status).toBe('bot');
    expect(bot.asked.at(-1)?.signal.aborted).toBe(false);
    await go('d4');
    session.undo();
    expect(written(session)).toBe('d4');
  });

  test('the game goes on with another move, and the bot answers that one', async () => {
    const { session, bot, go } = setUp();
    session.start(asWhite);
    await go('e4 e5 Nf3 Nc6');
    session.undo();
    await go('Bc4');
    expect(bot.asked.at(-1)?.game).toMatchObject({ status: 'bot', fen: fenAfter('e4 e5 Bc4') });
    await go('Nf6');
    expect(written(session)).toBe('e4 e5 Bc4 Nf6');
  });

  test.each([
    ['you gave checkmate', asWhite, GAMES.whiteMates, 'e4 e5 Bc4 Nc6 Qh5 Nf6'],
    ['the bot gave checkmate', asWhite, GAMES.blackMates, 'f3 e5'],
    ['it was a draw', asWhite, GAMES.threefold, 'Nf3 Nf6 Ng1 Ng8 Nf3 Nf6'],
  ])('opens the game again after %s', async (_, setup, game, left) => {
    const { session, go } = setUp();
    session.start(setup);
    const { id } = session.getState() ?? {};
    await go(game);
    expect(session.getState()?.status).toBe('ended');
    session.undo();
    expect(session.getState()).toMatchObject({ id, status: 'you', ending: null, fen: fenAfter(left) });
    expect(session.getState()?.legalMoves.length).toBeGreaterThan(0);
  });

  test('a position that was taken back does not count towards a draw by repetition', async () => {
    const { session, go } = setUp();
    session.start(asWhite);
    await go('Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1');
    session.undo();
    await go('Ng1');
    // Counted wrongly, this would be the third time and the end of the game.
    expect(session.getState()).toMatchObject({ status: 'bot', ending: null });
    await go('Ng8');
    expect(session.getState()?.ending?.reason).toBe('threefold');
  });
});

describe('moves that were taken back', () => {
  test('are kept, with the position they were played in', async () => {
    const { session, go } = setUp();
    session.start(asWhite);
    expect(session.getState()?.takenBack).toEqual([]);
    await go('e4 e5 Nf3 Nc6');
    session.undo();
    await go('Bc4');
    session.undo();
    expect(session.getState()?.takenBack).toMatchObject([
      { fen: fenAfter('e4 e5'), moves: [{ san: 'Nf3' }, { san: 'Nc6' }], ending: null },
      { fen: fenAfter('e4 e5'), moves: [{ san: 'Bc4' }], ending: null },
    ]);
  });

  test('also say how the game had ended', async () => {
    const { session, go } = setUp();
    session.start(asWhite);
    await go(GAMES.blackMates);
    session.undo();
    expect(session.getState()?.takenBack).toMatchObject([
      { moves: [{ san: 'g4' }, { san: 'Qh4#' }], ending: { winner: 'b', reason: 'checkmate' } },
    ]);
  });

  test('belong to their own game', async () => {
    const { session, go } = setUp();
    session.start(asWhite);
    await go('e4');
    session.undo();
    session.start(asWhite);
    expect(session.getState()?.takenBack).toEqual([]);
  });
});

describe('resigning', () => {
  test.each([
    ['on your turn', 'e4 e5'],
    ['while the bot is thinking', 'e4 e5 Nf3'],
  ])('ends the game as a loss, %s', async (_, game) => {
    const { session, go } = setUp();
    session.start(asWhite);
    await go(game);
    session.resign();
    const ending = { winner: 'b', reason: 'resignation' };
    expect(session.getState()).toMatchObject({ status: 'ended', ending, legalMoves: [] });
    expect(written(session)).toBe(game);
  });

  test('is a win for the bot with White as well', async () => {
    const { session, go } = setUp();
    session.start(asBlack);
    await go('d4 d5');
    session.resign();
    expect(session.getState()?.ending).toEqual({ winner: 'w', reason: 'resignation' });
  });

  test('is final: no move can be made or taken back, and the bot is not needed any more', async () => {
    const { session, bot, go } = setUp();
    session.start(asWhite);
    await go('e4 e5 Nf3');
    session.resign();
    const resigned = session.getState();
    expect(bot.asked.at(-1)?.signal.aborted).toBe(true);
    await bot.plays('b8c6');
    session.play({ from: 'd2', to: 'd4' });
    session.undo();
    session.retry();
    expect(session.getState()).toBe(resigned);
  });

  test('changes nothing when there is no game, or when it has ended already', async () => {
    const { session, go } = setUp();
    session.resign();
    expect(session.getState()).toBeNull();
    session.start(asWhite);
    await go(GAMES.whiteMates);
    session.resign();
    expect(session.getState()?.ending).toEqual({ winner: 'w', reason: 'checkmate' });
  });
});

describe('restarting', () => {
  test('begins a new game with the same colour and level', async () => {
    const { session, bot, go } = setUp();
    session.restart();
    expect(session.getState()).toBeNull();
    session.start({ you: 'b', level: 'hard' });
    await go('d4 d5');
    const { id } = session.getState() ?? {};
    session.restart();
    expect(session.getState()).toMatchObject({ you: 'b', level: 'hard', status: 'bot', moves: [], takenBack: [] });
    expect(session.getState()?.id).not.toBe(id);
    expect(bot.asked.at(-2)?.signal.aborted).toBe(true);
    await go('e4');
    expect(written(session)).toBe('e4');
  });
});

describe('going on with a stored game', () => {
  /** Stores the game like the browser does, and opens it in a session that knows nothing about it. */
  function reopened(before: GameSession) {
    const state = before.getState();
    if (!state) throw new Error('there is no game');
    const after = setUp();
    after.session.resume(structuredClone(recordOf(state)));
    return { ...after, before: state };
  }

  test('on your turn, everything is as it was', async () => {
    const { session, go } = setUp();
    session.start({ you: 'w', level: 'hard' });
    await go('e4 e5 Nf3 Nc6');
    session.undo();
    await go('Bc4 Nf6');
    const { session: after, before, bot } = reopened(session);
    expect(after.getState()).toEqual(before);
    expect(bot.asked).toEqual([]);
  });

  test('when the bot was thinking, it is asked again', async () => {
    const { session, go } = setUp();
    session.start(asBlack);
    await go('d4 d5');
    const { session: after, bot, go: goOn } = reopened(session);
    expect(bot.asked.at(-1)?.game).toMatchObject({ level: 'easy', status: 'bot', fen: fenAfter('d4 d5') });
    await goOn('c4 e6');
    expect(written(after)).toBe('d4 d5 c4 e6');
  });

  test('positions from before still count towards a draw by repetition', async () => {
    const { session, go } = setUp();
    session.start(asWhite);
    await go('Nf3 Nf6 Ng1 Ng8 Nf3 Nf6');
    const { session: after, go: goOn } = reopened(session);
    await goOn('Ng1 Ng8');
    expect(after.getState()?.ending?.reason).toBe('threefold');
  });

  test('a game that has ended can still be opened again with undo', async () => {
    const { session, go } = setUp();
    session.start(asWhite);
    await go(GAMES.blackMates);
    const { session: after, before } = reopened(session);
    expect(after.getState()).toEqual(before);
    after.undo();
    expect(after.getState()).toMatchObject({ status: 'you', ending: null, fen: fenAfter('f3 e5') });
  });

  test('a game that you resigned stays lost', async () => {
    const { session, go } = setUp();
    session.start(asWhite);
    await go('e4 e5');
    session.resign();
    const { session: after, before } = reopened(session);
    expect(after.getState()).toEqual(before);
    after.undo();
    expect(after.getState()?.status).toBe('ended');
  });

  test('a damaged one is refused, and leaves nothing behind', () => {
    const { session } = setUp();
    session.start(asWhite);
    session.play({ from: 'e2', to: 'e4' });
    const record = recordOf(session.getState() as GameState);
    const [move] = record.moves;
    const { session: after } = setUp();
    expect(() => after.resume({ ...record, moves: [{ ...move, to: 'e5' } as TimedMove] })).toThrow();
    expect(after.getState()).toBeNull();
  });
});

test('a stored game says when it started and when every move was played', async () => {
  vi.useFakeTimers({ now: 1000, toFake: ['Date'] });
  const { session, go } = setUp();
  session.start(asWhite);
  vi.setSystemTime(4000);
  await go('e4');
  vi.setSystemTime(5500);
  await go('e5');
  const game = session.getState() as GameState;
  vi.useRealTimers();
  expect(recordOf(game)).toEqual({
    ...asWhite,
    id: game.id,
    profile: { depth: 2, candidates: 5, spread: 2, slip: 0, openings: false, replyAfter: 0 },
    startedAt: 1000,
    endedAt: null,
    moves: [
      { from: 'e2', to: 'e4', san: 'e4', fen: fenAfter('e4'), at: 4000 },
      { from: 'e7', to: 'e5', san: 'e5', fen: fenAfter('e4 e5'), at: 5500 },
    ],
    takenBack: [],
    ending: null,
  });
});

test('a stored game says when it ended, but not while it is open again', async () => {
  vi.useFakeTimers({ now: 1000, toFake: ['Date'] });
  const { session, go } = setUp();
  const endedAt = () => session.getState()?.endedAt;
  session.start(asWhite);
  await go('f3 e5');
  expect(endedAt()).toBeNull();
  vi.setSystemTime(4000);
  await go('g4 Qh4#');
  expect(endedAt()).toBe(4000);

  vi.setSystemTime(9000);
  const { session: later } = setUp();
  later.resume(recordOf(session.getState() as GameState));
  expect(later.getState()?.endedAt).toBe(4000);

  session.undo();
  expect(endedAt()).toBeNull();
  session.resign();
  expect(endedAt()).toBe(9000);
  vi.useRealTimers();
});

test('a game keeps the settings that the bot had when it began, also when the levels change later', async () => {
  const { session, bot, go } = setUp();
  session.start({ you: 'w', level: 'hard' });
  await go('e4 e5');
  expect(bot.asked.at(-1)?.game.profile.depth).toBe(3);

  const { session: later, bot: newBot, go: goOn } = setUp();
  newBot.depth = { easy: 7, medium: 8, hard: 9 };
  later.resume(recordOf(session.getState() as GameState));
  await goOn('Nf3');
  expect(newBot.asked.at(-1)?.game.profile.depth).toBe(3);
  later.restart();
  expect(later.getState()?.profile.depth).toBe(9);
});

test('once it is stopped, a late answer of the bot changes nothing', async () => {
  const { session, bot, go } = setUp();
  session.start(asWhite);
  await go('e4');
  const screen = vi.fn();
  session.subscribe(screen);
  session.stop();
  expect(bot.asked.at(-1)?.signal.aborted).toBe(true);
  await bot.plays('e7e5');
  expect(written(session)).toBe('e4');
  expect(screen).not.toHaveBeenCalled();
});
