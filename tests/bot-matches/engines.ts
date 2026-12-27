import { availableParallelism } from 'node:os';
import { StockfishClient } from '../../src/engine/stockfishClient.ts';
import { startInNode } from '../engine/nodeEngine.ts';

/** Does a list of jobs with several engines at once. They take half of the processor, so the PC stays usable. */
export async function withEngines<Job>(
  jobs: readonly Job[],
  work: (engine: StockfishClient, job: Job) => Promise<void>,
): Promise<void> {
  const waiting = [...jobs];
  const engines = Math.max(1, Math.floor(availableParallelism() / 2));
  await Promise.all(
    Array.from({ length: engines }, async () => {
      const engine = new StockfishClient(startInNode);
      for (let job = waiting.shift(); job !== undefined; job = waiting.shift()) await work(engine, job);
      engine.quit();
    }),
  );
}
