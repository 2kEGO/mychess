import type { StartEngine } from './stockfishClient.ts';

/** Where the browser finds Stockfish. The .wasm file with the same name has to lie beside it. */
const ENGINE_FILE = '/engine/stockfish-19-lite-single.js';

/** Runs the engine in the background of the browser, so the board never freezes while it thinks. */
export const startInBrowser: StartEngine = (onLine, onProblem) => {
  const worker = new Worker(ENGINE_FILE);
  worker.onmessage = ({ data }) => onLine(String(data));
  worker.onerror = ({ message }) => onProblem(new Error(message || 'the engine file could not be loaded'));
  return {
    send: (command) => worker.postMessage(command),
    quit: () => worker.terminate(),
  };
};
