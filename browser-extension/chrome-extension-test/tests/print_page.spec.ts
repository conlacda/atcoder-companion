import { test, expect } from '../fixtures';
import type { Page } from '@playwright/test';

declare const chrome: any;

let page: Page;
let settingsUrl: string;
const printPageUrl = 'https://atcoder.jp/contests/abc042/tasks_print';

// Each test opens its own tab, and leaves the default settings: they can run in any order.
test.beforeEach(async ({ sharedContext, extensionId }) => {
    settingsUrl = `chrome-extension://${extensionId}/settings.html`;
    page = await sharedContext.newPage();
});

test.afterEach(async () => {
    await page.goto(settingsUrl);
    await page.evaluate(() => chrome.storage.local.remove('user_settings'));
    await page.close();
});

test('The links to the tasks stay on screen, and go from any task to any other', async () => {
    await page.goto(printPageUrl);
    const linkBar = page.locator('.ext-jump-links');
    for (const letter of ['D', 'B']) {
        await linkBar.getByText(letter, { exact: true }).click();
        await expect(page.locator('#main-container span.h2', { hasText: `${letter} - ` })).toBeInViewport();
        await expect(linkBar).toBeInViewport();
    }
});

test('A print-page link opened in a fresh tab scrolls to its task', async () => {
    await page.goto(`${printPageUrl}#task-D`);
    await expect(page.locator('#task-D')).toBeInViewport();
});

test('Each task has a Submit button, when the setting is on', async () => {
    await page.goto(settingsUrl);
    await page.locator('#showSubmitBtnsInTaskPrint').setChecked(true);
    await page.goto(printPageUrl);
    // ABC042's C and D are ARC058's A and B, and the print page only shows the letter.
    for (const [letter, task] of [
        ['A', 'abc042_a'],
        ['D', 'arc058_b'],
    ]) {
        const statement = page.locator('#main-container div', {
            has: page.locator(':scope > span.h2', { hasText: `${letter} - ` }),
        });
        await expect(statement.locator('a.ext-submit')).toHaveAttribute('href', new RegExp(`taskScreenName=${task}$`));
    }
});

test('The print page supports a trailing slash with and without a language parameter', async () => {
    await page.goto(settingsUrl);
    await page.locator('#showSubmitBtnsInTaskPrint').setChecked(true);
    for (const suffix of ['/', '/?lang=en']) {
        await page.goto(printPageUrl + suffix);
        await expect(page.locator('.ext-jump-links')).toBeVisible();
        await expect(page.locator('.btn-copy').first()).toBeVisible();
        await expect(page.locator('.ext-submit')).toHaveCount(4);
    }
});
