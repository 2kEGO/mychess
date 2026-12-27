import { test as base, expect, type Page } from '@playwright/test';

/** Every browser test also fails when the app logs a problem or contacts anything outside this PC. */
export const test = base.extend<{ quiet: undefined }>({
  quiet: [
    async ({ context, page, baseURL }, use) => {
      const problems: string[] = [];
      page.on('pageerror', (error) => problems.push(`error: ${error.message}`));
      page.on('console', (message) => {
        if (message.type() === 'error' || message.type() === 'warning') problems.push(`console: ${message.text()}`);
      });
      context.on('request', (request) => {
        const url = request.url();
        if (!url.startsWith(`${baseURL}/`) && !/^(data|blob):/.test(url)) problems.push(`outside request: ${url}`);
      });
      await use(undefined);
      expect(problems, 'errors, warnings and outside requests').toEqual([]);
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
