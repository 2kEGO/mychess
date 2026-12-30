import { expect, test, vi } from 'vitest';
import type { GameRecord } from '../../src/core/types.ts';
import { Autosave } from '../../src/storage/autosave.ts';
import { setUp } from '../core/testBot.ts';

const settled = () => new Promise((resolve) => setTimeout(resolve));

test('saves the game after every change, and nothing that follows from the moves', async () => {
  const { session, go } = setUp();
  const saved: GameRecord[] = [];
  new Autosave(session, async (game) => void saved.push(game));
  session.start({ you: 'w', level: 'medium' });
  await go('e4 e5 Nf3');
  session.undo();
  session.resign();
  const written = saved.map(({ moves }) => moves.map(({ san }) => san).join(' '));
  expect(written).toEqual(['', 'e4', 'e4 e5', 'e4 e5 Nf3', 'e4 e5', 'e4 e5']);
  expect(saved.at(-1)?.ending?.reason).toBe('resignation');
  expect(Object.keys(saved.at(-1) ?? {}).sort()).toEqual(
    ['endedAt', 'ending', 'id', 'level', 'moves', 'profile', 'startedAt', 'takenBack', 'you'].sort(),
  );
});

test('says when the game could not be saved, and when saving works again', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const { session, go } = setUp();
  let broken = false;
  const autosave = new Autosave(session, async () => {
    if (broken) throw new Error('the disk is full');
  });
  const screen = vi.fn();
  autosave.subscribe(screen);

  session.start({ you: 'w', level: 'medium' });
  await settled();
  expect(autosave.works()).toBe(true);
  expect(screen).not.toHaveBeenCalled();

  broken = true;
  await go('e4 e5');
  await settled();
  expect(autosave.works()).toBe(false);
  expect(screen).toHaveBeenCalledTimes(1);

  broken = false;
  await go('Nf3');
  await settled();
  expect(autosave.works()).toBe(true);
  expect(screen).toHaveBeenCalledTimes(2);
  log.mockRestore();
});
