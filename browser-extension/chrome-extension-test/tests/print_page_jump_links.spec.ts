import { test, expect } from '../fixtures';
import { Page } from "@playwright/test";

require('dotenv').config({ path: './.env' });

test.describe.configure({ mode: 'serial' });

let page: Page;

test.beforeAll(async ({ sharedContext: context }) => {
    page = await context.newPage();
    await page.goto('https://atcoder.jp/contests/abc489/tasks_print');
});

test.afterAll(async () => {
    await page.close();
});

test('The links jump to each task, and Back returns to the previous place', async () => {
    const links = page.locator('.ext-jump-links a');
    await expect(links).toHaveText(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
    await expect(links.nth(4)).toHaveAttribute('title', 'E - Two Santas');

    for (const index of [4, 6, 1]) {
        await page.evaluate(() => scrollTo(0, 0));
        await links.nth(index).click();
        const title = page.locator('#main-container span.h2').nth(index);
        await expect(title).toBeInViewport();
        // Not behind AtCoder's fixed header.
        const header = (await page.locator('.navbar-fixed-top').first().boundingBox())!;
        expect((await title.boundingBox())!.y).toBeGreaterThanOrEqual(header.y + header.height);
        await page.goBack();
        await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(50);
    }
});

// The "日本語 / English" menu adds ?lang= to the URL. English last: AtCoder keeps the language.
test('The links and the copy buttons are there after changing the language', async () => {
    for (const language of ['ja', 'en']) {
        await page.goto(`https://atcoder.jp/contests/abc489/tasks_print?lang=${language}`);
        await expect(page.locator('.ext-jump-links a')).toHaveCount(7);
        await expect(page.locator('h3 > .btn-copy.ml-1').first()).toBeVisible();
    }
});

test('The links are not on paper', async () => {
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.ext-jump-links')).toBeHidden();
    await page.emulateMedia({ media: null });
});
