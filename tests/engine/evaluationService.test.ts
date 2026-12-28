import { afterEach, describe, expect, test, vi } from 'vitest';
import { START_EVALUATION } from '../../src/core/evaluation.ts';
import { recordOf } from '../../src/core/gameSession.ts';
import type { GameRecord, Score } from '../../src/core/types.ts';
import { EvaluationService, LOOKS } from '../../src/engine/evaluation/evaluationService.ts';
import { PROFILES } from '../../src/engine/opponent/profiles.ts';
import { type StartEngine, StockfishClient } from '../../src/engine/stockfishClient.ts';
import { setUp } from '../core/testBot.ts';
import { startInNode } from './nodeEngine.ts';

const asWhite = { you: 'w', level: 'medium' } as const;
const asBlack = { you: 'b', level: 'easy' } as const;

const settled = () => new Promise((resolve) => setTimeout(resolve));

/** An engine that answers only when the test says so. */
class TestEngine {
  /** Every question so far: the moves that lead to the position, and how long the engine may think about it. */
  asked: { moves: string; atMost: number }[] = [];
  #moves = '';
  #thinking = false;
  #say: (line: string) => void = () => {};
  #break: (problem: Error) => void = () => {};

  start: StartEngine = (onLine, onProblem) => {
    this.#say = (line) => queueMicrotask(() => onLine(line));
    this.#break = onProblem;
    return { send: (command) => this.#hear(command), quit() {} };
  };

  #hear(command: string): void {
    if (command === 'uci') this.#say('uciok');
    if (command === 'isready') this.#say('readyok');
    if (command.startsWith('position')) this.#moves = command.split('moves ')[1] ?? '';
    if (command === 'stop' && this.#thinking) this.#answer();
    if (command.startsWith('go')) {
      this.#thinking = true;
      this.asked.push({ moves: this.#moves, atMost: Number(command.split('movetime ')[1]) });
    }
  }

  #answer(): void {
    this.#thinking = false;
    this.#say('bestmove e2e4');
  }

  /** Ends the search with this score, written like "cp 35" or "mate -2". Engines see it from the side to move. */
  async finds(score: string): Promise<void> {
    if (!this.#thinking) throw new Error('the engine is not thinking');
    this.#say(`info depth 14 multipv 1 score ${score} nodes 1 pv e2e4`);
    this.#answer();
    await settled();
  }

  async breaks(): Promise<void> {
    this.#thinking = false;
    this.#break(new Error('crashed'));
    await settled();
  }

  isThinking = () => this.#thinking;
}

/** A session with a test bot, and an evaluation service with a test engine that follows it. */
function follow(stored?: GameRecord) {
  const { session, bot, go } = setUp();
  if (stored) session.resume(structuredClone(stored));
  const engine = new TestEngine();
  const evaluation = new EvaluationService(session, new StockfishClient(engine.start));
  return {
    session,
    bot,
    engine,
    evaluation,
    /** Goes on with a written game. The engine only gets as far as the last position. */
    async go(game: string): Promise<void> {
      await go(game);
      await settled();
    },
    /** The evaluations that are stored with the moves. */
    kept: () => session.getState()?.moves.map((move) => move.evaluation),
  };
}

describe('the evaluation of a game', () => {
  test('before the first move, is known without a search', async () => {
    const { session, engine, evaluation } = follow();
    expect(evaluation.getState()).toEqual(START_EVALUATION);
    session.start(asWhite);
    await settled();
    expect(evaluation.getState()).toEqual(START_EVALUATION);
    expect(engine.asked).toEqual([]);
  });

  test('comes in two looks: the first one is shown at once, the second one is kept with the move', async () => {
    const { session, engine, evaluation, go, kept } = follow();
    session.start(asWhite);
    await go('e4 e5');
    // Until there is a new one, the last evaluation stays.
    expect(evaluation.getState()).toEqual(START_EVALUATION);
    await engine.finds('cp 40');
    expect(evaluation.getState()).toEqual({ cp: 40 });
    expect(kept()).toEqual([undefined, undefined]);
    await engine.finds('cp 25');
    expect(evaluation.getState()).toEqual({ cp: 25 });
    expect(kept()).toEqual([undefined, { cp: 25 }]);
  });

  test('is done after that: the engine rests until the next move', async () => {
    const { session, engine, go } = follow();
    session.start(asWhite);
    await go('e4 e5');
    await engine.finds('cp 40');
    await engine.finds('cp 25');
    expect(engine.isThinking()).toBe(false);
    expect(engine.asked).toHaveLength(2);
    await go('Nf3');
    expect(engine.asked).toHaveLength(3);
    expect(engine.asked.at(-1)?.moves).toBe('e2e4 e7e5 g1f3');
  });

  test('takes longer on your turn than while the bot is thinking', async () => {
    const { session, engine, go } = follow();
    session.start(asBlack);
    await go('e4');
    await engine.finds('cp 40');
    await engine.finds('cp 40');
    await go('e5');
    await engine.finds('cp 40');
    await engine.finds('cp 40');
    expect(engine.asked.map(({ atMost }) => atMost)).toEqual([...LOOKS.you, ...LOOKS.bot]);
  });

  test('is finished before the bot answers', () => {
    const time = LOOKS.bot.reduce((sum, look) => sum + look, 0);
    for (const { replyAfter } of Object.values(PROFILES)) expect(time).toBeLessThanOrEqual(replyAfter - 100);
  });

  test.each<[string, string, string, Score]>([
    ['White is better, White to move', 'e4 e5', 'cp 150', { cp: 150 }],
    ['White is better, Black to move', 'e4', 'cp -150', { cp: 150 }],
    ['Black is better, White to move', 'e4 e5', 'cp -80', { cp: -80 }],
    ['Black is better, Black to move', 'e4', 'cp 80', { cp: -80 }],
    ['equal, Black to move', 'e4', 'cp 0', { cp: 0 }],
    ['White can force checkmate, White to move', 'e4 e5', 'mate 3', { mate: 3 }],
    ['White can force checkmate, Black to move', 'e4', 'mate -2', { mate: 2 }],
    ['Black can force checkmate, White to move', 'e4 e5', 'mate -3', { mate: -3 }],
    ['Black can force checkmate, Black to move', 'e4', 'mate 1', { mate: -1 }],
  ])('is seen from White, whoever plays which side: %s', async (_, game, score, expected) => {
    for (const setup of [asWhite, asBlack]) {
      const { session, engine, evaluation, go } = follow();
      session.start(setup);
      await go(game);
      await engine.finds(score);
      expect(evaluation.getState()).toEqual(expected);
    }
  });

  test('tells the screen when it changes', async () => {
    const { session, engine, evaluation, go } = follow();
    const screen = vi.fn();
    session.start(asWhite);
    await go('e4');
    evaluation.subscribe(screen);
    await engine.finds('cp 40');
    expect(screen).toHaveBeenCalledOnce();
  });
});

describe('when the game goes on before the engine is done', () => {
  test('the search for the old position ends, and only the new one counts', async () => {
    const { session, engine, evaluation, go, kept } = follow();
    session.start(asWhite);
    await go('e4');
    await engine.finds('cp -40');
    expect(engine.asked.at(-1)?.moves).toBe('e2e4');
    await go('e5');
    expect(engine.asked.at(-1)?.moves).toBe('e2e4 e7e5');
    expect(evaluation.getState()).toEqual({ cp: 40 });
    await engine.finds('cp 10');
    await engine.finds('cp 12');
    expect(evaluation.getState()).toEqual({ cp: 12 });
    expect(kept()).toEqual([undefined, { cp: 12 }]);
  });

  test.each([
    ['resigns', 'e4 e5 Nf3', (session: ReturnType<typeof follow>['session']) => session.resign()],
    ['starts a new game', 'e4 e5 Nf3', (session: ReturnType<typeof follow>['session']) => session.start(asWhite)],
  ])('the engine stops when the player %s', async (_, game, act) => {
    const { session, engine, go } = follow();
    session.start(asWhite);
    await go(game);
    expect(engine.isThinking()).toBe(true);
    act(session);
    await settled();
    expect(engine.isThinking()).toBe(false);
  });

  test('a position with checkmate on the board is not searched', async () => {
    const { session, engine, go } = follow();
    session.start(asWhite);
    await go('f3 e5 g4');
    expect(engine.asked.at(-1)?.moves).toBe('f2f3 e7e5 g2g4');
    await go('Qh4#');
    expect(engine.isThinking()).toBe(false);
    expect(engine.asked.at(-1)?.moves).toBe('f2f3 e7e5 g2g4');
  });
});

describe('after taking back a move', () => {
  test('the evaluation from before is back at once, without a search', async () => {
    const { session, engine, evaluation, go } = follow();
    session.start(asWhite);
    await go('e4 e5');
    await engine.finds('cp 30');
    await engine.finds('cp 31');
    await go('Nf3 Nc6');
    await engine.finds('cp 900');
    const { length } = engine.asked;
    session.undo();
    expect(evaluation.getState()).toEqual({ cp: 31 });
    await settled();
    expect(engine.isThinking()).toBe(false);
    expect(engine.asked).toHaveLength(length);
    session.undo();
    expect(evaluation.getState()).toEqual(START_EVALUATION);
  });

  test('a position that was left too early is searched again', async () => {
    const { session, engine, go } = follow();
    session.start(asWhite);
    await go('e4 e5');
    await engine.finds('cp 30');
    await go('Nf3 Nc6');
    session.undo();
    await settled();
    expect(engine.isThinking()).toBe(true);
    expect(engine.asked.at(-1)).toEqual({ moves: 'e2e4 e7e5', atMost: LOOKS.you[0] });
  });
});

describe('when the app opens with a stored game', () => {
  async function storedGame(isDone: boolean): Promise<GameRecord> {
    const { session, engine, go } = follow();
    session.start(asWhite);
    await go('e4 e5');
    await engine.finds('cp 30');
    if (isDone) await engine.finds('cp 31');
    return recordOf(session.getState() as GameRecord);
  }

  test('its evaluation is there at once, without a search', async () => {
    const { engine, evaluation } = follow(await storedGame(true));
    expect(evaluation.getState()).toEqual({ cp: 31 });
    await settled();
    expect(engine.asked).toEqual([]);
  });

  test('an evaluation that is missing is made up for', async () => {
    const { engine, evaluation } = follow(await storedGame(false));
    await settled();
    await engine.finds('cp 30');
    expect(evaluation.getState()).toEqual({ cp: 30 });
  });
});

describe('when the engine does not work', () => {
  afterEach(() => vi.restoreAllMocks());

  test('there is no evaluation instead of an old one, and the next move tries again', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { session, engine, evaluation, go, kept } = follow();
    session.start(asWhite);
    await go('e4');
    await engine.breaks();
    expect(evaluation.getState()).toBeNull();
    expect(log).toHaveBeenCalledOnce();
    await go('e5');
    expect(evaluation.getState()).toBeNull();
    await engine.finds('cp 30');
    await engine.finds('cp 31');
    expect(evaluation.getState()).toEqual({ cp: 31 });
    expect(kept()).toEqual([undefined, { cp: 31 }]);
  });

  test('asking the bot again also asks for the evaluation again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { session, bot, engine, evaluation, go } = follow();
    session.start(asWhite);
    await go('e4');
    await bot.breaks();
    await engine.breaks();
    const { length } = engine.asked;
    session.retry();
    await settled();
    expect(engine.asked).toHaveLength(length + 1);
    await engine.finds('cp -20');
    expect(evaluation.getState()).toEqual({ cp: 20 });
  });
});

test('once it is stopped, the engine rests and nothing changes any more', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const { session, engine, evaluation, go } = follow();
  session.start(asWhite);
  await go('e4');
  const screen = vi.fn();
  evaluation.subscribe(screen);
  evaluation.stop();
  await settled();
  expect(engine.isThinking()).toBe(false);
  expect(screen).not.toHaveBeenCalled();
  expect(log).not.toHaveBeenCalled();
  log.mockRestore();
});

