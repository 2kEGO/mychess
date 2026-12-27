// Run by "Start Chess Academy.cmd": serves the app to this PC only and opens it in the browser.
import { exec } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { build, preview } from 'vite';

const NAME = 'Personal Chess Academy';

const { values: options } = parseArgs({
  options: {
    port: { type: 'string', default: '4820' },
    app: { type: 'string', default: 'dist' },
    open: { type: 'boolean', default: true },
  },
  allowNegative: true,
});
const address = `http://localhost:${options.port}`;

async function whoAnswers(): Promise<'nobody' | 'the app' | 'another program'> {
  try {
    const page = await (await fetch(address, { signal: AbortSignal.timeout(3000) })).text();
    return page.includes(`<title>${NAME}</title>`) ? 'the app' : 'another program';
  } catch {
    return 'nobody';
  }
}

function openInBrowser() {
  if (options.open) exec(`start "" ${address}`);
}

function addressTaken() {
  console.log(`\n  Another program is using ${address}, so ${NAME} cannot start there.`);
  console.log('  Close that program, or restart the PC, and try again.\n');
  process.exitCode = 1;
}

async function start() {
  process.chdir(join(import.meta.dirname, '..'));
  const found = await whoAnswers();
  if (found === 'another program') return addressTaken();
  if (found === 'the app') {
    console.log(`\n  ${NAME} is already running at ${address}\n`);
    return openInBrowser();
  }
  if (!existsSync(join(options.app, 'index.html'))) {
    console.log('\n  First start: preparing the app. This takes a few seconds.');
    await build({ logLevel: 'warn', build: { outDir: options.app, emptyOutDir: true } });
  }
  try {
    await preview({ logLevel: 'warn', build: { outDir: options.app }, preview: { port: Number(options.port) } });
  } catch (error) {
    if (String(error).includes('already in use')) return addressTaken();
    throw error;
  }
  console.log(`\n  ${NAME} is running at ${address}`);
  console.log('  Keep this window open while you play. To stop the app, close this window.\n');
  openInBrowser();
}

await start();
