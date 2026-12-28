import { test, expect } from '../fixtures';
import { Page } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

let page: Page;
let popupUrl: string;

const TASK_WITH_TEST_CASES = 'https://atcoder.jp/contests/abc298/tasks/abc298_h';

/** Like the "日本語 / English" menu: AtCoder keeps the language for the next pages. */
const openIn = (language: 'ja' | 'en', url: string) => page.goto(`${url}?lang=${language}`);

test.beforeAll(async ({ sharedContext: context, extensionId }) => {
    page = await context.newPage();
    popupUrl = `chrome-extension://${extensionId}/index.html`;
});

test.afterAll(async () => {
    await openIn('en', 'https://atcoder.jp/contests/abc298');
    await page.close();
});

test('Each text has both languages', async () => {
    await page.goto(popupUrl);
    const messages = (await page.evaluate('I18N_MESSAGES')) as Record<string, { en: string; ja: string }>;
    for (const [key, { en, ja }] of Object.entries(messages)) {
        expect(en, key).toBeTruthy();
        expect(ja, key).toBeTruthy();
        expect(ja.match(/\{\d\}/g), key).toEqual(en.match(/\{\d\}/g));
    }
});

test("A task page is in AtCoder's language, then the popup too", async () => {
    const downloadButton = page.locator('#dltc');
    for (const [language, download, settings] of [
        ['ja', /^すべてのテストケースをダウンロード \([\d.]+[KM]?B\)$/, '説明 ↗'],
        ['en', /^Download all test cases \([\d.]+[KM]?B\)$/, 'Explanations ↗'],
    ] as const) {
        await openIn(language, TASK_WITH_TEST_CASES);
        await expect(downloadButton).toHaveText(download);
        await page.goto(popupUrl);
        await page.reload(); // Opening the popup does not change the saved language.
        await expect(page.locator('#open-settings-page')).toHaveText(settings);
        await expect(page.locator(`html:lang(${language})`)).toBeAttached();
    }
});

// AtCoder shows submissions to logged-in users only: its tables, without the rest of the page.
test('A submission page has our columns in both languages, English by default', async ({ sharedContext: context }) => {
    // A new tab: after AtCoder's pages and the popup in the same one, page.route() sometimes never ends.
    await page.close();
    page = await context.newPage();
    const url = 'https://atcoder.jp/contests/abc298/submissions/60492340';
    for (const [language, caseName, columns] of [
        ['ja', 'ケース名', ['入力', '出力', 'デバッグ']],
        ['en', 'Case Name', ['Input', 'Output', 'Debug']],
        [null, 'Case Name', ['Input', 'Output', 'Debug']],
    ] as const) {
        await page.route(url, (route) =>
            route.fulfill({
                contentType: 'text/html; charset=utf-8',
                body: `<html><head>${language ? `<meta http-equiv="Content-Language" content="${language}">` : ''}</head><body>
                <table class="table"><tr><th></th><td></td></tr><tr><th></th><td><a href="/contests/abc298/tasks/abc298_h">Ex - Sum of Min of Length</a></td></tr></table>
                <table class="table"><thead><tr><th>${caseName}</th><th></th></tr></thead><tbody><tr><td>sample00.txt</td><td>AC</td></tr></tbody></table>
            </body></html>`,
            }),
        );
        await page.goto(url);
        await expect(page.locator('#debug-0')).toBeVisible();
        expect((await page.locator('table').last().locator('th').allTextContents()).slice(-3)).toEqual(columns);
        await page.unroute(url);
    }
});

test("The standings columns are in AtCoder's language", async () => {
    const url = 'https://atcoder.jp/contests/abc298/standings';
    const user = {
        UserScreenName: 'user',
        Rank: 1,
        IsRated: true,
        OldRating: 1000,
        Rating: 1010,
        TaskResults: {},
        TotalResult: { Count: 1, Score: 10000, Elapsed: 0 },
    };
    await page.route(`${url}*`, (route) =>
        route.fulfill({
            contentType: 'text/html; charset=utf-8',
            body: `<html><head><meta http-equiv="Content-Language" content="ja"><script>
                var userScreenName = 'user', contestScreenName = 'abc298', endTime = 0;
                var getServerTime = () => ({ isAfter: () => true });
                var vueStandings = { standings: { StandingsData: [${JSON.stringify(user)}], TaskInfo: [] }, currentStandings: [${JSON.stringify(user)}], contestScreenName: 'abc298', favSet: new Set() };
            </script></head><body><table><thead><tr><th></th></tr></thead><tbody id="standings-tbody"><tr><td>1</td></tr><tr><td></td></tr><tr><td></td></tr></tbody></table></body></html>`,
        }),
    );
    await page.route('https://atcoder.jp/contests/abc298/results/json', (route) =>
        route.fulfill({
            json: [
                {
                    UserScreenName: 'user',
                    IsRated: true,
                    Place: 1,
                    Performance: 1100,
                    OldRating: 1000,
                    NewRating: 1010,
                    Competitions: 10,
                },
            ],
        }),
    );
    await page.goto(url);
    const headers = page.locator('thead th.ext-added');
    await expect(headers).toHaveCount(3);
    expect(await headers.evaluateAll((headers) => headers.map((header) => (header as HTMLElement).title))).toEqual([
        'パフォーマンス',
        '差分',
        '色の変化',
    ]);
    await page.unrouteAll();
});