describe('Stockfish itself', () => {
  const engine = new StockfishClient(startInNode);

  /** What is kept for the last position of this game. */
  async function evaluate(game: string): Promise<Score> {
    const { session, go } = setUp();
    session.start(asWhite);
    const evaluation = new EvaluationService(session, engine);
    await go(game);
    const found = await vi.waitUntil(() => session.getState()?.moves.at(-1)?.evaluation, { timeout: 4000 });
    evaluation.stop();
    return found;
  }

  test.each<[string, string, Score]>([
    ['White in 1, White to move', 'e4 e5 Bc4 Nc6 Qh5 Nf6', { mate: 1 }],
    ['White in 1, Black to move', 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1 Bxf7+', { mate: 1 }],
    ['White in 2, White to move', 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1', { mate: 2 }],
    ['Black in 1, Black to move', 'f3 e5 g4', { mate: -1 }],
    ['Black in 2, White to move', 'e4 e5 f4 exf4 b3 Qh4+ g3 fxg3 h3 g2+', { mate: -2 }],
    ['Black in 3, Black to move', 'e4 e5 f4 exf4 b3 Qh4+ g3 fxg3 h3', { mate: -3 }],
  ])('sees a forced checkmate: %s', async (_, game, expected) => {
    expect(await evaluate(game)).toEqual(expected);
  });

  test.each<[string, string, number, number]>([
    ['a well-known opening is about equal', 'e4 e5 Nf3 Nc6 Bb5 a6', -20, 80],
    ['White has won a queen', 'e4 e5 Nf3 Qg5 Nxg5', 600, 3000],
    ['Black has won a queen', 'e4 e5 Qg4 d5 Nc3 Bxg4', -3000, -600],
    ['White is a pawn up', 'e4 d5 exd5 a6', 50, 250],
  ])('gives a sensible number: %s', async (_, game, least, most) => {
    const found = await evaluate(game);
    expect(found).toHaveProperty('cp');
    if ('cp' in found) {
      expect(found.cp).toBeGreaterThan(least);
      expect(found.cp).toBeLessThan(most);
    }
  });

  test('agrees with the evaluation that the app has for the start position', async () => {
    const { lines } = await engine.search({ moves: [], depth: 30, atMost: 900 });
    const found = lines[0]?.score;
    if (!found || !('cp' in found) || !('cp' in START_EVALUATION)) throw new Error('that is no checkmate');
    expect(Math.abs(found.cp - START_EVALUATION.cp)).toBeLessThan(15);
    engine.quit();
  });
});
