import { describe, expect, test } from 'vitest';
import type { FinishedGame } from '../../src/core/types.ts';
import { readBackup, restore, writeBackup } from '../../src/storage/backup.ts';
import type { Stored } from '../../src/storage/storedGame.ts';
import { GAMES } from '../core/games.ts';
import { finishedGame } from '../core/records.ts';

type Game = Stored<FinishedGame>;

const stored = (...facts: Parameters<typeof finishedGame>): Game => ({ ...finishedGame(...facts), version: 2 });

/** A history without a browser. */
function historyWith(...games: Game[]) {
  const all = new Map(games.map((game) => [game.id, game]));
  const history = {
    find: async (id: string) => all.get(id),
    add: async (games: Game[]) => {
      for (const game of games) all.set(game.id, game);
    },
  };
  return { history, games: () => [...all.values()] };
}

/** What a file with these games contains, after somebody has changed it. */
const file = (...games: unknown[]) => readBackup(JSON.stringify({ app: 'Personal Chess Academy', games })) ?? [];

test('a backup brings every game back exactly as it was', async () => {
  const undone = stored(GAMES.blackMates, { level: 'medium' });
  undone.takenBack = [
    { fen: undone.moves[1]?.fen ?? '', moves: undone.moves.slice(2), ending: undone.ending },
    { fen: undone.moves[0]?.fen ?? '', moves: undone.moves.slice(1, 3), ending: null },
  ];
  const games = [...Object.values(GAMES).map((game) => stored(game)), stored('e4 e5', { you: 'b' }), undone];
  const { history, games: restored } = historyWith();
  const backup = readBackup(writeBackup(games));
  expect(await restore(backup ?? [], history)).toEqual({ restored: games.length, known: 0, broken: 0 });
  expect(restored()).toEqual(games);
});

test('only the missing games are added, and nothing is deleted', async () => {
  const [here, both, missing] = [stored('e4 e5'), stored('d4 d5'), stored('c4 c5')];
  const { history, games } = historyWith(here, both);
  expect(await restore(file(both, missing), history)).toEqual({ restored: 1, known: 1, broken: 0 });
  expect(games()).toEqual([here, both, missing]);
});

test('of two copies of the same game, the one that ended later stays', async () => {
  const older = stored('e4 e5', { id: 'same' });
  const newer = stored('e4 e5 Nf3 Nc6', { id: 'same' });
  expect(newer.endedAt).toBeGreaterThan(older.endedAt);

  const first = historyWith(older);
  expect(await restore(file(newer), first.history)).toEqual({ restored: 1, known: 0, broken: 0 });
  expect(first.games()).toEqual([newer]);

  const second = historyWith(newer);
  expect(await restore(file(older), second.history)).toEqual({ restored: 0, known: 1, broken: 0 });
  expect(second.games()).toEqual([newer]);
});

describe('a broken game is left out, and the others are restored', () => {
  const good = stored('e4 e5 Nf3');
  const move = good.moves[1];
  for (const [what, broken] of Object.entries({
    'nothing at all': null,
    'a number': 7,
    'an illegal move': { ...good, moves: [good.moves[0], { ...move, to: 'e4' }] },
    'a move without a time': { ...good, moves: [good.moves[0], { ...move, at: 'yesterday' }] },
    'no moves': { ...good, moves: undefined },
    'no name of its own': { ...good, id: undefined },
    'a name that does not fit into an address': { ...good, id: 'a/b' },
    'an unknown level': { ...good, level: 'grandmaster' },
    'an unknown colour': { ...good, you: 'green' },
    'no settings of the bot': { ...good, profile: {} },
    'no beginning': { ...good, startedAt: null },
    'no end': { ...good, endedAt: null, ending: null },
    'an end that the moves do not give': { ...good, ending: { winner: 'w', reason: 'checkmate' } },
    'taken back moves that nobody could play': { ...good, takenBack: [{ fen: 'nowhere', moves: [], ending: null }] },
    'a format from the future': { ...good, version: 3 },
  })) {
    test(what, async () => {
      const { history, games } = historyWith();
      const other = stored('d4 d5');
      expect(await restore(file(broken, other), history)).toEqual({ restored: 1, known: 0, broken: 1 });
      expect(games()).toEqual([other]);
    });
  }
});

test('the app writes every game again by itself, so nothing strange gets in with a file', async () => {
  const good = stored('e4 e5 Nf3', { you: 'b' });
  const changed = {
    ...good,
    extra: 'something',
    moves: good.moves.map((move) => ({ ...move, san: '<b>e4</b>', fen: 'nowhere', more: true })),
    ending: { winner: 'b', reason: 'resignation' },
  };
  const { history, games } = historyWith();
  expect(await restore(file(changed), history)).toEqual({ restored: 1, known: 0, broken: 0 });
  expect(games()).toEqual([good]);
  expect(Object.keys(games()[0] ?? {})).not.toContain('extra');
});

test('a file that is something else is not a backup', () => {
  const others = ['', 'hello', '[Event "Club"]\n\n1. e4 *', '{}', '[]', 'null', '7', '{"games":[]}'];
  for (const text of [...others, '{"app":"Another app","games":[]}', '{"app":"Personal Chess Academy"}'])
    expect(readBackup(text), text).toBeNull();
});

test('a problem of the browser is not taken for a broken game', async () => {
  const full = { find: async () => undefined, add: () => Promise.reject(new Error('the disk is full')) };
  await expect(restore(file(stored('e4 e5')), full)).rejects.toThrow('the disk is full');
});
