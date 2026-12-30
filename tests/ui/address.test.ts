import { expect, test } from 'vitest';
import { pageAt, replayAddress } from '../../src/ui/address.ts';

test('the address says which screen to show', () => {
  expect(pageAt('#play')).toEqual({ name: 'play' });
  expect(pageAt('#history')).toEqual({ name: 'history' });
  expect(pageAt(replayAddress('0b1c-7'))).toEqual({ name: 'replay', id: '0b1c-7' });
});

test('an address without a screen opens the game', () => {
  expect(pageAt('')).toEqual({ name: 'play' });
  expect(pageAt('#something-else')).toEqual({ name: 'play' });
  expect(pageAt('#history/')).toEqual({ name: 'history' });
});
