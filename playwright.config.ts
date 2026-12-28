import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from '@playwright/test';

// The tests build and serve their own copy, so the app you play on (port 4820) is never touched.
// Runs can go side by side when each one gets its own TEST_PORT. Without --bypass-lock, Vite would allow only one.
const port = Number(process.env.TEST_PORT ?? 4822);
const cache = `node_modules/.cache/mychess/${port}`;
const app = `${cache}/app`;
const vite = `"${process.execPath}" node_modules/vite/bin/vite.js`;

// Opera GX is the default browser on this PC, so it matters most. Every test run uses a temporary, empty profile.
const opera = join(process.env.LOCALAPPDATA ?? '', 'Programs/Opera GX/opera.exe');

// As in daily use, the browser keeps a page in memory for a while after you leave it. Playwright would turn that off.
const launchOptions = { ignoreDefaultArgs: ['--disable-back-forward-cache'] };

export default defineConfig({
  testDir: 'tests/browser',
  outputDir: `${cache}/results`,
  fullyParallel: true,
  workers: 6,
  reporter: 'list',
  timeout: 15_000,
  expect: { timeout: 4_000 },
  use: { baseURL: `http://localhost:${port}`, viewport: { width: 1920, height: 960 }, actionTimeout: 4_000 },
  projects: [
    ...(existsSync(opera)
      ? [{ name: 'opera', use: { launchOptions: { ...launchOptions, executablePath: opera } } }]
      : []),
    { name: 'chrome', use: { channel: 'chrome', launchOptions } },
    { name: 'edge', use: { channel: 'msedge', launchOptions } },
  ],
  webServer: {
    command: `${vite} build --outDir ${app} --emptyOutDir --logLevel warn --bypass-lock && ${vite} preview --outDir ${app} --port ${port} --bypass-lock`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
  },
});
