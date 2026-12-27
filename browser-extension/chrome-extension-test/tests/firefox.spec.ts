/**
 * In Firefox only: the pages whose own tests need the settings page or Chromium's debugger. Here, the
 * settings keep their default values. Playwright does not see the files downloaded by the extension.
 */
import { test, expect } from '../fixtures';
import { Page } from "@playwright/test";

test.describe.configure({ mode: 'serial' });

let page: Page;

test.beforeAll(async ({ sharedContext: context }) => {
    page = await context.newPage();
});

test.afterEach(async () => {
    await page.unrouteAll();
});

test.afterAll(async () => {
    await page.close();
});

test('A task page has the button that downloads the test cases', async () => {
    await page.goto('https://atcoder.jp/contests/abc044/tasks/abc044_a');
    await expect(page.locator('#dltc')).toHaveText(/^Download all test cases \([\d.]+[KM]?B\)$/);
});

test('A submission page has working copy and debug icons', async () => {
    const submission = 'https://atcoder.jp/contests/abc298/submissions/60492340';
    const customTest = 'https://atcoder.jp/contests/abc298/custom_test?submissionId=60492340&testcase=sample00&problem=Ex';
    await page.route(submission, route => route.fulfill({
        contentType: 'text/html',
        body: `<table class="table"><tr><th></th><td></td></tr>
            <tr><th></th><td><a href="/contests/abc298/tasks/abc298_h">Ex - Sum of Min of Length</a></td></tr></table>
            <table class="table"><thead><tr><th>Case Name</th></tr></thead>
            <tbody><tr><td>sample00.txt</td></tr></tbody></table>`,
    }));
    await page.route(url => url.href === customTest, route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
    await page.goto(submission);
    await expect(page.locator('th', { hasText: /^(Input|Output|Debug)$/ })).toHaveCount(3);

    await page.locator('#copy-in-0').click();
    await expect(page.locator('#copied-in-0')).toBeVisible();
    await expect(page.locator('#copy-in-0')).toBeVisible();
    await expect(page.locator('#copied-in-0')).toBeHidden();

    await page.locator('#debug-0').click();
    await page.waitForURL(customTest);
});

test('The standings have the performance, the rating change and the new rating', async () => {
    const contest = 'https://atcoder.jp/contests/ahc030';
    const user = { UserScreenName: 'user', IsRated: true, Rank: 1, Performance: 1700, OldRating: 1500, NewRating: 1600 };
    await page.route(`${contest}/standings`, route => route.fulfill({
        contentType: 'text/html',
        body: `<script>
            var isHeuristic = true, endTime = 0, getServerTime = () => ({ isAfter: () => true });
            var rows = [${JSON.stringify(user)}];
            var vueStandings = { standings: { StandingsData: rows }, currentStandings: rows, contestScreenName: 'ahc030' };
            </script><table><thead><tr><th>Rank</th></tr></thead>
            <tbody id="standings-tbody"><tr><td>1</td></tr><tr><td></td></tr><tr><td></td></tr></tbody></table>`,
    }));
    await page.route(`${contest}/results/json`, route => route.fulfill({ json: [user] }));
    await page.goto(`${contest}/standings`);
    await expect(page.locator('thead th.ext-added')).toHaveCount(3);
    await expect(page.locator('#standings-tbody tr').first().locator('td.ext-added')).toHaveText([/^\d+$/, /^[+-]\d+$/, /^\d+[↗↘]\d+$/]);
});
