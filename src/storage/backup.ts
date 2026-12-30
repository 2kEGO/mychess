import { playAll } from '../core/chessRules.ts';
import type { Colour, FinishedGame, Level, Move, TimedMove } from '../core/types.ts';
import type { Stored } from './storedGame.ts';

type Game = Stored<FinishedGame>;

/** Stands in every backup, so the app recognises its own files. */
const APP = 'Personal Chess Academy';

export function writeBackup(games: readonly Game[]): string {
  return JSON.stringify({ app: APP, games });
}

/** The games in a backup file, not checked yet. Null when the file is something else. */
export function readBackup(text: string): unknown[] | null {
  try {
    const { app, games } = JSON.parse(text);
    return app === APP && Array.isArray(games) ? games : null;
  } catch {
    return null;
  }
}

/** How many games of a backup were added, were already here, or could not be read. */
export interface Restored {
  restored: number;
  known: number;
  broken: number;
}

interface History {
  find(id: string): Promise<FinishedGame | undefined>;
  add(games: Game[]): Promise<void>;
}

/**
 * Adds the games of a backup to the history. When a game is already there, the copy that ended later stays. Nothing is
 * deleted, and either all these games are added or none.
 */
export async function restore(games: readonly unknown[], history: History): Promise<Restored> {
  const [missing, result] = [[] as Game[], { known: 0, broken: 0 }];
  for (const written of games) {
    const game = written as Game | null;
    const here = typeof game?.id === 'string' ? await history.find(game.id) : undefined;
    if (game && here && game.endedAt <= here.endedAt) result.known++;
    else {
      const checked = rewritten(game);
      if (checked) missing.push(checked);
      else result.broken++;
    }
  }
  if (missing.length) await history.add(missing);
  return { restored: missing.length, ...result };
}

function fail(): never {
  throw new Error('not written by this app');
}

const number = (value: unknown) => (Number.isFinite(value) ? (value as number) : fail());
const time = (value: unknown) => (Number.isFinite(new Date(number(value)).getTime()) ? number(value) : fail());

/** Plays the moves again and writes them down, with what else the file says about them. */
function replayed(moves: readonly TimedMove[], from?: string) {
  const { moves: played, ending } = playAll(moves, from);
  return { moves: played.map((move, i) => ({ ...move, ...extras(moves[i] as TimedMove) })), ending };
}

/** What `extras` reads. When a move gets another field, `Extras` is an error until that field is read there too. */
type Read<Field extends 'at' | 'evaluation'> = Pick<TimedMove, Field>;
type Extras = Read<Exclude<keyof TimedMove, keyof Move>>;

function extras({ at, evaluation }: TimedMove): Extras {
  if (!evaluation) return { at: time(at) };
  const score = 'cp' in evaluation ? { cp: number(evaluation.cp) } : { mate: number(evaluation.mate) };
  return { at: time(at), evaluation: score };
}

/**
 * Writes a game from a file again, field by field, so a changed or damaged file cannot bring anything into the history
 * that the app would not write itself. Null when that is not possible.
 */
function rewritten(game: Game | null): Game | null {
  try {
    if (game?.version !== 2 || typeof game.id !== 'string' || !/^[\w-]+$/.test(game.id)) return null;
    const { id, startedAt, endedAt, profile } = game;
    const you: Colour = game.you === 'w' || game.you === 'b' ? game.you : fail();
    const level: Level = ['easy', 'medium', 'hard'].includes(game.level) ? game.level : fail();
    const { moves, ending } = replayed(game.moves);
    const resigned = game.ending.reason === 'resignation';
    return {
      version: 2,
      id,
      you,
      level,
      profile: {
        depth: number(profile.depth),
        candidates: number(profile.candidates),
        spread: number(profile.spread),
        slip: number(profile.slip),
        openings: profile.openings === true,
        replyAfter: number(profile.replyAfter),
      },
      startedAt: time(startedAt),
      endedAt: time(endedAt),
      moves,
      takenBack: game.takenBack.map((taken) => {
        const { moves, ending } = replayed(taken.moves, taken.fen);
        // The only ending that cannot be seen from these moves alone.
        const threefold =
          taken.ending?.reason === 'threefold' ? ({ winner: null, reason: 'threefold' } as const) : null;
        return { fen: taken.fen, moves, ending: ending ?? threefold };
      }),
      ending: ending ?? (resigned ? { winner: you === 'w' ? 'b' : 'w', reason: 'resignation' } : fail()),
    };
  } catch {
    return null;
  }
}
