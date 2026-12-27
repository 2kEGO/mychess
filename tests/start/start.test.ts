import { type ChildProcess, spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { networkInterfaces, tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, expect, test } from 'vitest';

// Own ports and an own app folder, so the app you play on (port 4820, folder dist) is never touched.
const folder = mkdtempSync(join(tmpdir(), 'mychess-start-'));
const app = join(folder, 'app');
const running: ChildProcess[] = [];

function start(port: number) {
  const child = spawn(process.execPath, ['scripts/start.ts', '--port', String(port), '--app', app, '--no-open']);
  running.push(child);
  let output = '';
  const waiting: (() => void)[] = [];
  const add = (data: Buffer) => {
    output += data;
    for (const check of waiting) check();
  };
  child.stdout.on('data', add);
  child.stderr.on('data', add);
  return {
    says: (text: string) =>
      new Promise<string>((resolve, reject) => {
        const check = () => output.includes(text) && resolve(output);
        waiting.push(check);
        child.on('exit', () => reject(new Error(`stopped before saying "${text}". It said: ${output}`)));
        check();
      }),
    stops: () =>
      new Promise<{ code: number | null; output: string }>((r) => child.on('exit', (code) => r({ code, output }))),
  };
}

beforeAll(async () => {
  // The first start of all: nothing has been built yet.
  await start(4830).says('Keep this window open');
}, 60_000);

afterEach(() => {
  for (const child of running.splice(1)) child.kill();
});

afterAll(() => {
  for (const child of running) child.kill();
  rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});

test('the first start prepares the app by itself and serves it', async () => {
  expect(readdirSync(app)).toContain('index.html');
  const page = await (await fetch('http://localhost:4830')).text();
  expect(page).toContain('<title>Personal Chess Academy</title>');
});

test('a second start finds the running app instead of failing', async () => {
  const second = await start(4830).stops();
  expect(second.output).toContain('already running');
  expect(second.code).toBe(0);
});

test('says so when another program uses the address', async () => {
  const other = createServer((_, response) => response.end('another program'));
  await new Promise<void>((resolve) => other.listen(4831, 'localhost', resolve));
  try {
    const blocked = await start(4831).stops();
    expect(blocked.output).toContain('Another program is using http://localhost:4831');
    expect(blocked.code).toBe(1);
  } finally {
    other.close();
  }
});

test('other devices on the network cannot reach the app', async () => {
  const addresses = Object.values(networkInterfaces())
    .flatMap((entries) => entries ?? [])
    .filter((entry) => entry.family === 'IPv4' && !entry.internal)
    .map((entry) => entry.address);
  for (const address of addresses) {
    await expect(fetch(`http://${address}:4830`, { signal: AbortSignal.timeout(2000) })).rejects.toThrow();
  }
});
