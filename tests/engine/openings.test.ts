import { Chess } from 'chess.js';
import { afterAll, describe, expect, test } from 'vitest';
import { OPENINGS, openingMove } from '../../src/engine/opponent/openings.ts';
import { StockfishClient } from '../../src/engine/stockfishClient.ts';
import { toUci } from '../../src/engine/uciMoves.ts';
import { winChance } from '../../src/engine/winChance.ts';
import { choices } from '../core/games.ts';
import { dice } from '../dice.ts';
import { startInNode } from './nodeEngine.ts';

const LINES = OPENINGS.flatMap(({ name, lines }) => lines.map((line) => ({ name, line })));

/** Every move the bot may play after this game, with how often it plays it, in percent. */
function answers(game: string): Record<string, number> {
  const played = game.split(' ').filter(Boolean);
  const random = dice();
  const count: Record<string, number> = {};
  for (let i = 0; i < 1000; i++) {
    const move = openingMove(played, random) ?? 'none';
    count[move] = (count[move] ?? 0) + 0.1;
  }
  return count;
}

describe('the list of openings', () => {
  const engine = new StockfishClient(startInNode);
  afterAll(() => engine.quit());

  test.each(LINES)('$name is legal, and written the way the app writes moves: $line', ({ line }) => {
    const chess = new Chess();
    for (const san of line.split(' ')) expect(chess.move(san).san).toBe(san);
    // Four to six moves for each side.
    expect(chess.history().length).toBeGreaterThanOrEqual(8);
    expect(chess.history().length).toBeLessThanOrEqual(12);
  });

  test('has no line twice', () => {
    expect(new Set(LINES.map(({ line }) => line)).size).toBe(LINES.length);
  });

  test('has no line that leaves one side clearly better', async () => {
    const unequal = [];
    for (const { name, line } of LINES) {
      const { lines } = await engine.search({ moves: choices(line).map(toUci), depth: 13 });
      const chance = lines[0] ? winChance(lines[0].score) : Number.NaN;
      // 10 points are about a pawn.
      if (!(Math.abs(chance - 50) < 10)) unequal.push(`${name}: ${line} (${chance.toFixed(0)}% for the side to move)`);
    }
    expect(unequal).toEqual([]);
  }, 30_000);
});

describe('a bot that knows openings', () => {
  test('opens with the king’s or the queen’s pawn', () => {
    const { e4, d4, ...others } = answers('');
    expect(others).toEqual({});
    expect(e4).toBeGreaterThan(25);
    expect(d4).toBeGreaterThan(25);
  });

  test('has several answers to the king’s pawn: the Caro-Kann, the Sicilian and so on', () => {
    const share = answers('e4');
    expect(Object.keys(share).sort()).toEqual(['c5', 'c6', 'd5', 'e5', 'e6']);
    for (const [move, percent] of Object.entries(share)) expect(percent, move).toBeGreaterThan(5);
  });

  test('has several answers to the queen’s pawn', () => {
    expect(Object.keys(answers('d4')).sort()).toEqual(['Nf6', 'd5']);
    expect(Object.keys(answers('d4 d5 c4')).sort()).toEqual(['c6', 'dxc4', 'e6']);
  });

  test('plays the Queen’s Gambit and the London as White', () => {
    expect(Object.keys(answers('d4 d5'))).toEqual(expect.arrayContaining(['c4', 'Bf4']));
  });

  test('knows an answer to the other usual first moves', () => {
    expect(answers('c4')).not.toHaveProperty('none');
    expect(answers('Nf3')).not.toHaveProperty('none');
  });

  test('stays in the opening that is being played', () => {
    expect(Object.keys(answers('e4 c6'))).toEqual(expect.arrayContaining(['d4']));
    expect(answers('e4 c6 d4')).toEqual({ d5: expect.closeTo(100) });
  });

  test('has nothing to say once the game leaves its openings', () => {
    expect(answers('a4')).toEqual({ none: expect.closeTo(100) });
    expect(answers('e4 e5 Ke2')).toEqual({ none: expect.closeTo(100) });
    for (const { line } of LINES) expect(answers(`${line} Ka1`)).toEqual({ none: expect.closeTo(100) });
  });
});
