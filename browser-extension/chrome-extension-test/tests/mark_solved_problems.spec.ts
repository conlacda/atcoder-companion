import { test, expect } from '../fixtures';
import { Page, Locator } from '@playwright/test';

// chromium.launch PersistentContext prevents you from using multiple pages, so do not use parallel mode.
// The parallel mode opens each tab for each test, and the context will be closed after one test.
test.describe.configure({ mode: 'serial' });

let page: Page;

test.beforeAll(async ({ sharedContext: context }) => {
    page = await context.newPage();
});

test.afterAll(async () => {
    await page.close();
});

test('Test status of a participated contest', async () => {
    // Test the status column is added
    await page.goto('https://atcoder.jp/contests/abc292/tasks');
    await expect(page.locator('table').nth(0)).toContainText('Status');

    // Test status of columns
    const tbody: Locator = page.locator('table').locator('tbody');
    await expect(tbody.locator('tr').nth(0).locator('td').nth(0)).toHaveText('AC');
    await expect(tbody.locator('tr').nth(1).locator('td').nth(0)).toHaveText('AC');
    await expect(tbody.locator('tr').nth(2).locator('td').nth(0)).toHaveText('WA');
    await expect(tbody.locator('tr').nth(3).locator('td').nth(0)).toHaveText('AC');
    await expect(tbody.locator('tr').nth(4).locator('td').nth(0)).toHaveText('AC');
    await expect(tbody.locator('tr').nth(5).locator('td').nth(0)).toHaveText('');
    await expect(tbody.locator('tr').nth(6).locator('td').nth(0)).toHaveText('');
    await expect(tbody.locator('tr').nth(7).locator('td').nth(0)).toHaveText('AC');
});

test('Test status of an un-participated contest', async () => {
    await page.goto('https://atcoder.jp/contests/abc100/tasks');
    await expect(page.locator('table').nth(0)).not.toContainText('Status');
});

test("Click on the status badge to move to the page that contains the user's submissions", async () => {
    await page.goto('https://atcoder.jp/contests/abc292/tasks');
    // Check click on the second td tag
    const secondTd = page.locator('table').locator('tbody').locator('tr').nth(1).locator('td').first();
    await expect(secondTd).toHaveText('AC');
    await secondTd.click();
    await page.waitForURL('https://atcoder.jp/contests/abc292/submissions/me?f.Task=abc292_b');
    const trs = page.locator('table').locator('tbody').locator('tr');
    const len = await trs.count();
    for (let i = 0; i < len; i++) {
        const tr = trs.nth(i);
        await expect(tr.locator('td').nth(1)).toHaveText('B - Yellow and Red Card');
    }
});

/** AtCoder's list of the user's submissions, the newest first. Until its result, and for CE, a submission has 2 cells less. */
const mockSubmissions = (contest: string, submissions: [string, string][]) =>
    page.route(`https://atcoder.jp/contests/${contest}/submissions/me?*`, (route) =>
        route.fulfill({
            contentType: 'text/html; charset=utf-8',
            body: `<html><body><ul class="pagination"><li class="disabled"><a>Next &gt;</a></li></ul><table><thead><tr><th>Submission Time</th></tr></thead><tbody>${submissions
                .map(
                    ([task, status], i) => `<tr>
        <td><time>2024-05-07 22:27:${59 - i}</time></td><td><a href="/contests/${contest}/tasks/${contest}_${task.toLowerCase()}">${task} - Name</a></td>
        <td><a href="/users/user">user</a> <a href="/contests/${contest}/submissions?f.User=user"><span></span></a></td><td>C++</td><td>100</td><td>607 Byte</td>
        ${/^(CE|WJ|\d+\/\d+)$/.test(status) ? `<td colspan="3"><span>${status}</span></td>` : `<td><span>${status}</span></td><td>1 ms</td><td>3888 KiB</td>`}
        <td><a href="/contests/${contest}/submissions/${100 - i}">Detail</a></td></tr>`,
                )
                .join('')}</tbody></table></body></html>`,
        }),
    );

test('Each task shows its best status, and is updated until the judge ends', async () => {
    // The shared browser profile keeps the extension's submission cache between test runs.
    const contest = `mock-submission-status-${crypto.randomUUID()}`;
    const tasksUrl = `https://atcoder.jp/contests/${contest}/tasks`;
    await page.route(tasksUrl, (route) =>
        route.fulfill({
            contentType: 'text/html; charset=utf-8',
            body: `<html><body><table><thead><tr><th></th><th>Task Name</th></tr></thead><tbody>${[
                'A',
                'B',
                'C',
                'D',
                'E',
            ]
                .map(
                    (task) => `<tr>
            <td><a href="/contests/${contest}/tasks/${contest}_${task.toLowerCase()}">${task}</a></td><td>Name</td></tr>`,
                )
                .join('')}</tbody></table></body></html>`,
        }),
    );
    const statuses = page.locator('tbody td.ext-added');

    await mockSubmissions(contest, [
        ['D', '3/10'],
        ['C', 'WJ'],
        ['C', 'WA'],
        ['B', 'CE'],
        ['A', 'WA'],
        ['A', 'AC'],
    ]);
    await page.goto(tasksUrl);
    await expect(statuses).toHaveText(['AC', 'CE', 'WJ', '3/10', '']);
    await expect(page.locator('thead th').first()).toHaveText('Status');

    await mockSubmissions(contest, [
        ['D', 'RE'],
        ['C', 'AC'],
        ['C', 'WA'],
        ['B', 'CE'],
        ['A', 'WA'],
        ['A', 'AC'],
    ]);
    await expect(statuses).toHaveText(['AC', 'CE', 'AC', 'RE', ''], { timeout: 10_000 });
    await expect(page.locator('thead th')).toHaveCount(3);
    await page.unrouteAll();
});

/*
 * TODO:
 *  Test cases:
 *   WJ, JD are not persistent on local storage (be discarded before storing into persistent storage)
 *   First submission runs slow at time 1, second submission is executed later, but finish sooner, so the last_update should be the first submission's time.
 * */
