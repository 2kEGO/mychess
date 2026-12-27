import { describe, expect, test, vi } from 'vitest';
import { GameSession, type GameState, type Opponent } from '../../src/core/gameSession.ts';
import type { MoveChoice, Square } from '../../src/core/types.ts';
import { choices, GAMES } from './games.ts';

const asWhite = { you: 'w', level: 'medium' } as const;
const asBlack = { you: 'b', level: 'easy' } as const;

/** A bot that answers only when the test says so. */
class TestBot implements Opponent {
  asked: { game: GameState; signal: AbortSignal }[] = [];
  #answers: PromiseWithResolvers<MoveChoice>[] = [];

  chooseMove(game: GameState, signal: AbortSignal): Promise<MoveChoice> {
    const answer = Promise.withResolvers<MoveChoice>();
    this.asked.push({ game, signal });
    this.#answers.push(answer);
    return answer.promise;
  }

  /** Answers a question of the session, normally the last one. The move is written like "e7e5". */
  async plays(move: string, question = this.#answers.length - 1): Promise<void> {
    this.#answers[question]?.resolve({ from: move.slice(0, 2) as Square, to: move.slice(2, 4) as Square });
    await settled();
  }

  async breaks(): Promise<void> {
    this.#answers.at(-1)?.reject(new Error('engine gone'));
    await settled();
  }
}

const settled = () => new Promise((resolve) => setTimeout(resolve));
const written = (session: GameSession) =>
  session
    .getState()
    ?.moves.map((move) => move.san)
    .join(' ');

function setUp() {
  const bot = new TestBot();
  return { bot, session: new GameSession(bot) };
}

describe('new game', () => {
  test('there is no game, and nothing to play, until one is started', () => {
    const { session, bot } = setUp();
    session.play({ from: 'e2', to: 'e4' });
    expect(session.getState()).toBeNull();
    expect(bot.asked).toEqual([]);
  });

  test('starts with the chosen colour and level, and no moves', () => {
    const { session } = setUp();
    session.start({ you: 'b', level: 'hard' });
    expect(session.getState()).toMatchObject({ you: 'b', level: 'hard', moves: [], turn: 'w', ending: null });
  });

  test('replaces the game that was running', () => {
    const { session } = setUp();
    session.start(asWhite);
    session.play({ from: 'e2', to: 'e4' });
    const before = session.getState();
    session.start(asBlack);
    expect(session.getState()).toMatchObject({ ...asBlack, moves: [], turn: 'w' });
    expect(session.getState()?.id).not.toBe(before?.id);
  });
});

describe('taking turns', () => {
  test('with White you move first, then the bot answers, then it is your turn again', async () => {
    const { session, bot } = setUp();
    session.start(asWhite);
    expect(session.getState()?.status).toBe('you');
    expect(bot.asked).toHaveLength(0);
    session.play({ from: 'e2', to: 'e4' });
    expect(session.getState()?.status).toBe('bot');
    expect(bot.asked.at(-1)?.game).toMatchObject({ level: 'medium', turn: 'b' });
    await bot.plays('e7e5');
    expect(session.getState()?.status).toBe('you');
    expect(written(session)).toBe('e4 e5');
  });

  test('with Black the bot moves first', async () => {
    const { session, bot } = setUp();
    session.start(asBlack);
    expect(session.getState()?.status).toBe('bot');
    await bot.plays('d2d4');
    expect(session.getState()?.status).toBe('you');
    expect(written(session)).toBe('d4');
  });

  test('you cannot move for the bot while it is thinking', async () => {
    const { session, bot } = setUp();
    session.start(asWhite);
    session.play({ from: 'e2', to: 'e4' });
    session.play({ from: 'c7', to: 'c5' });
    expect(written(session)).toBe('e4');
    await bot.plays('e7e5');
    expect(written(session)).toBe('e4 e5');
  });

  test('an illegal move of yours changes nothing, and the bot is not asked', () => {
    const { session, bot } = setUp();
    session.start(asWhite);
    session.play({ from: 'e2', to: 'e5' });
    expect(session.getState()).toMatchObject({ status: 'you', moves: [] });
    expect(bot.asked).toHaveLength(0);
  });

  test('nobody is asked for a move after the game has ended', async () => {
    const { session, bot } = setUp();
    session.start(asWhite);
    const game = choices(GAMES.whiteMates);
    for (const [index, move] of game.entries()) {
      if (index % 2 === 0) session.play(move);
      else await bot.plays(move.from + move.to);
    }
    expect(session.getState()).toMatchObject({ status: 'ended', ending: { winner: 'w', reason: 'checkmate' } });
    expect(bot.asked).toHaveLength(Math.floor(game.length / 2));
  });
});

describe('answers that come too late', () => {
  test('an answer for the previous game is thrown away', async () => {
    const { session, bot } = setUp();
    session.start(asBlack);
    session.start(asBlack);
    expect(bot.asked[0]?.signal.aborted).toBe(true);
    expect(bot.asked[1]?.signal.aborted).toBe(false);
    await bot.plays('a2a3', 0);
    expect(session.getState()).toMatchObject({ status: 'bot', moves: [] });
    await bot.plays('e2e4', 1);
    expect(written(session)).toBe('e4');
  });
});

describe('when the bot cannot answer', () => {
  test('the game waits, and the bot can be asked again', async () => {
    const { session, bot } = setUp();
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    session.start(asWhite);
    session.play({ from: 'e2', to: 'e4' });
    await bot.breaks();
    expect(session.getState()).toMatchObject({ status: 'stuck', turn: 'b' });
    expect(log).toHaveBeenCalledOnce();
    session.retry();
    expect(session.getState()?.status).toBe('bot');
    await bot.plays('e7e5');
    expect(written(session)).toBe('e4 e5');
    log.mockRestore();
  });

  test('an illegal answer counts as no answer', async () => {
    const { session, bot } = setUp();
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    session.start(asWhite);
    session.play({ from: 'e2', to: 'e4' });
    await bot.plays('e7e2');
    expect(session.getState()).toMatchObject({ status: 'stuck', turn: 'b' });
    expect(written(session)).toBe('e4');
    log.mockRestore();
  });

  test('asking again does nothing while everything works', () => {
    const { session, bot } = setUp();
    session.retry();
    session.start(asWhite);
    session.retry();
    expect(session.getState()?.status).toBe('you');
    expect(bot.asked).toHaveLength(0);
  });
});

describe('the screen', () => {
  test('is told when the game changed, and only then', async () => {
    const { session, bot } = setUp();
    const screen = vi.fn();
    const stop = session.subscribe(screen);
    session.start(asWhite);
    expect(screen).toHaveBeenCalledTimes(1);
    session.play({ from: 'e2', to: 'e5' });
    expect(screen).toHaveBeenCalledTimes(1);
    session.play({ from: 'e2', to: 'e4' });
    expect(screen).toHaveBeenCalledTimes(2);
    await bot.plays('e7e5');
    expect(screen).toHaveBeenCalledTimes(3);
    stop();
    session.play({ from: 'g1', to: 'f3' });
    expect(screen).toHaveBeenCalledTimes(3);
  });

  test('gets the same state until something changes, so it is not redrawn for nothing', () => {
    const { session } = setUp();
    session.start(asWhite);
    const before = session.getState();
    session.play({ from: 'e2', to: 'e5' });
    expect(session.getState()).toBe(before);
    session.play({ from: 'e2', to: 'e4' });
    expect(session.getState()).not.toBe(before);
    expect(before?.moves).toEqual([]);
  });
});
