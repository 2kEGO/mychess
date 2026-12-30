import { Chess } from 'chess.js';
import { afterAll, afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ChessRules } from '../../src/core/chessRules.ts';
import type { GameState } from '../../src/core/gameSession.ts';
import type { Level, Move } from '../../src/core/types.ts';
import { PROFILES } from '../../src/engine/opponent/profiles.ts';
import { botMove, StockfishOpponent } from '../../src/engine/opponent/stockfishOpponent.ts';
import { type StartEngine, StockfishClient } from '../../src/engine/stockfishClient.ts';
import { choices, GAMES } from '../core/games.ts';
import { dice } from '../dice.ts';
import { startInNode } from './nodeEngine.ts';

const LEVELS: Level[] = ['easy', 'medium', 'hard'];
const never = new AbortController().signal;

/** The game after these moves, with the bot to move. */
function gameAfter(game: string, level: Level): GameState {
  const rules = new ChessRules();
  const moves = choices(game).map((choice) => ({ ...(rules.play(choice) as Move), at: 0 }));
  const position = rules.position();
  const you = position.turn === 'w' ? 'b' : 'w';
  const times = { startedAt: 0, endedAt: null };
  return {
    ...position,
    ...times,
    id: 'test',
    you,
    level,
    profile: PROFILES[level],
    status: 'bot',
    moves,
    takenBack: [],
  };
}

/** What a bot of this level plays after this game, tried out many times, written as on a scoresheet. */
async function replies(engine: StockfishClient, level: Level, game: string, times: number): Promise<string[]> {
  const state = gameAfter(game, level);
  const played = [];
  for (let i = 0; i < times; i++) {
    played.push(new Chess(state.fen).move(await botMove(engine, PROFILES[level], state)).san);
  }
  return played;
}

describe.each(LEVELS)('the %s bot', (level) => {
  const engine = new StockfishClient(startInNode);
  const bot = new StockfishOpponent(engine);
  afterAll(() => engine.quit());

  test.each([
    ['opens the game', ''],
    ['answers a first move', 'e4'],
    ['gets out of check', 'e4 d5 Bb5+'],
    ['plays on in an endgame', GAMES.insufficient.split(' ').slice(0, 52).join(' ')],
  ])('%s with a legal move', async (_, game) => {
    // An illegal move would be an error here.
    expect(await replies(engine, level, game, 3)).toHaveLength(3);
  });

  test('makes a queen when a pawn reaches the other side', async () => {
    // Every other move loses at once: the pawn on b7 can take a rook or a bishop, or walk to b8.
    const played = await replies(engine, level, 'a4 b5 axb5 a6 bxa6 Bb7 axb7 Nc6', 12);
    const promotions = played.filter((move) => move.includes('='));
    expect(promotions.length).toBeGreaterThan(0);
    expect(promotions.filter((move) => !move.includes('=Q'))).toEqual([]);
  });

  test('takes at least half a second, so you can see what it moved', async () => {
    const game = gameAfter('e4', level);
    const start = performance.now();
    await bot.chooseMove(game, never);
    const took = performance.now() - start;
    expect(took).toBeGreaterThan(490);
    expect(took).toBeLessThan(2000);
  });

  test('stops at once when its answer is no longer needed', async () => {
    const cancel = new AbortController();
    const game = gameAfter('e4 d5 Bb5+', level);
    const answer = bot.chooseMove(game, cancel.signal);
    cancel.abort();
    const start = performance.now();
    await expect(answer).rejects.toThrow(/abort/);
    expect(performance.now() - start).toBeLessThan(300);
  });
});

test('a bot plays with the settings that are stored in the game, not with those of today', async () => {
  const noEngine = new StockfishOpponent(
    new StockfishClient(() => {
      throw new Error('the engine was asked');
    }),
  );
  const game = gameAfter('e4', 'hard');
  // Hard knows an answer to e4 without the engine. The Hard of this game knew no openings.
  await expect(noEngine.chooseMove(game, never)).resolves.toBeDefined();
  const older = { ...game, profile: { ...game.profile, openings: false } };
  await expect(noEngine.chooseMove(older, never)).rejects.toThrow('the engine was asked');
});

