// Lets the bots play a simulated person or each other, to see how strong the levels are and whether they finish games.
// Usage: node tests/bot-matches/play.ts <games per pair> <player:player>...
// Example: node tests/bot-matches/play.ts 60 person:medium hard:medium
import { ChessRules } from '../../src/core/chessRules.ts';
import { materialAhead } from '../../src/core/material.ts';
import type { Colour, EndReason, Level, Move } from '../../src/core/types.ts';
import { PROFILES } from '../../src/engine/opponent/profiles.ts';
import { botMove } from '../../src/engine/opponent/stockfishOpponent.ts';
import type { StockfishClient } from '../../src/engine/stockfishClient.ts';
import { choices } from '../core/games.ts';
import { withEngines } from './engines.ts';
import { personMove } from './person.ts';

type Player = Level | 'person';

/** Every pair plays each opening twice, once with each colour. */
const OPENINGS = [
  'e4 e5 Nf3 Nc6 Bc4 Bc5',
  'e4 e5 Nf3 Nc6 Bb5 a6',
  'e4 c5 Nf3 d6 d4 cxd4',
  'd4 d5 c4 e6 Nc3 Nf6',
  'e4 e6 d4 d5',
  'e4 c6 d4 d5',
  'd4 Nf6 c4 g6 Nc3 Bg7',
  'e4 e5 Nf3 Nf6',
  'd4 d5 Bf4 Nf6',
  'e4 e5 Bc4 Nf6 d3 Bc5',
  'e4 d5 exd5 Qxd5 Nc3 Qa5',
  'c4 e5 Nc3 Nf6',
  'd4 d5 Nf3 Nf6',
  'e4 g6 d4 Bg7',
  'e4 e5 Nc3 Nf6',
  'Nf3 d5 g3 Nf6',
];

/** Being about two pawns ahead: the other side has a chance of 32% to win. */
const CLEARLY_BEHIND = 32;

interface Result {
  winner: Colour | null;
  /** "decided" when the person's chance to win was close to 0 or 100% for two of its moves in a row. */
  reason: EndReason | 'decided';
  moves: Move[];
  /** The person's chance to win before each of its moves, by move number. */
  chances: Map<number, number>;
}

/** Plays one game to its natural end. A game with a person in it stops earlier, as soon as it is decided. */
async function playGame(engine: StockfishClient, players: Record<Colour, Player>, opening = ''): Promise<Result> {
  const rules = new ChessRules();
  const moves = choices(opening).map((choice) => rules.play(choice) as Move);
  const chances: Result['chances'] = new Map();
  for (;;) {
    const { ending, turn, fen } = rules.position();
    if (ending) return { ...ending, moves, chances };
    const player = players[turn];
    let choice = null;
    if (player === 'person') {
      const { before, ...move } = await personMove(engine, moves);
      choice = move.choice;
      chances.set(Math.floor(moves.length / 2) + 1, before);
      const [last = 50, secondLast = 50] = [...chances.values()].reverse();
      const other = turn === 'w' ? 'b' : 'w';
      if (Math.max(last, secondLast) < 4) return { winner: other, reason: 'decided', moves, chances };
      if (Math.min(last, secondLast) > 96) return { winner: turn, reason: 'decided', moves, chances };
    } else choice = await botMove(engine, PROFILES[player], { moves, fen });
    const move = rules.play(choice);
    if (!move) throw new Error(`illegal move ${choice.from}-${choice.to} in ${fen}`);
    moves.push(move);
  }
}

const [, , perPair, ...pairs] = process.argv;
const start = performance.now();
const results = new Map(pairs.map((pair) => [pair, [] as (Result & { score: number })[]]));
const jobs = pairs.flatMap((pair) => Array.from({ length: Number(perPair) }, (_, game) => ({ pair, game })));
await withEngines(jobs, async (engine, { pair, game }) => {
  const [a, b] = pair.split(':') as [Player, Player];
  const aIsWhite = game % 2 === 0;
  const opening = OPENINGS[Math.floor(game / 2) % OPENINGS.length];
  const result = await playGame(engine, aIsWhite ? { w: a, b } : { w: b, b: a }, opening);
  const score = result.winner === null ? 0.5 : (result.winner === 'w') === aIsWhite ? 1 : 0;
  results.get(pair)?.push({ ...result, score });
});

const percent = (share: number) => `${(100 * share).toFixed(0)}%`;
for (const [pair, games] of results) {
  const count = (value: number) => games.filter(({ score }) => score === value).length;
  const mean = games.reduce((sum, { score }) => sum + score, 0) / games.length;
  const error = Math.sqrt(games.reduce((sum, { score }) => sum + (score - mean) ** 2, 0)) / games.length;
  const lengths = games.map(({ moves }) => Math.ceil(moves.length / 2)).sort((x, y) => x - y);
  const reasons = Object.entries(Object.groupBy(games, ({ reason }) => reason));
  const thrownAway = games.filter(({ score, moves }) => {
    return score === 0.5 && Math.abs(materialAhead(moves.at(-1)?.fen ?? '')) >= 5;
  });
  console.log(
    `${pair.replace(':', ' against ')}: ${count(1)} won, ${count(0.5)} drawn, ${count(0)} lost.`,
    `Score ${percent(mean)} (give or take ${(196 * error).toFixed(0)}).`,
  );
  console.log(
    `  Ended by ${reasons.map(([reason, list]) => `${reason} ${list?.length}`).join(', ')}.`,
    `${thrownAway.length} drawn although one side was a rook or more ahead.`,
    `Length: ${lengths[Math.floor(lengths.length / 2)]} moves in the middle, ${lengths.at(-1)} at most.`,
  );
  if (pair.startsWith('person:')) {
    // A game that was over by then counts with its result.
    const behind = (number: number) =>
      games.filter(({ chances, score }) => (chances.get(number) ?? 100 * score) <= CLEARLY_BEHIND).length /
      games.length;
    console.log(
      `  The bot was clearly ahead at move 10 in ${percent(behind(10))} of the games,`,
      `at move 15 in ${percent(behind(15))}, at move 20 in ${percent(behind(20))}.`,
    );
  }
}
console.log(`${jobs.length} games in ${Math.round((performance.now() - start) / 1000)} s`);
