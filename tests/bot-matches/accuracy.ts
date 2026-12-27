// Judges how well the levels play, move by move: how much their moves cost, and how often they use a big mistake.
// Usage: node tests/bot-matches/accuracy.ts <level>...
// Example: node tests/bot-matches/accuracy.ts medium hard
import { ChessRules } from '../../src/core/chessRules.ts';
import type { Level, Move, MoveChoice } from '../../src/core/types.ts';
import { PROFILES } from '../../src/engine/opponent/profiles.ts';
import { botMove } from '../../src/engine/opponent/stockfishOpponent.ts';
import type { StockfishClient } from '../../src/engine/stockfishClient.ts';
import { toUci } from '../../src/engine/uciMoves.ts';
import { winChance } from '../../src/engine/winChance.ts';
import { withEngines } from './engines.ts';
import { personMove } from './person.ts';

/** How many games each level plays against itself, and how many big mistakes the levels get to use. */
const GAMES = 12;
const MISTAKES = 120;

/** What a big mistake costs, in points of the chance to win. */
const BIG = 15;

/**
 * What the moves of real people cost, judged in the same way: the average, and the share of moves that cost at least
 * 5, 10, 15 and 25 points. From tournament games on Lichess (database.lichess.org, broadcasts of November 2026).
 * On Chess.com, 1700 in FIDE is about 1500 in rapid games, and 2500 is about the same (chessgoals.com).
 */
const PEOPLE = {
  'people rated 1600-1780 (FIDE)': [2.78, 15.4, 6.8, 3.8, 1.5],
  'people rated 2420-2600 (FIDE)': [1.45, 7.0, 2.3, 0.8, 0.2],
};

/** Plays a game from its first move on. `next` chooses each move, or ends the game by returning nothing. */
async function play(next: (moves: Move[], fen: string) => Promise<MoveChoice | null>): Promise<void> {
  const rules = new ChessRules();
  const moves: Move[] = [];
  while (!rules.position().ending && moves.length < 120) {
    const choice = await next(moves, rules.position().fen);
    const move = choice && rules.play(choice);
    if (!move) return;
    moves.push(move);
  }
}

interface JudgedGame {
  level: Level;
  /** What each move cost, as seen by a deeper search. */
  costs: number[];
}

/** Lets every level play itself, and judges the moves. */
async function judge(levels: Level[]): Promise<JudgedGame[]> {
  const games = levels.flatMap((level) => Array.from({ length: GAMES }, (): JudgedGame => ({ level, costs: [] })));
  await withEngines(games, async (engine, { level, costs }) => {
    /** The chance to win of the side that moved last, before its move. */
    let before: number | null = null;
    await play(async (moves, fen) => {
      // The first five moves of each side do not count, and neither do those of a game that is as good as over.
      if (moves.length >= 10) {
        const { lines } = await engine.search({ moves: moves.map(toUci), depth: 13 });
        const now = lines[0] ? winChance(lines[0].score) : 50;
        if (before !== null && before >= 15 && before <= 85) costs.push(Math.max(0, before - (100 - now)));
        if (now < 6 || now > 94) return null;
        before = now;
      }
      return botMove(engine, PROFILES[level], { moves, fen });
    });
  });
  return games;
}

/** The replies that make full use of the mistake that was just made. Empty when it was no big mistake after all. */
async function goodReplies(engine: StockfishClient, moves: Move[], gift: number): Promise<Set<string>> {
  const { lines } = await engine.search({ moves: moves.map(toUci), depth: 11, candidates: 20, atMost: 900 });
  const values = new Map(lines.map(({ move, score }) => [move, winChance(score)]));
  const best = Math.max(...values.values());
  if (best - gift < BIG - 3) return new Set();
  return new Set([...values].filter(([, value]) => value > best - 7).map(([move]) => move));
}

/** Lets two simulated people play, and gives back how often each level uses their big mistakes, for every mistake. */
async function punished(levels: Level[]): Promise<Record<string, number>[]> {
  const found: Record<string, number>[] = [];
  const games = Array.from({ length: MISTAKES }, (_, game) => game);
  await withEngines(games, async (engine) => {
    /** The chance to win of the side to move, before a big mistake of the other side. */
    let gift: number | null = null;
    await play(async (moves, fen) => {
      if (gift !== null) {
        const good = await goodReplies(engine, moves, gift);
        const uses: Record<string, number> = {};
        for (const level of good.size ? levels : []) {
          const replies = [];
          for (let i = 0; i < 4; i++) replies.push(toUci(await botMove(engine, PROFILES[level], { moves, fen })));
          uses[level] = replies.filter((reply) => good.has(reply)).length / replies.length;
        }
        if (good.size) found.push(uses);
      }
      if (found.length >= MISTAKES) return null;
      const { choice, before, after } = await personMove(engine, moves);
      gift = before - after >= BIG ? 100 - before : null;
      return before < 6 || before > 94 ? null : choice;
    });
  });
  return found.slice(0, MISTAKES);
}

const levels = process.argv.slice(2) as Level[];
const start = performance.now();
const average = (numbers: number[]) => numbers.reduce((sum, number) => sum + number, 0) / numbers.length;
const row = (name: string, figures: number[]) =>
  console.log(name.padEnd(30), ...figures.map((figure, i) => figure.toFixed(i ? 1 : 2).padStart(8)));

console.log('What a move costs, in points of the chance to win, and the share of moves that cost at least so much (%)');
console.log(' '.repeat(30), ...['average', '5', '10', '15', '25'].map((title) => title.padStart(8)));
for (const [name, figures] of Object.entries(PEOPLE)) row(name, figures);
const judged = await judge(levels);
for (const level of levels) {
  const games = judged.filter((game) => game.level === level).map(({ costs }) => costs);
  const all = games.flat();
  const mean = average(all);
  // Moves of the same game are alike: a quiet game has only cheap ones. So the uncertainty comes from whole games.
  const offBy = games.map((game) => game.reduce((sum, cost) => sum + cost - mean, 0));
  const error = Math.sqrt(offBy.reduce((sum, off) => sum + off ** 2, 0)) / all.length;
  const share = (atLeast: number) => (100 * all.filter((cost) => cost >= atLeast).length) / all.length;
  row(`${level} (average ±${(1.96 * error).toFixed(2)})`, [mean, share(5), share(10), share(15), share(25)]);
}

const mistakes = await punished(levels);
console.log(`\nHow often a level uses a big mistake of the simulated person (${mistakes.length} mistakes)`);
for (const level of levels) {
  const shares = mistakes.map((uses) => 100 * (uses[level] ?? 0));
  const mean = average(shares);
  const error = Math.sqrt(average(shares.map((share) => (share - mean) ** 2)) / shares.length);
  console.log(level.padEnd(30), `${mean.toFixed(0)}% (give or take ${(1.96 * error).toFixed(0)})`);
}
console.log(`\n${Math.round((performance.now() - start) / 1000)} s`);
