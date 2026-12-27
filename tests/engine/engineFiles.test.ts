import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

/** SHA-256 of the files in the npm package stockfish 19.0.2. */
const OFFICIAL = {
  'stockfish-19-lite-single.js': '2ecba87750dc4dbd47085c1975610980f0cedba87ebab2e47a91f43ba5c3404c',
  'stockfish-19-lite-single.wasm': 'ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de',
};

test.each(Object.entries(OFFICIAL))('%s is the unchanged official file', (file, official) => {
  const content = readFileSync(new URL(`../../public/engine/${file}`, import.meta.url));
  expect(createHash('sha256').update(content).digest('hex')).toBe(official);
});
