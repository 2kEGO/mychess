import { Chess } from 'chess.js';
import { afterAll, describe, expect, test } from 'vitest';
import { ChessRules } from '../../src/core/chessRules.ts';
import type { GameState } from '../../src/core/gameSession.ts';
import type { Level, Move, MoveChoice } from '../../src/core/types.ts';
import { botMove, StockfishOpponent } from '../../src/engine/opponent/stockfishOpponent.ts';
import { StockfishClient } from '../../src/engine/stockfishClient.ts';
import { choices, GAMES } from '../core/games.ts';
import { startInNode } from './nodeEngine.ts';

const LEVELS: Level[] = ['easy', 'medium', 'hard'];
const never = new AbortController().signal;

/** The game after these moves, with the bot to move. */
function gameAfter(game: string, level: Level): { game: GameState; rules: ChessRules } {
  const rules = new ChessRules();
  const moves = choices(game).map((choice) => rules.play(choice) as Move);
  const position = rules.position();
  const you = position.turn === 'w' ? 'b' : 'w';
  return { game: { ...position, id: 'test', you, level, status: 'bot', moves }, rules };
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
  ])('%s with a legal move', async (_, moves) => {
    const { game, rules } = gameAfter(moves, level);
    expect(rules.play(await bot.chooseMove(game, never))).not.toBeNull();
  });

  test('chooses a piece when a pawn reaches the other side', async () => {
    // Every other move loses at once: the pawn on b7 can take a rook or a bishop, or walk to b8.
    const { game, rules } = gameAfter('a4 b5 axb5 a6 bxa6 Bb7 axb7 Nc6', level);
    for (let i = 0; i < 12; i++) {
      const choice = await bot.chooseMove(game, never);
      if (choice.promotion) {
        expect(rules.play(choice)).toMatchObject({ promotion: choice.promotion });
        return;
      }
    }
    throw new Error('twelve moves and never a promotion');
  }, 15_000);

  test('takes at least half a second, so you can see what it moved', async () => {
    const { game } = gameAfter('e4', level);
    const start = performance.now();
    await bot.chooseMove(game, never);
    const took = performance.now() - start;
    expect(took).toBeGreaterThan(490);
    expect(took).toBeLessThan(2000);
  });

  test('stops at once when its answer is no longer needed', async () => {
    const cancel = new AbortController();
    const { game } = gameAfter('e4', level);
    const answer = bot.chooseMove(game, cancel.signal);
    cancel.abort();
    const start = performance.now();
    await expect(answer).rejects.toThrow(/abort/);
    expect(performance.now() - start).toBeLessThan(300);
  });
});

describe('a won game with few pieces left', () => {
  test.each([
    ['a move picker that does not slip', { candidates: 14, spread: 18, slip: 0 }],
    ['the style of Hard', { elo: 1400 }],
  ])(
    '%s wins with a queen against a lone king',
    async (_, style) => {
      const start = '8/8/8/3k4/8/8/4Q3/4K3 w - - 0 1';
      const engine = new StockfishClient((onLine, onProblem) => {
        const program = startInNode(onLine, onProblem);
        return { ...program, send: (command) => program.send(command.replace('startpos', `fen ${start}`)) };
      });
      const chess = new Chess(start);
      const moves: MoveChoice[] = [];
      const fromCentre = (square: string) =>
        Math.abs('abcdefgh'.indexOf(square.charAt(0)) - 3.5) + Math.abs(Number(square.charAt(1)) - 4.5);
      while (!chess.isGameOver() && moves.length < 60) {
        // The lone king stays as close to the centre as it can.
        const [reply] = chess.moves({ verbose: true }).sort((a, b) => fromCentre(a.to) - fromCentre(b.to));
        const choice =
          chess.turn() === 'w' ? await botMove(engine, { depth: 5, style }, { moves, fen: chess.fen() }) : reply;
        if (!choice) throw new Error('no move');
        chess.move(choice);
        moves.push({ from: choice.from, to: choice.to });
      }
      engine.quit();
      expect(chess.isCheckmate()).toBe(true);
    },
    20_000,
  );
});
