import { expect, test } from 'vitest';
import { dice } from '../dice.ts';
import { nextLoss } from './person.ts';

test('the simulated person makes mistakes as often as real people of that level', () => {
  const random = dice();
  const losses = Array.from({ length: 20_000 }, () => nextLoss(random));
  const share = (atLeast: number) => (100 * losses.filter((loss) => loss >= atLeast).length) / losses.length;
  // What was measured in real games, in percent of all moves.
  for (const [atLeast, measured] of [
    [5, 28],
    [10, 15.7],
    [15, 9.7],
    [25, 4.5],
  ] as const) {
    expect(Math.abs(share(atLeast) - measured), `${atLeast} points or more`).toBeLessThan(1);
  }
  const average = losses.reduce((sum, loss) => sum + loss, 0) / losses.length;
  expect(Math.abs(average - 5.1)).toBeLessThan(0.3);
});
