import { test, expect } from '../fixtures';
import { Page } from "@playwright/test";

require('dotenv').config({ path: './.env' });

test.describe.configure({ mode: 'serial' });

let page: Page;
const PRINT_PAGE = 'https://atcoder.jp/contests/abc042/tasks_print';

const submissionRow = (letter: string, task: string, status: string, time: string) => `<tr>
    <td>2026-01-01 ${time}</td><td><a href="/contests/abc042/tasks/${task}">${letter} - Name</a></td><td>user</td><td>C++</td><td>0</td><td>1 Byte</td>
    <td>${status}</td>${/^(WJ|CE|\d)/.test(status) ? '' : '<td>1 ms</td><td>1 KB</td>'}<td><a href="/contests/abc042/submissions/1">Detail</a></td></tr>`;

/** AtCoder shows submissions and "Submit" to logged-in users only: both pages are answered here. */
const mock = async (canSubmit: boolean, submissions: () => string) => {
    // C and D are ARC058's A and B.
    const tasks = [['A', 'abc042_a'], ['B', 'abc042_b'], ['C', 'arc058_a'], ['D', 'arc058_b']];
    await page.route('https://atcoder.jp/contests/abc042/tasks', route => route.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: `<div id="main-container"><table><tbody>${tasks.map(([letter, task]) => `<tr>
            <td><a href="/contests/abc042/tasks/${task}">${letter}</a></td><td><a href="/contests/abc042/tasks/${task}">Name</a></td>
            <td>${canSubmit ? `<a href="/contests/abc042/submit?taskScreenName=${task}">Submit</a>` : ''}</td></tr>`).join('')}</tbody></table></div>`,
    }));
    await page.route('https://atcoder.jp/contests/abc042/submissions/me*', route => route.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: `<ul><li class="disabled"><a>Next &gt;</a></li></ul><table><tbody>${submissions()}</tbody></table>`,
    }));
};

const title = (letter: string) => page.locator('#main-container span.h2').filter({ hasText: new RegExp(`^${letter} - `) }).locator('..');

test.beforeAll(async ({ sharedContext: context }) => {
    page = await context.newPage();
});

test.afterEach(async () => {
    await page.unrouteAll();
});

test.afterAll(async () => {
    await page.close();
});

test('The titles have the statuses and AtCoder\'s Submit links', async () => {
    await mock(true, () => submissionRow('A', 'abc042_a', 'AC', '10:00:00') + submissionRow('C', 'arc058_a', 'WA', '09:00:00'));
    await page.goto(PRINT_PAGE);
    await expect(page.locator('.ext-status')).toHaveCount(2);
    await expect(title('A').locator('.ext-status')).toHaveText('AC');
    await expect(title('C').locator('.ext-status')).toHaveText('WA');
    await expect(title('C').locator('.ext-status')).toHaveAttribute('href', '/contests/abc042/submissions/me?f.Task=arc058_a');
    expect(await page.locator('.ext-submit').evaluateAll(links => links.map(link => link.getAttribute('href')))).toEqual(
        ['abc042_a', 'abc042_b', 'arc058_a', 'arc058_b'].map(task => `/contests/abc042/submit?taskScreenName=${task}`));

    // Not on paper.
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.ext-status').first()).toBeHidden();
    await expect(page.locator('.ext-submit').first()).toBeHidden();
    await page.emulateMedia({ media: null });
});

test('The status changes when the judge ends', async () => {
    let status = '3/20';
    await mock(true, () => submissionRow('B', 'abc042_b', status, '11:00:00'));
    await page.goto(PRINT_PAGE);
    await expect(title('B').locator('.ext-status')).toHaveText('3/20');
    status = 'AC';
    await expect(title('B').locator('.ext-status')).toHaveText('AC', { timeout: 8_000 });
    await expect(page.locator('.ext-submit')).toHaveCount(4);
});

test('No Submit links when AtCoder has none', async () => {
    await mock(false, () => submissionRow('A', 'abc042_a', 'AC', '10:00:00'));
    await page.goto(PRINT_PAGE);
    await expect(title('A').locator('.ext-status')).toHaveText('AC');
    await expect(page.locator('.ext-submit')).toHaveCount(0);
});
