import { test, expect } from '../fixtures';
import { Page } from "@playwright/test";

require('dotenv').config({ path: './.env' });

// chromium.launch PersistentContext prevents you from using multiple pages, so do not use parallel mode.
// The parallel mode opens each tab for each test, and the context will be closed after one test.
test.describe.configure({ mode: 'serial' });

let page: Page;
let _extensionId: string;
let originalSetting: boolean;
let originalHideInVirtual: boolean;

/** The requests for ABC489's difficulties, answered with these: C has none. */
let requests = 0;
let published = true;
const CACHE_KEY = 'task-difficulty:abc489';
const DIFFICULTIES = { abc489_a: -2132, abc489_b: 799, abc489_d: 821, abc489_e: 1474, abc489_f: 2707, abc489_g: 3404 };
const COLORS = ['user-gray', 'user-brown', '', 'user-green', 'user-cyan', 'user-orange', 'user-red'];

const saveSetting = async (on: boolean, hideInVirtual = true) => {
    await page.goto(`chrome-extension://${_extensionId}/index.html`);
    // The second option can only be changed when the first one is on.
    await page.locator('#show-task-difficulty').setChecked(true);
    await page.locator('#hide-task-difficulty-in-virtual').setChecked(hideInVirtual);
    await page.locator('#show-task-difficulty').setChecked(on);
};

/** Remove the saved difficulties, or change their age. */
const changeCache = async (ageInHours?: number) => {
    await page.goto('https://atcoder.jp/contests/');
    await page.evaluate(({ key, ageInHours }) => {
        if (ageInHours === undefined)
            localStorage.removeItem(key);
        else
            localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), time: Date.now() - ageInHours * 3600_000 }));
    }, { key: CACHE_KEY, ageInHours });
};

const taskNames = () => page.locator('#main-container table tbody a[href*="/tasks/abc489_"]:not(.no-break a)');

test.beforeAll(async ({ sharedContext: context, extensionId }) => {
    page = await context.newPage();
    _extensionId = extensionId;
    await page.goto(`chrome-extension://${_extensionId}/index.html`);
    originalSetting = await page.locator('#show-task-difficulty').isChecked();
    originalHideInVirtual = await page.locator('#hide-task-difficulty-in-virtual').isChecked();
    await page.route('https://raw.githubusercontent.com/**/task_difficulties/abc/abc489.json', route => {
        requests++;
        return route.fulfill({
            status: published ? 200 : 404,
            json: published ? DIFFICULTIES : {},
            headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' },
        });
    });
});

test.beforeEach(async () => {
    await changeCache();
    requests = 0;
    published = true;
});

test.afterAll(async () => {
    await changeCache();
    await saveSetting(originalSetting, originalHideInVirtual);
    await page.close();
});

test('The setting is off by default', async () => {
    await page.goto(`chrome-extension://${_extensionId}/index.html`);
    expect(await page.evaluate('DEFAULT_USER_SETTINGS.showTaskDifficulty')).toEqual(0);
    expect(await page.evaluate('DEFAULT_USER_SETTINGS.hideTaskDifficultyInVirtual')).toEqual(1);
});

test('The virtual contest option needs the colors', async () => {
    const hideInVirtual = page.locator('#hide-task-difficulty-in-virtual');
    await saveSetting(true, false);
    await page.reload();
    await expect(hideInVirtual).toBeEnabled();
    await expect(hideInVirtual).not.toBeChecked();
    await saveSetting(false);
    await page.reload();
    await expect(hideInVirtual).toBeDisabled();
    await expect(hideInVirtual).toBeChecked();
});

test('Do nothing when the setting is off', async () => {
    await saveSetting(false);
    for (const path of ['tasks', 'tasks/abc489_e']) {
        await page.goto(`https://atcoder.jp/contests/abc489/${path}`);
        await page.waitForTimeout(2000);
        await expect(page.locator('#main-container').locator('table a, .h2').and(page.locator('[class*="user-"]'))).toHaveCount(0);
    }
    expect(requests).toEqual(0);
});

test('Color the task names on the task list', async () => {
    await saveSetting(true);
    await page.goto('https://atcoder.jp/contests/abc489/tasks');
    await expect(taskNames()).toHaveCount(COLORS.length);
    await expect(taskNames().first()).toHaveClass('user-gray');
    expect(await taskNames().evaluateAll(links => links.map(link => link.className))).toEqual(COLORS);
});

test('Color the title of a task page, not its buttons', async () => {
    await saveSetting(true);
    await page.goto('https://atcoder.jp/contests/abc489/tasks/abc489_e');
    await expect(page.locator('span.h2')).toHaveCSS('color', 'rgb(0, 192, 192)');
    await expect(page.locator('span.h2 a.btn').first()).toHaveCSS('color', 'rgb(51, 51, 51)');
});

