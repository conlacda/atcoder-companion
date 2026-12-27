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

test.afterAll(async () => {
    await page.close();
});

test('A task page has the button that downloads the test cases', async () => {
    await page.goto('https://atcoder.jp/contests/abc044/tasks/abc044_a');
    await expect(page.locator('#dltc')).toHaveText(/^Download all test cases \([\d.]+[KM]?B\)$/);
});

test('A submission page has working copy and debug icons', async () => {
    await page.goto('https://atcoder.jp/contests/abc298/submissions/60492340');
    await expect(page.locator('th', { hasText: /^(Input|Output|Debug)$/ })).toHaveCount(3);

    await page.locator('#copy-in-0').click();
    await expect(page.locator('#copied-in-0')).toBeVisible();
    await expect(page.locator('#copy-in-0')).toBeVisible();
    await expect(page.locator('#copied-in-0')).toBeHidden();

    await page.locator('#debug-0').click();
    await page.waitForURL('https://atcoder.jp/contests/abc298/custom_test?submissionId=60492340&testcase=sample00&problem=Ex');
});

test('The standings have the performance, the rating change and the new rating', async () => {
    await page.goto('https://atcoder.jp/contests/ahc030/standings');
    await expect(page.locator('thead th.ext-added')).toHaveCount(3);
    await expect(page.locator('#standings-tbody tr').first().locator('td.ext-added')).toHaveText([/^\d+$/, /^[+-]\d+$/, /^\d+[↗↘]\d+$/]);
});
