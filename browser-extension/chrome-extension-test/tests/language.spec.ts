import { test, expect } from '../fixtures';
import { Page } from '@playwright/test';

let page: Page;
let popupUrl: string;

const TASK_WITH_TEST_CASES = 'https://atcoder.jp/contests/abc298/tasks/abc298_h';
const SUBMISSION = 'https://atcoder.jp/contests/abc298/submissions/60492340';

/** Like the "日本語 / English" menu: AtCoder keeps the language for the next pages. */
const openIn = (language: 'ja' | 'en', url: string) => page.goto(`${url}?lang=${language}`);

/** The headers of the last 3 columns of the test case results. */
const lastColumns = async () => (await page.locator('table').last().locator('th').allTextContents()).slice(-3);

test.beforeAll(async ({ extensionId }) => {
    popupUrl = `chrome-extension://${extensionId}/index.html`;
});

// Each test opens its own tab, and leaves AtCoder in English: they can run in any order.
test.afterEach(async () => {
    await openIn('en', 'https://atcoder.jp/contests/abc298');
    await page.close();
});

test('Each text has both languages', async ({ sharedContext: context }) => {
    page = await context.newPage();
    await page.goto(popupUrl);
    const messages = (await page.evaluate('I18N_MESSAGES')) as Record<string, { en: string; ja: string }>;
    for (const [key, { en, ja }] of Object.entries(messages)) {
        expect(en, key).toBeTruthy();
        expect(ja, key).toBeTruthy();
        expect(ja.match(/\{\d\}/g), key).toEqual(en.match(/\{\d\}/g));
    }
});

test("A task page is in AtCoder's language, then the popup too", async ({ sharedContext: context }) => {
    page = await context.newPage();
    const downloadButton = page.locator('#dltc');
    for (const [language, download, settings] of [
        ['ja', 'すべてのテストケースをダウンロード', '説明'],
        ['en', 'Download all test cases', 'Explanations'],
    ] as const) {
        await openIn(language, TASK_WITH_TEST_CASES);
        await expect(downloadButton).toContainText(download);
        await page.goto(popupUrl);
        await page.reload(); // Opening the popup does not change the saved language.
        await expect(page.locator('#open-settings-page')).toContainText(settings);
        await expect(page.locator(`html:lang(${language})`)).toBeAttached();
    }
});

test('A submission page has our columns in both languages', async ({ sharedContext: context }) => {
    page = await context.newPage();
    for (const [language, columns] of [
        ['ja', ['入力', '出力', 'デバッグ']],
        ['en', ['Input', 'Output', 'Debug']],
    ] as const) {
        await openIn(language, SUBMISSION);
        await expect(page.locator('#debug-0')).toBeVisible();
        expect(await lastColumns()).toEqual(columns);
    }
});

test('Our texts are in English by default, on a page without a language', async ({ sharedContext: context }) => {
    page = await context.newPage();
    // AtCoder's page in Japanese, without its language tag.
    await page.route(`${SUBMISSION}*`, async (route) => {
        const response = await route.fetch();
        const html = await response.text();
        const body = html.replace(/<meta http-equiv="Content-Language"[^>]*>/i, '');
        await route.fulfill({ response, body });
    });
    await openIn('ja', SUBMISSION);
    await expect(page.locator('meta[http-equiv="Content-Language"]')).toHaveCount(0);
    await expect(page.locator('#debug-0')).toBeVisible();
    expect(await lastColumns()).toEqual(['Input', 'Output', 'Debug']);
});

test("The standings columns are in AtCoder's language", async ({ sharedContext: context }) => {
    page = await context.newPage();
    const headers = page.locator('thead th.ext-added');
    for (const [language, titles] of [
        ['ja', ['パフォーマンス', '差分', '色の変化']],
        ['en', ['Performance', 'Diff', 'Color change']],
    ] as const) {
        await openIn(language, 'https://atcoder.jp/contests/abc298/standings');
        await expect(headers).toHaveCount(3, { timeout: 15_000 });
        expect(await headers.evaluateAll((headers) => headers.map((header) => (header as HTMLElement).title))).toEqual(
            titles,
        );
    }
});
