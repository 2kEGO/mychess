import { describe, expect, test, vi } from 'vitest';
import { recordOf } from '../../src/core/gameSession.ts';
import type { GameRecord, Score } from '../../src/core/types.ts';
import { setUp } from './testBot.ts';

const asWhite = { you: 'w', level: 'medium' } as const;
const BETTER: Score = { cp: 150 };
const MATE: Score = { mate: -3 };

/** The evaluation of every move of the game, in order. */
const kept = (game: Pick<GameRecord, 'moves'> | null | undefined) => game?.moves.map(({ evaluation }) => evaluation);

describe('what Stockfish thinks of a position', () => {
  test('is kept with the move that led to it', async () => {
    const { session, go } = setUp();
    const screen = vi.fn();
    session.start(asWhite);
    await go('e4 e5');
    session.subscribe(screen);
    session.keepEvaluation(BETTER);
    expect(kept(session.getState())).toEqual([undefined, BETTER]);
    expect(session.getState()).toMatchObject({ status: 'you', moves: [{ san: 'e4' }, { san: 'e5' }] });
    expect(screen).toHaveBeenCalledOnce();
  });

  test('is not lost when it comes while the bot is thinking', async () => {
    const { session, go } = setUp();
    session.start(asWhite);
    await go('e4');
    session.keepEvaluation(BETTER);
    expect(session.getState()?.status).toBe('bot');
    await go('e5');
    session.keepEvaluation(MATE);
    await go('Nf3');
    expect(kept(session.getState())).toEqual([BETTER, MATE, undefined]);
  });

  test('is not lost when the bot could not answer', async () => {
    const { session, bot, go } = setUp();
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    session.start(asWhite);
    await go('e4');
    session.keepEvaluation(BETTER);
    await bot.breaks();
    expect(session.getState()?.status).toBe('stuck');
    expect(kept(session.getState())).toEqual([BETTER]);
    log.mockRestore();
  });

  test('goes along when the move is taken back, and is stored with the game', async () => {
    const { session, go } = setUp();
    session.start(asWhite);
    await go('e4 e5');
    session.keepEvaluation(BETTER);
    await go('Nf3');
    session.keepEvaluation(MATE);
    session.undo();
    const game = session.getState();
    expect(kept(game)).toEqual([undefined, BETTER]);
    expect(kept(game?.takenBack[0])).toEqual([MATE]);

    const { session: later } = setUp();
    later.resume(structuredClone(recordOf(game as GameRecord)));
    expect(later.getState()).toEqual(game);
  });

  test('has no place before the first move', () => {
    const { session } = setUp();
    session.keepEvaluation(BETTER);
    expect(session.getState()).toBeNull();
    session.start(asWhite);
    const before = session.getState();
    session.keepEvaluation(BETTER);
    expect(session.getState()).toBe(before);
  });
});