test('Color the titles of the print page', async () => {
    const titles = () => page.locator('#main-container span.h2').evaluateAll(titles => titles.map(title => title.className.replace(/^h2 ?/, '')));
    await saveSetting(true);
    await page.goto('https://atcoder.jp/contests/abc489/tasks_print');
    await expect.poll(titles).toEqual(COLORS);

    // C and D are ARC058's A and B.
    await page.route('https://raw.githubusercontent.com/**/task_difficulties/abc/abc042.json', route => route.fulfill({
        json: { abc042_a: 100, abc042_b: 500, arc058_a: 900, arc058_b: 1700 },
        headers: { 'Access-Control-Allow-Origin': '*' },
    }));
    await page.goto('https://atcoder.jp/contests/abc042/tasks_print');
    await expect.poll(titles).toEqual(['user-gray', 'user-brown', 'user-green', 'user-blue']);
    await page.evaluate(() => localStorage.removeItem('task-difficulty:abc042'));
});

test('Load the difficulties again after 3 days only', async () => {
    const openTasks = async () => {
        await page.goto('https://atcoder.jp/contests/abc489/tasks');
        await expect(taskNames().first()).toHaveClass('user-gray');
    };

    await saveSetting(true);
    await openTasks();
    await page.goto('https://atcoder.jp/contests/abc489/tasks/abc489_e');
    await expect(page.locator('span.h2')).toHaveClass(/user-cyan/);
    await changeCache(71);
    await openTasks();
    expect(requests).toEqual(1);

    await changeCache(73);
    await openTasks();
    expect(requests).toEqual(2);
});

test('Do not cache missing difficulties', async () => {
    await saveSetting(true);
    published = false;
    await page.goto('https://atcoder.jp/contests/abc489/tasks');
    await expect.poll(() => requests).toEqual(1);
    await page.waitForTimeout(500);
    await expect(taskNames().first()).not.toHaveClass(/user-/);

    published = true;
    await page.reload();
    await expect(taskNames().first()).toHaveClass('user-gray');
});

test('Color a task whose ID has capital letters', async () => {
    await saveSetting(true);
    await page.route('https://raw.githubusercontent.com/**/task_difficulties/other/code-festival-2016-quala.json', route => route.fulfill({
        json: { codefestival_2016_qualA_a: 900 },
        headers: { 'Access-Control-Allow-Origin': '*' },
    }));
    await page.goto('https://atcoder.jp/contests/code-festival-2016-quala/tasks/codefestival_2016_qualA_a');
    await expect(page.locator('span.h2')).toHaveClass(/user-green/);
    await page.evaluate(() => localStorage.removeItem('task-difficulty:code-festival-2016-quala'));
});

test('Hide the colors until the end of a virtual participation', async () => {
    await saveSetting(true);
    let minutesAgo: number | undefined;
    let refused = 0;
    // Like AtCoder's page: the times of the contest, then the start of the participation.
    await page.route('https://atcoder.jp/contests/abc489/virtual', route => refused-- > 0 ? route.fulfill({ status: 429 }) : route.fulfill({
        contentType: 'text/html',
        body: `<div id="main-container"><time>2026-12-20 21:00:00+0900</time><time>2026-12-20 22:40:00+0900</time>`
            + (minutesAgo === undefined ? '' : `<time>${new Date(Date.now() - minutesAgo * 60_000 + 9 * 3600_000).toISOString().slice(0, 19).replace('T', ' ')}+0900</time>`)
            + '</div>',
    }));
    // Registered for later, just started, almost over; then over, and not registered.
    for (const [minutes, hidden] of [[-30, true], [1, true], [98, true], [102, false], [undefined, false]] as const) {
        minutesAgo = minutes;
        const checked = page.waitForResponse('https://atcoder.jp/contests/abc489/virtual');
        await page.goto('https://atcoder.jp/contests/abc489/tasks');
        await checked;
        await page.waitForTimeout(500);
        await expect(taskNames().first(), `started ${minutes} minutes ago`).toHaveClass(hidden ? '' : 'user-gray');
    }
    // AtCoder refuses requests that come too fast: ask again.
    refused = 1;
    await page.reload();
    await expect(taskNames().first()).toHaveClass('user-gray');
    expect(refused).toBeLessThan(0);

    // The option is off: show them.
    await saveSetting(true, false);
    minutesAgo = 1;
    await page.goto('https://atcoder.jp/contests/abc489/tasks');
    await expect(taskNames().first()).toHaveClass('user-gray');
    await page.unroute('https://atcoder.jp/contests/abc489/virtual');
});
