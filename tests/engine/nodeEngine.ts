import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import type { StartEngine } from '../../src/engine/stockfishClient.ts';

const FILE = fileURLToPath(new URL('../../public/engine/stockfish-19-lite-single.js', import.meta.url));

/** Runs the engine files of the app in Node instead of a browser, so tests need no browser. */
export const startInNode: StartEngine = (onLine, onProblem) => {
  const program = spawn(process.execPath, [FILE], { stdio: ['pipe', 'pipe', 'ignore'] });
  createInterface({ input: program.stdout }).on('line', onLine);
  program.on('error', onProblem);
  program.on('exit', () => onProblem(new Error('the engine ended')));
  program.stdin.on('error', onProblem);
  return { send: (command) => program.stdin.write(`${command}\n`), quit: () => program.kill() };
};
