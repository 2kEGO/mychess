// Lets the bots play each other, to see whether the levels are far enough apart and whether they finish their games.
// Usage: node tests/bot-matches/play.ts <games per pair> <level:level>...
// Example: node tests/bot-matches/play.ts 60 medium:easy hard:medium
import { availableParallelism } from 'node:os';
import { pathToFileURL } from 'node:url';
import { ChessRules } from '../../src/core/chessRules.ts';
import { materialAhead } from '../../src/core/material.ts';
import type { Colour, EndReason, Level, Move } from '../../src/core/types.ts';
import { PROFILES } from '../../src/engine/opponent/profiles.ts';
import { botMove } from '../../src/engine/opponent/stockfishOpponent.ts';
import { StockfishClient } from '../../src/engine/stockfishClient.ts';
import { choices } from '../core/games.ts';
import { startInNode } from '../engine/nodeEngine.ts';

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

export interface Result {
  winner: Colour | null;
  reason: EndReason;
  moves: Move[];
}

/** Plays one game to its natural end. */
export async function playGame(engine: StockfishClient, players: Record<Colour, Level>, opening = ''): Promise<Result> {
  const rules = new ChessRules();
  const moves = choices(opening).map((choice) => rules.play(choice) as Move);
  for (;;) {
    const { ending, turn, fen } = rules.position();
    if (ending) return { ...ending, moves };
    const choice = await botMove(engine, PROFILES[players[turn]], { moves, fen });
    const move = rules.play(choice);
    if (!move) throw new Error(`illegal move ${choice.from}-${choice.to} in ${fen}`);
    moves.push(move);
  }
}

async function main(perPair: number, pairs: string[]): Promise<void> {
  const start = performance.now();
  const jobs = pairs.flatMap((pair) => Array.from({ length: perPair }, (_, game) => ({ pair, game })));
  const results = new Map(pairs.map((pair) => [pair, [] as { score: number; result: Result }[]]));

  // Half of the processor, so the PC stays usable.
  const workers = Math.max(1, Math.floor(availableParallelism() / 2));
  await Promise.all(
    Array.from({ length: workers }, async () => {
      const engine = new StockfishClient(startInNode);
      for (let job = jobs.shift(); job; job = jobs.shift()) {
        const [a, b] = job.pair.split(':') as [Level, Level];
        const aIsWhite = job.game % 2 === 0;
        const opening = OPENINGS[Math.floor(job.game / 2) % OPENINGS.length];
        const result = await playGame(engine, aIsWhite ? { w: a, b } : { w: b, b: a }, opening);
        const score = result.winner === null ? 0.5 : (result.winner === 'w') === aIsWhite ? 1 : 0;
        results.get(job.pair)?.push({ score, result });
      }
      engine.quit();
    }),
  );

  for (const [pair, games] of results) {
    const share = (value: number) => games.filter(({ score }) => score === value).length;
    const mean = games.reduce((sum, { score }) => sum + score, 0) / games.length;
    const error = Math.sqrt(games.reduce((sum, { score }) => sum + (score - mean) ** 2, 0)) / games.length;
    const lengths = games.map(({ result }) => Math.ceil(result.moves.length / 2)).sort((x, y) => x - y);
    const reasons = Object.entries(Object.groupBy(games, ({ result }) => result.reason));
    const thrownAway = games.filter(({ score, result }) => {
      return score === 0.5 && Math.abs(materialAhead(result.moves.at(-1)?.fen ?? '')) >= 5;
    });
    console.log(
      `${pair.replace(':', ' against ')}: ${share(1)} won, ${share(0.5)} drawn, ${share(0)} lost.`,
      `Score ${(100 * mean).toFixed(0)}% (give or take ${(196 * error).toFixed(0)}).`,
    );
    console.log(
      `  Ended by ${reasons.map(([reason, list]) => `${reason} ${list?.length}`).join(', ')}.`,
      `${thrownAway.length} drawn although one side was a rook or more ahead.`,
      `Length: ${lengths[Math.floor(lengths.length / 2)]} moves in the middle, ${lengths.at(-1)} at most.`,
    );
  }
  console.log(
    `${jobs.length + [...results.values()].flat().length} games in ${Math.round((performance.now() - start) / 1000)} s`,
  );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [, , perPair, ...pairs] = process.argv;
  await main(Number(perPair), pairs);
}
