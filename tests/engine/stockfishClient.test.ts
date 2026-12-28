import { afterAll, afterEach, describe, expect, test, vi } from 'vitest';
import { type StartEngine, StockfishClient } from '../../src/engine/stockfishClient.ts';
import { startInNode } from './nodeEngine.ts';

/** Black can give checkmate with d8h4. */
const MATE_IN_ONE = ['f2f3', 'e7e5', 'g2g4'];

/** An engine that gives these lines as its answer to every question. */
function saying(...answer: string[]): StartEngine {
  return (onLine) => ({
    send(command) {
      const lines = { uci: ['uciok'], isready: ['readyok'], go: answer }[command.split(' ')[0] ?? ''];
      if (lines) queueMicrotask(() => lines.forEach(onLine));
    },
    quit() {},
  });
}

describe('the real engine', () => {
  const engine = new StockfishClient(startInNode);
  afterAll(() => engine.quit());

  test('sees checkmate in one move', async () => {
    const { best, lines } = await engine.search({ moves: MATE_IN_ONE, depth: 5, candidates: 3 });
    expect(best).toBe('d8h4');
    expect(lines[0]).toEqual({ move: 'd8h4', score: { mate: 1 } });
  });

  test('scores as many different moves as asked for, the best one first', async () => {
    const { lines } = await engine.search({ moves: [], depth: 5, candidates: 14 });
    expect(new Set(lines.map(({ move }) => move)).size).toBe(14);
    const scores = lines.map(({ score }) => ('cp' in score ? score.cp : Number.NaN));
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    // Seen from the side to move, the start position is close to equal.
    expect(Math.abs(scores[0] ?? Number.NaN)).toBeLessThan(100);
  });

  test('scores every legal move when there are fewer', async () => {
    // Bishop to b5 gives check, and Black has five ways to answer it.
    const { lines } = await engine.search({ moves: ['e2e4', 'd7d5', 'f1b5'], depth: 5, candidates: 14 });
    expect(lines.map(({ move }) => move).sort()).toEqual(['b8c6', 'b8d7', 'c7c6', 'c8d7', 'd8d7']);
  });

  test('says when the side to move is being checkmated', async () => {
    const { lines } = await engine.search({ moves: ['e2e4', 'f7f6', 'd2d4', 'g7g5'], depth: 5 });
    expect(lines[0]).toEqual({ move: 'd1h5', score: { mate: 1 } });
  });

  test('answers with what it has found when its time is up', async () => {
    const start = performance.now();
    const { best } = await engine.search({ moves: [], depth: 60, atMost: 100 });
    expect(best).toMatch(/^[a-h][1-8][a-h][1-8]$/);
    expect(performance.now() - start).toBeLessThan(400);
  });

  test('a cancelled question ends at once, and the next one gets its own answer', async () => {
    const cancel = new AbortController();
    const endless = engine.search({ moves: [], depth: 60, signal: cancel.signal });
    const next = engine.search({ moves: MATE_IN_ONE, depth: 5 });
    setTimeout(() => cancel.abort(), 50);
    await expect(endless).rejects.toThrow(/abort/);
    expect((await next).best).toBe('d8h4');
  });

  test('a question that is cancelled before its turn is never searched', async () => {
    const cancel = new AbortController();
    const first = engine.search({ moves: MATE_IN_ONE, depth: 5 });
    const waiting = engine.search({ moves: [], depth: 60, signal: cancel.signal });
    cancel.abort();
    await expect(waiting).rejects.toThrow(/abort/);
    expect((await first).best).toBe('d8h4');
  });
});

test('a score that is only a bound does not count: the engine had no time to finish that depth', async () => {
  const start = saying(
    'info depth 16 seldepth 24 multipv 1 score cp 30 nodes 90000 nps 450000 time 200 pv e7e5 g1f3',
    'info depth 17 seldepth 25 multipv 1 score cp 71 lowerbound nodes 130000 nps 450000 time 300 pv e7e5',
    'bestmove e7e5 ponder g1f3',
  );
  const { lines } = await new StockfishClient(start).search({ moves: ['e2e4'], depth: 30, atMost: 300 });
  expect(lines).toEqual([{ move: 'e7e5', score: { cp: 30 } }]);
});

describe('an engine that does not work', () => {
  afterEach(() => vi.useRealTimers());
  const question = { moves: [], depth: 1 };

  /** Starts a broken engine the first time, and one that always answers e2e4 after that. */
  function repaired(broken: StartEngine) {
    const working = saying('bestmove e2e4');
    const quit = vi.fn();
    const starts: StartEngine[] = [(onLine, onProblem) => ({ ...broken(onLine, onProblem), quit })];
    return { engine: new StockfishClient((...calls) => (starts.shift() ?? working)(...calls)), quit };
  }

  test('cannot be loaded: the question fails, and the next one starts the engine again', async () => {
    const { engine, quit } = repaired((_, onProblem) => {
      setTimeout(() => onProblem(new Error('file not found')));
      return { send() {}, quit() {} };
    });
    await expect(engine.search(question)).rejects.toThrow('file not found');
    expect(quit).toHaveBeenCalledOnce();
    expect((await engine.search(question)).best).toBe('e2e4');
  });

  test('stops in the middle of a search: the same', async () => {
    const { engine } = repaired((onLine, onProblem) => ({
      send(command) {
        if (command === 'uci') queueMicrotask(() => onLine('uciok'));
        if (command === 'isready') queueMicrotask(() => onLine('readyok'));
        if (command.startsWith('go')) queueMicrotask(() => onProblem(new Error('crashed')));
      },
      quit() {},
    }));
    await expect(engine.search(question)).rejects.toThrow('crashed');
    expect((await engine.search(question)).best).toBe('e2e4');
  });

  test('says nothing at all: the question fails after ten seconds', async () => {
    vi.useFakeTimers();
    const { engine } = repaired(() => ({ send() {}, quit() {} }));
    const failed = expect(engine.search(question)).rejects.toThrow('no answer');
    await vi.advanceTimersByTimeAsync(10_000);
    await failed;
    vi.useRealTimers();
    expect((await engine.search(question)).best).toBe('e2e4');
  });
});
