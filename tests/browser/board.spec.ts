import type { Page } from '@playwright/test';
import { expect, test } from './helpers/app.ts';
import { background, centre, drag, expectPieces, lift, marked, openGame, square } from './helpers/board.ts';

/** A game in which the white pawn on b7 can take on a8 or go to b8. */
const readyToPromote = 'a4 b5 axb5 a6 bxa6 Bb7 axb7 Nc6';
const picker = (page: Page) => page.getByRole('dialog', { name: 'Choose a piece' });

test.describe('moving a piece', () => {
  test('click the piece, then a marked square', async ({ page }) => {
    await openGame(page);
    await square(page, 'e2').click();
    await expect.poll(() => marked(page)).toEqual(['e3', 'e4']);
    await square(page, 'e4').click();
    await expectPieces(page, 'e4');
    expect(await marked(page)).toEqual([]);
  });

  test('drag the piece to a square', async ({ page }) => {
    await openGame(page);
    await drag(page, 'g1', 'f3');
    await expectPieces(page, 'Nf3');
  });

  test('while a piece is dragged, the squares it can go to are marked', async ({ page }) => {
    await openGame(page);
    await lift(page, 'g1', await centre(page, 'g3'));
    await expect.poll(() => marked(page)).toEqual(['f3', 'h3']);
    await page.mouse.up();
  });

  test('a piece dropped on a wrong square, or beside the board, goes back', async ({ page }) => {
    await openGame(page);
    await drag(page, 'g1', 'g4');
    await expectPieces(page, '');
    await lift(page, 'g1', { x: 5, y: 500 });
    await page.mouse.up();
    await expectPieces(page, '');
  });

  test('clicking another piece of the same colour selects that one instead', async ({ page }) => {
    await openGame(page);
    await square(page, 'e2').click();
    await square(page, 'b1').click();
    await expect.poll(() => marked(page)).toEqual(['a3', 'c3']);
  });

  test('clicking the selected piece again, or a square it cannot go to, puts it down', async ({ page }) => {
    await openGame(page);
    for (const elsewhere of ['e2', 'e6', 'e7']) {
      await square(page, 'e2').click();
      await expect.poll(() => marked(page)).toEqual(['e3', 'e4']);
      await square(page, elsewhere).click();
      await expect.poll(() => marked(page)).toEqual([]);
    }
    await expectPieces(page, '');
  });

  test('a click with a slightly moving hand is still a click', async ({ page }) => {
    await openGame(page);
    const { x, y } = await centre(page, 'e2');
    await lift(page, 'e2', { x: x + 3, y: y + 2 });
    await page.mouse.up();
    await expect.poll(() => marked(page)).toEqual(['e3', 'e4']);
  });

  test('the pieces of the side that is not to move stay where they are', async ({ page }) => {
    await openGame(page);
    await square(page, 'e7').click();
    expect(await marked(page)).toEqual([]);
    await drag(page, 'e7', 'e5');
    await expectPieces(page, '');
  });

  test('Escape puts a dragged piece back, also when it is let go on a good square', async ({ page }) => {
    await openGame(page);
    await lift(page, 'e2', await centre(page, 'e4'));
    await page.keyboard.press('Escape');
    await expectPieces(page, '');
    await page.mouse.up();
    await expectPieces(page, '');
    expect(await marked(page)).toEqual([]);
  });

  test('a clicked piece glides to its square, a dragged piece stays where it was let go', async ({ page }) => {
    await openGame(page, '', { next: 'e4 e5' });
    await page.evaluate(() => {
      const root = document.documentElement;
      root.dataset.glides = '0';
      document.addEventListener('transitionrun', ({ target }) => {
        if ((target as Element).matches('[data-piece]')) root.dataset.glides = String(Number(root.dataset.glides) + 1);
      });
    });
    const glides = () => page.evaluate(() => document.documentElement.dataset.glides);
    await square(page, 'e2').click();
    await square(page, 'e4').click();
    await expectPieces(page, 'e4');
    expect(await glides()).toBe('1');
    // The bot has no hand on the board, so its pieces glide too.
    await expectPieces(page, 'e4 e5');
    expect(await glides()).toBe('2');
    await drag(page, 'g1', 'f3');
    await expectPieces(page, 'e4 e5 Nf3');
    expect(await glides()).toBe('2');
  });

  test('works with the keyboard alone', async ({ page }) => {
    await openGame(page);
    const board = page.getByRole('group', { name: 'Chessboard' });
    // The game starts with the focus on the board. The arrow keys walk over the squares.
    await expect(board.getByRole('button', { name: 'e2, white pawn' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect.poll(() => marked(page)).toEqual(['e3', 'e4']);
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    await expectPieces(page, 'e4');
    await expect(board.getByRole('button', { name: 'e4, white pawn' })).toBeFocused();
    // The whole board is one stop for the Tab key.
    await page.keyboard.press('Tab');
    await expect(board.locator(':focus')).toHaveCount(0);
  });
});

test.describe('with a fast hand', () => {
  /** Moves and releases at once. Browsers do this when the hand is still moving at the moment of release. */
  async function throwPiece(page: Page, from: string, to: { x: number; y: number }): Promise<void> {
    await square(page, from).evaluate((element, { x, y }) => {
      const mouse = { bubbles: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', isPrimary: true };
      element.dispatchEvent(new PointerEvent('pointermove', { ...mouse, button: -1, buttons: 1 }));
      element.dispatchEvent(new PointerEvent('pointerup', { ...mouse, button: 0, buttons: 0 }));
    }, to);
    await page.mouse.up();
  }

  test('a piece lands where the mouse was released, even while it was still moving', async ({ page }) => {
    await openGame(page);
    await lift(page, 'd2', await centre(page, 'd3'));
    await throwPiece(page, 'd2', await centre(page, 'd4'));
    await expectPieces(page, 'd4');
  });

  test('a flick is enough to move a piece', async ({ page }) => {
    await openGame(page);
    await lift(page, 'd2', await centre(page, 'd2'));
    await throwPiece(page, 'd2', await centre(page, 'd4'));
    await expectPieces(page, 'd4');
  });

  test('a click that slips a little keeps the piece where it is, selected', async ({ page }) => {
    await openGame(page);
    const { x, y } = await centre(page, 'd2');
    await lift(page, 'd2', { x, y });
    await throwPiece(page, 'd2', { x: x + 8, y });
    await expectPieces(page, '');
    expect(await marked(page)).toEqual(['d3', 'd4']);
  });
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 1024, height: 768 } });

  test('tap the piece, then a marked square', async ({ page }) => {
    await openGame(page);
    await square(page, 'e2').tap();
    await expect.poll(() => marked(page)).toEqual(['e3', 'e4']);
    await square(page, 'e4').tap();
    await expectPieces(page, 'e4');
  });

  test('drag the piece with a finger', async ({ page, context }) => {
    await openGame(page);
    const [from, to] = [await centre(page, 'd2'), await centre(page, 'd4')];
    const finger = await context.newCDPSession(page);
    const touch = (type: string, touchPoints: object[]) =>
      finger.send('Input.dispatchTouchEvent', { type, touchPoints } as never);
    await touch('touchStart', [from]);
    for (const part of [0.1, 0.4, 0.7, 1])
      await touch('touchMove', [{ x: from.x, y: from.y + (to.y - from.y) * part }]);
    await touch('touchEnd', []);
    await expectPieces(page, 'd4');
  });

  test('the list of pieces opens under the finger, and that same tap does not choose one', async ({ page }) => {
    await openGame(page, readyToPromote);
    await square(page, 'b7').tap();
    await square(page, 'a8').tap();
    await expect(picker(page)).toBeVisible();
    await expectPieces(page, readyToPromote);
    await picker(page).getByRole('button', { name: 'Promote to rook' }).tap();
    await expectPieces(page, `${readyToPromote} bxa8=R`);
  });

  test('holding a finger on a piece does not open the menu of the browser', async ({ page }) => {
    await openGame(page);
    const menuOpens = await square(page, 'e2').evaluate((element) =>
      element.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })),
    );
    expect(menuOpens).toBe(false);
  });
});

