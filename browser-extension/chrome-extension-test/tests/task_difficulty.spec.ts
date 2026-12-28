import { test, expect } from '../fixtures';
import type { Page } from '@playwright/test';
import { VirtualContestMock } from './helpers/virtual_contest';

declare const chrome: any;

let page: Page;
let settingsUrl: string;

// Each test opens its own tab, and leaves the default settings: they can run in any order.
test.beforeEach(async ({ sharedContext, extensionId }) => {
    settingsUrl = `chrome-extension://${extensionId}/settings.html`;
    page = await sharedContext.newPage();
    await page.goto(settingsUrl);
    await page.locator('#showTaskDifficulty').setChecked(true);
});

test.afterEach(async () => {
    await page.goto(settingsUrl);
    await page.evaluate(() => chrome.storage.local.remove('user_settings'));
    await page.close();
});

test('A task name has the color of its difficulty on each page that shows it', async () => {
    // ABC042's D is ARC058's B, and the print page only shows the letter.
    for (const path of ['tasks', 'tasks/arc058_b', 'tasks_print']) {
        await page.goto(`https://atcoder.jp/contests/abc042/${path}`);
        await expect(page.locator('#main-container .user-blue', { hasText: 'Iroha and a Grid' })).toBeVisible();
    }

    // Nobody solved AGC081's F in the contest.
    await page.goto('https://atcoder.jp/contests/agc081/tasks');
    await expect(
        page.locator('#main-container .ext-unsolved-task', { hasText: 'Height of Cartesian Tree' }),
    ).toBeVisible();
});

test('The colors are hidden during a virtual contest, unless the user turns that off', async ({ sharedContext }) => {
    const coloredNames = page.locator('#main-container tbody a[class*="user-"]');
    const virtual = new VirtualContestMock(sharedContext, 'abc489');
    await virtual.start();
    try {
        await page.goto(virtual.tasksUrl);
        await expect(coloredNames).not.toHaveCount(0);

        virtual.reset();
        virtual.minutesSinceVirtualStart = 35;
        await page.goto(virtual.tasksUrl);
        await expect(page.locator('#fixed-server-timer')).toContainText('Remaining Time');
        await expect(coloredNames).toHaveCount(0);

        await page.goto(settingsUrl);
        await page.locator('#hideTaskDifficultyInVirtual').setChecked(false);
        await page.goto(virtual.tasksUrl);
        await expect(coloredNames).not.toHaveCount(0);
    } finally {
        await virtual.stop();
    }
});
