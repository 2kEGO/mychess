import { test as base, expect, type Locator, type Page } from '@playwright/test';

interface Quiet {
  /** Says that this problem is meant to happen in this test. */
  allow(problem: RegExp): void;
}

/** After a download, Edge opens its own list of downloads. To the tests, that is one more page in the browser. */
const isOfEdge = (url: string) => url.startsWith('edge://');

/** Every browser test also fails when the app logs a problem in any tab, or contacts anything outside this PC. */
export const test = base.extend<{ quiet: Quiet }>({
  quiet: [
    async ({ context, baseURL }, use) => {
      const problems: string[] = [];
      const allowed: RegExp[] = [];
      context.on('weberror', (error) => problems.push(`error: ${error.error().message}`));
      context.on('console', (message) => {
        const isProblem = message.type() === 'error' || message.type() === 'warning';
        if (isProblem && !isOfEdge(message.location().url)) problems.push(`console: ${message.text()}`);
      });
      context.on('request', (request) => {
        const url = request.url();
        const isInside = url.startsWith(`${baseURL}/`) || /^(data|blob):/.test(url) || isOfEdge(url);
        if (!isInside) problems.push(`outside request: ${url}`);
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

/** The visible texts of these elements that do not fit on one line. */
export function brokenLines(texts: Locator): Promise<(string | null)[]> {
  return texts.evaluateAll((all) =>
    all.flatMap((element) => {
      const lines = new Set<number>();
      const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      while (texts.nextNode()) {
        if (!texts.currentNode.parentElement?.checkVisibility() || texts.currentNode.parentElement.matches('.vh'))
          continue;
        const range = document.createRange();
        range.selectNodeContents(texts.currentNode);
        for (const { bottom } of range.getClientRects()) lines.add(Math.round(bottom));
      }
      return lines.size > 1 ? element.textContent : [];
    }),
  );
}

/** How far the page can scroll, in pixels: [sideways, down]. */
export function overflow(page: Page): Promise<number[]> {
  return page.evaluate(() => {
    const { scrollWidth, clientWidth, scrollHeight, clientHeight } = document.documentElement;
    return [scrollWidth - clientWidth, scrollHeight - clientHeight];
  });
}