test.describe('the board shows', () => {
  test('the last move on both of its squares', async ({ page }) => {
    await openGame(page);
    const ordinary = await background(page, 'e2');
    await drag(page, 'e2', 'e4');
    await expectPieces(page, 'e4');
    const last = await background(page, 'e4');
    expect(last).not.toBe(ordinary);
    expect(await background(page, 'e2')).toBe(last);
    expect(await background(page, 'g2')).toBe(ordinary);
  });

  test('the king in check, in colour and in words', async ({ page }) => {
    await openGame(page, 'e4 f5');
    const ordinary = await background(page, 'e8');
    await expect(page.getByText('In check')).toHaveCount(0);
    await drag(page, 'd1', 'h5');
    await expect(page.getByText('In check, thinking')).toBeVisible();
    expect(await background(page, 'e8')).not.toBe(ordinary);
  });

  test('castling with the king and the rook together', async ({ page }) => {
    await openGame(page, 'e4 e5 Nf3 Nc6 Bc4 Bc5');
    await drag(page, 'e1', 'g1');
    await expectPieces(page, 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O');
  });

  test('en passant without the pawn that was taken', async ({ page }) => {
    await openGame(page, 'e4 a6 e5 d5');
    await square(page, 'e5').click();
    await expect.poll(() => marked(page)).toEqual(['d6', 'e6']);
    await square(page, 'd6').click();
    await expectPieces(page, 'e4 a6 e5 d5 exd6');
  });

  test('whose turn it is', async ({ page }) => {
    await openGame(page);
    await expect(page.getByText('Your move')).toBeVisible();
    await drag(page, 'e2', 'e4');
    await expect(page.getByText('Your move')).toHaveCount(0);
  });
});

test.describe('promotion', () => {
  for (const [name, letter] of [
    ['queen', 'Q'],
    ['rook', 'R'],
    ['bishop', 'B'],
    ['knight', 'N'],
  ]) {
    test(`a pawn can become a ${name}`, async ({ page }) => {
      await openGame(page, readyToPromote);
      await square(page, 'b7').click();
      await square(page, 'a8').click();
      await picker(page)
        .getByRole('button', { name: `Promote to ${name}` })
        .click();
      await expectPieces(page, `${readyToPromote} bxa8=${letter}`);
      await expect(picker(page)).toHaveCount(0);
    });
  }

  test('works after dragging the pawn too', async ({ page }) => {
    await openGame(page, readyToPromote);
    await drag(page, 'b7', 'b8');
    await expect(picker(page)).toBeVisible();
    await expectPieces(page, readyToPromote);
    await picker(page).getByRole('button', { name: 'Promote to queen' }).click();
    await expectPieces(page, `${readyToPromote} b8=Q`);
  });

  test('can be cancelled with the X, with Escape, or by clicking beside it', async ({ page }) => {
    await openGame(page, readyToPromote);
    const cancel = [
      () => picker(page).getByRole('button', { name: 'Cancel promotion' }).click(),
      () => page.keyboard.press('Escape'),
      async () => {
        const { x, y } = await centre(page, 'f3');
        await page.mouse.click(x, y);
      },
    ];
    for (const how of cancel) {
      await drag(page, 'b7', 'a8');
      await expect(picker(page)).toBeVisible();
      await how();
      await expect(picker(page)).toHaveCount(0);
      await expectPieces(page, readyToPromote);
    }
  });

  test('with the keyboard, Enter takes the queen and the focus stays on the board', async ({ page }) => {
    await openGame(page, readyToPromote);
    const board = page.getByRole('group', { name: 'Chessboard' });
    await board.getByRole('button', { name: 'b7, white pawn' }).focus();
    for (const key of ['Enter', 'ArrowUp', 'ArrowLeft', 'Enter']) await page.keyboard.press(key);
    await expect(picker(page).getByRole('button', { name: 'Promote to queen' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expectPieces(page, `${readyToPromote} bxa8=Q`);
    await expect(board.getByRole('button', { name: 'a8, white queen' })).toBeFocused();
  });
});

test.describe('the end of a game', () => {
  test('checkmate stops the game and says who won', async ({ page }) => {
    await openGame(page, 'f3 e5 g4 Qh4#');
    await expect(page.getByRole('heading', { name: 'You lost' })).toBeVisible();
    await expect(page.getByText('Checkmate on move 2')).toBeVisible();
    await square(page, 'e2').click();
    expect(await marked(page)).toEqual([]);
  });

  test('a draw says why', async ({ page }) => {
    await openGame(page, 'Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8');
    await expect(page.getByRole('heading', { name: 'Draw' })).toBeVisible();
    await expect(page.getByText('The same position came up three times')).toBeVisible();
  });
});

for (const [name, width, height, least] of [
  ['full HD screen', 1920, 960, 770],
  ['laptop', 1366, 650, 460],
  ['tablet held sideways', 1024, 768, 510],
  ['tablet held upright', 768, 1024, 555],
] as const) {
  test(`the board is large and completely visible on a ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openGame(page);
    const board = page.getByRole('group', { name: 'Chessboard' });
    await expect(board).toBeInViewport({ ratio: 1 });
    const box = await board.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(least);
    expect(box?.height).toBe(box?.width);
  });
}