describe('the first moves', () => {
  beforeEach(() => vi.spyOn(Math, 'random').mockImplementation(dice()));
  afterEach(() => vi.restoreAllMocks());

  /** An engine that finds one good move and one that is half a pawn worse, in any position. */
  const twoMoves: StartEngine = (onLine) => ({
    send(command) {
      const say = (...lines: string[]) => queueMicrotask(() => lines.forEach(onLine));
      if (command === 'uci') say('uciok');
      if (command === 'isready') say('readyok');
      if (command.startsWith('go')) {
        const line = (place: number, cp: number, move: string) =>
          `info depth 5 multipv ${place} score cp ${cp} nodes 1 pv ${move}`;
        say(line(1, 30, 'g1f3'), line(2, -20, 'h2h4'), 'bestmove g1f3');
      }
    },
    quit() {},
  });

  test.each(['medium', 'hard'] as const)('%s plays known openings, without a search', async (level) => {
    const noEngine = new StockfishClient(() => {
      throw new Error('the engine was asked');
    });
    expect(new Set(await replies(noEngine, level, 'e4', 60))).toEqual(new Set(['e5', 'c5', 'c6', 'e6', 'd5']));
    expect(new Set(await replies(noEngine, level, '', 60))).toEqual(new Set(['e4', 'd4']));
    await expect(replies(noEngine, level, 'e4 a5', 1)).rejects.toThrow('the engine was asked');
  });

  test('Easy knows no openings: it finds every move itself', async () => {
    expect(new Set(await replies(new StockfishClient(twoMoves), 'easy', '', 60))).toEqual(new Set(['Nf3', 'h4']));
  });

  test('a bot that knows openings also plays more carefully in the first moves than later', async () => {
    const engine = new StockfishClient(twoMoves);
    /** How often the worse move is played after this many moves of each side, in percent. */
    const weak = async (level: Level, movesEach: number) => {
      const { fen } = new ChessRules().position();
      const moves = Array.from({ length: 2 * movesEach }, (): Move => ({ from: 'a2', to: 'a3', san: 'a3', fen }));
      let count = 0;
      for (let i = 0; i < 400; i++) {
        if ((await botMove(engine, PROFILES[level], { moves, fen })).from === 'h2') count++;
      }
      return count / 4;
    };
    expect(await weak('medium', 3)).toBeLessThan((await weak('medium', 20)) / 2);
    expect(await weak('easy', 3)).toBeGreaterThan(25);
  });
});

describe.each([
  ['medium', 18],
  ['hard', 20],
] as const)('the %s bot does not let a chance go by', (level, atLeast) => {
  const engine = new StockfishClient(startInNode);
  afterAll(() => engine.quit());
  beforeEach(() => vi.spyOn(Math, 'random').mockImplementation(dice()));
  afterEach(() => vi.restoreAllMocks());

  test.each([
    [
      'takes a knight that is left hanging',
      'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 a6 Nc3 h6 a3 Nge7 Be3 Ng6 h3 Nge5 f4 Nc4',
      ['Bxc4'],
    ],
    ['attacks two pieces at once', 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bc4 Nxe4 Nxe4', ['d5']],
    [
      'brings an attacked bishop to safety',
      'e4 e5 Nf3 Nc6 Bc4 h6 Nc3 a6 a3 b5',
      ['Ba2', 'Bd5', 'Bb3', 'Be2', 'Bd3', 'Bf1'],
    ],
    ['stops checkmate on the next move', 'e4 e5 Bc4 Nc6 Qh5', ['g6', 'Qe7', 'Qf6', 'Nh6']],
  ])('%s', async (_, game, good) => {
    const played = await replies(engine, level, game, 20);
    expect(played.filter((move) => good.includes(move)).length, played.join(' ')).toBeGreaterThanOrEqual(atLeast);
  });
});

test('the hard bot sees through a pin: it lets its queen be taken, because that is checkmate', async () => {
  vi.spyOn(Math, 'random').mockImplementation(dice());
  const engine = new StockfishClient(startInNode);
  // Knight takes e5. When the bishop then takes the queen, two more checks end the game.
  const played = await replies(engine, 'hard', 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6', 20);
  engine.quit();
  vi.restoreAllMocks();
  expect(played).toEqual(Array(20).fill('Nxe5'));
});

test('a bot that does not slip wins with a queen against a lone king', async () => {
  const start = '8/8/8/3k4/8/8/4Q3/4K3 w - - 0 1';
  const engine = new StockfishClient((onLine, onProblem) => {
    const program = startInNode(onLine, onProblem);
    return { ...program, send: (command) => program.send(command.replace('startpos', `fen ${start}`)) };
  });
  const chess = new Chess(start);
  const moves: Move[] = [];
  const fromCentre = (square: string) =>
    Math.abs('abcdefgh'.indexOf(square.charAt(0)) - 3.5) + Math.abs(Number(square.charAt(1)) - 4.5);
  while (!chess.isGameOver() && moves.length < 60) {
    // The lone king stays as close to the centre as it can.
    const [reply] = chess.moves({ verbose: true }).sort((a, b) => fromCentre(a.to) - fromCentre(b.to));
    const profile = { ...PROFILES.easy, slip: 0 };
    const choice = chess.turn() === 'w' ? await botMove(engine, profile, { moves, fen: chess.fen() }) : reply;
    if (!choice) throw new Error('no move');
    const { from, to, san, after } = chess.move(choice);
    moves.push({ from, to, san, fen: after });
  }
  engine.quit();
  expect(chess.isCheckmate()).toBe(true);
}, 20_000);
