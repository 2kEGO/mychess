import type { BotProfile, FinishedGame, GameRecord, Level } from '../core/types.ts';

/**
 * The fields that a game has in each version of the format. Never add one to a version that has been used: the games that
 * are stored already do not have it. A new field needs a new version, with a list of its own.
 */
type FieldsOfVersion1 = 'id' | 'you' | 'level' | 'startedAt' | 'moves' | 'takenBack' | 'ending';
type FieldsOfVersion2 = FieldsOfVersion1 | 'profile' | 'endedAt';

/** How a game is stored. The version belongs to this format: when it changes, the app can still read the old one. */
export type Stored<Game extends GameRecord = GameRecord> = Pick<Game, FieldsOfVersion2> & { version: 2 };

/** As it was before there was a history: nothing about how the bot played, or about when the game ended. */
export type StoredVersion1 = Pick<GameRecord, FieldsOfVersion1> & { version: 1 };

/** How the levels played at that time. Never change these: they say what happened, not what the levels are now. */
const PROFILES_OF_VERSION_1: Record<Level, BotProfile> = {
  easy: { depth: 3, candidates: 14, spread: 5, slip: 0.03, openings: false, replyAfter: 500 },
  medium: { depth: 5, candidates: 14, spread: 3, slip: 0, openings: true, replyAfter: 500 },
  hard: { depth: 8, candidates: 5, spread: 1, slip: 0, openings: true, replyAfter: 500 },
};

export function fromVersion1(old: StoredVersion1): Stored {
  const lastMove = old.moves.at(-1);
  return {
    ...old,
    profile: PROFILES_OF_VERSION_1[old.level],
    // Nobody wrote down when the game ended. If you resigned, that was a little later.
    endedAt: old.ending && (lastMove?.at ?? old.startedAt),
    version: 2,
  };
}

export function isFinished<Game extends GameRecord>(game: Game): game is Game & FinishedGame {
  return game.ending !== null && game.endedAt !== null;
}
