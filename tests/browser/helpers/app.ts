import { test as base, expect, type Page } from '@playwright/test';

interface Quiet {
  /** Says that this problem is meant to happen in this test. */
  allow(problem: RegExp): void;
}

/** Every browser test also fails when the app logs a problem in any tab, or contacts anything outside this PC. */
export const test = base.extend<{ quiet: Quiet }>({
  quiet: [
    async ({ context, baseURL }, use) => {
      const problems: string[] = [];
      const allowed: RegExp[] = [];
      context.on('weberror', (error) => problems.push(`error: ${error.error().message}`));
      context.on('console', (message) => {
        if (message.type() === 'error' || message.type() === 'warning') problems.push(`console: ${message.text()}`);
      });
      context.on('request', (request) => {
        const url = request.url();
        if (!url.startsWith(`${baseURL}/`) && !/^(data|blob):/.test(url)) problems.push(`outside request: ${url}`);
      });
      await use({ allow: (problem) => allowed.push(problem) });
      const unexpected = problems.filter((problem) => !allowed.some((pattern) => pattern.test(problem)));
      expect(unexpected, 'errors, warnings and outside requests').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** How bright the page background is drawn: 0 is black, 1 is white. */
export function brightness(page: Page): Promise<number> {
  return page.evaluate(() => {
    const canvas = document.createElement('canvas').getContext('2d');
    if (!canvas) throw new Error('no canvas');
    canvas.fillStyle = getComputedStyle(document.body).backgroundColor;
    canvas.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0] = canvas.getImageData(0, 0, 1, 1).data;
    return (r + g + b) / 3 / 255;
  });
}

/** How far the page can scroll, in pixels: [sideways, down]. */
export function overflow(page: Page): Promise<number[]> {
  return page.evaluate(() => {
    const { scrollWidth, clientWidth, scrollHeight, clientHeight } = document.documentElement;
    return [scrollWidth - clientWidth, scrollHeight - clientHeight];
  });
}
