import { test, expect } from '../fixtures';
import { Page } from "@playwright/test";

test.describe.configure({ mode: 'serial' });

let page: Page;
let settingsUrl: string;
let originalSettings: string | undefined;
const PRINT_PAGE = 'https://atcoder.jp/contests/abc042/tasks_print';
// C and D are ARC058's A and B.
const TASKS = [['A', 'abc042_a'], ['B', 'abc042_b'], ['C', 'arc058_a'], ['D', 'arc058_b']];

/** AtCoder's task list has "Submit" for logged-in users only: it is answered here. */
const mockTaskList = (canSubmit: boolean) => page.route('https://atcoder.jp/contests/abc042/tasks', route => route.fulfill({
    contentType: 'text/html; charset=utf-8',
    body: `<div id="main-container"><table><tbody>${TASKS.map(([letter, task]) => `<tr>
        <td><a href="/contests/abc042/tasks/${task}">${letter}</a></td><td><a href="/contests/abc042/tasks/${task}">Name</a></td>
        <td>${canSubmit ? `<a href="/contests/abc042/submit?taskScreenName=${task}">Submit</a>` : ''}</td></tr>`).join('')}</tbody></table></div>`,
}));

const saveSettings = async (changes: { showSubmitBtnsInTaskPrint: number; showTaskDifficulty?: number }) => {
    await page.goto(settingsUrl);
    await page.evaluate(async changes => {
        const { user_settings = '{}' } = await chrome.storage.local.get('user_settings');
        const settings = { ...JSON.parse(user_settings), ...changes };
        await chrome.storage.local.set({ user_settings: JSON.stringify(settings) });
    }, changes);
};

test.beforeAll(async ({ sharedContext: context, extensionId }) => {
    page = await context.newPage();
    settingsUrl = `chrome-extension://${extensionId}/settings.html`;
    await page.goto(settingsUrl);
    originalSettings = await page.evaluate(async () => (await chrome.storage.local.get('user_settings')).user_settings);
});

test.beforeEach(async () => {
    await saveSettings({ showSubmitBtnsInTaskPrint: 1, showTaskDifficulty: 0 });
});

test.afterEach(async () => {
    await page.unrouteAll();
});

test.afterAll(async () => {
    await page.goto(settingsUrl);
    await page.evaluate(settings => settings === undefined
        ? chrome.storage.local.remove('user_settings')
        : chrome.storage.local.set({ user_settings: settings }), originalSettings);
    await page.close();
});

test('The setting is off by default, and nothing is added nor asked then', async () => {
    await page.goto(settingsUrl);
    expect(await page.evaluate('DEFAULT_USER_SETTINGS.showSubmitBtnsInTaskPrint')).toEqual(0);

    await saveSettings({ showSubmitBtnsInTaskPrint: 0 });
    let requests = 0;
    await mockTaskList(true);
    page.on('request', request => requests += request.url() === 'https://atcoder.jp/contests/abc042/tasks' ? 1 : 0);
    await page.goto(PRINT_PAGE);
    await page.waitForTimeout(1000);
    await expect(page.locator('.ext-submit')).toHaveCount(0);
    expect(requests).toEqual(0);
});

test('Each task ends with AtCoder\'s Submit link, and nothing else is added', async () => {
    const requests: string[] = [];
    page.on('request', request => requests.push(request.url()));
    await mockTaskList(true);
    await page.goto(PRINT_PAGE);
    const links = page.locator('#main-container div:has(> span.h2) > a.ext-submit:last-child');
    await expect(links).toHaveText(['Submit', 'Submit', 'Submit', 'Submit']);
    expect(await links.evaluateAll(links => links.map(link => link.getAttribute('href')))).toEqual(
        TASKS.map(([, task]) => `/contests/abc042/submit?taskScreenName=${task}`));
    await expect(page.locator('#main-container .label')).toHaveCount(0);
    expect(requests.filter(url => url.includes('/submissions/'))).toEqual([]);

    // Not on paper.
    await page.emulateMedia({ media: 'print' });
    await expect(links.first()).toBeHidden();
    await page.emulateMedia({ media: null });
});

// AtCoder's own task list: it has the IDs for the colors, and the Submit links of the logged-in user.
for (const { colors, submit } of [{ colors: true, submit: true }, { colors: true, submit: false }, { colors: false, submit: true }]) {
    test(`The task list is asked once, colors: ${colors}, Submit: ${submit}`, submit ? { tag: '@requires-login' } : {}, async () => {
        await saveSettings({ showSubmitBtnsInTaskPrint: Number(submit), showTaskDifficulty: Number(colors) });
        const requests: string[] = [];
        page.on('request', request => requests.push(request.url()));
        await page.goto(PRINT_PAGE);
        await expect(page.locator('#main-container span.h2[class*="user-"]')).toHaveCount(colors ? 4 : 0);
        await expect(page.locator('a.ext-submit')).toHaveCount(submit ? 4 : 0);
        await page.waitForTimeout(500);
        expect(requests.filter(url => url === 'https://atcoder.jp/contests/abc042/tasks')).toHaveLength(1);
    });
}

test('Submit opens a new tab, and the page stays as it is', async () => {
    await mockTaskList(true);
    await page.context().route('https://atcoder.jp/contests/abc042/submit?*', route => route.fulfill({ contentType: 'text/html', body: '' }));
    await page.goto(PRINT_PAGE);
    const submit = page.locator('a.ext-submit').nth(2);
    await submit.scrollIntoViewIfNeeded();
    const scroll = await page.evaluate(() => scrollY);
    const [submitPage] = await Promise.all([page.context().waitForEvent('page'), submit.click()]);
    await submitPage.waitForURL('https://atcoder.jp/contests/abc042/submit?taskScreenName=arc058_a');
    await submitPage.close();
    expect(page.url()).toEqual(PRINT_PAGE);
    expect(await page.evaluate(() => scrollY)).toEqual(scroll);
    await page.context().unrouteAll();
});

test('No Submit links when AtCoder has none', async () => {
    await mockTaskList(false);
    const answered = page.waitForResponse('https://atcoder.jp/contests/abc042/tasks');
    await page.goto(PRINT_PAGE);
    await answered;
    await page.waitForTimeout(500);
    await expect(page.locator('.ext-submit')).toHaveCount(0);
});
