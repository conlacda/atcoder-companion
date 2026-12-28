import { test, expect } from '../fixtures';
import { Page } from '@playwright/test';
import { VirtualContestMock } from './helpers/virtual_contest';

test.describe.configure({ mode: 'serial' });

let page: Page;
let virtual: VirtualContestMock;
const TASKS = 'https://atcoder.jp/contests/abc489/tasks';
const DATE = /^\d{4}-\d{2}-\d{2} \(\w{3}\)/;
const clock = () => page.locator('#fixed-server-timer');
/** The small line above the clock's text. */
const label = () => clock().evaluate((clock) => getComputedStyle(clock, '::before').content);

test.beforeAll(async ({ sharedContext: context }) => {
    page = await context.newPage();
    virtual = new VirtualContestMock(page, 'abc489');
    await virtual.start();
});

test.beforeEach(async () => {
    await virtual.forget();
    virtual.requests = 0;
    virtual.ready = Promise.resolve();
});

test.afterAll(async () => {
    await virtual.stop();
    await page.close();
});

test("AtCoder's clock shows the time left of the 100 minutes", async () => {
    virtual.minutesAgo = 35;
    await page.goto(TASKS);
    await expect(clock()).toHaveText(/^Remaining Time\s*01:0[3-6]:\d\d$/);

    expect(await label()).toEqual('"Virtual contest"');
    // Other parts of AtCoder's pages use its texts.
    expect(await page.evaluate('[remainingText, countDownText]')).toEqual(['Remaining Time', 'Contest begins in']);

    // Its clicks still work: date, almost hidden, time left.
    await clock().click();
    await expect(clock()).toHaveText(DATE);
    await clock().click();
    await expect(clock()).toHaveCSS('opacity', '0.1');
    await clock().click();
    await expect(clock()).toHaveText(/^Remaining Time/);
});

// The date is AtCoder's default after a contest. A click hides the clock, and the next one shows the date again.
for (const { clicks, text, opacity } of [
    { clicks: 0, text: /^Remaining Time/, opacity: '1' },
    { clicks: 1, text: DATE, opacity: '0.1' },
    { clicks: 2, text: DATE, opacity: '1' },
]) {
    test(`When AtCoder answers slowly, the user's clicks are kept: ${clicks}`, async () => {
        let answer!: () => void;
        virtual.ready = new Promise<void>((resolve) => (answer = resolve));
        virtual.minutesAgo = 35;
        await page.goto(TASKS);
        await expect.poll(() => virtual.requests).toEqual(1);
        await expect(clock()).toHaveText(DATE);
        for (let i = 0; i < clicks; i++) await clock().click();

        answer();
        await expect.poll(label).toEqual('"Virtual contest"');
        await expect(clock()).toHaveText(text);
        await expect(clock()).toHaveCSS('opacity', opacity);
    });
}

test('Before the start, it counts down', async () => {
    virtual.minutesAgo = -30;
    await page.goto(TASKS);
    await expect(clock()).toHaveText(/^\D+00:(2[89]|3[01]):\d\d$/);
});

test('Without a participation, or after it, it shows the date', async () => {
    for (const minutes of [undefined, 101]) {
        virtual.minutesAgo = minutes;
        await virtual.forget();
        const checked = page.waitForResponse('https://atcoder.jp/contests/abc489/virtual');
        await page.goto(TASKS);
        await checked;
        await page.waitForTimeout(500);
        await expect(clock()).toHaveText(DATE);
        expect(await label()).toEqual('none');
    }
});

test('The small line goes away when the participation ends', async () => {
    // It ends 5 seconds later, on AtCoder's clock.
    await page.goto('https://atcoder.jp/contests/abc489/tasks');
    const difference = (await page.evaluate('getServerTime().valueOf() - Date.now()')) as number;
    virtual.minutesAgo = 100 - (difference + 5000) / 60_000;
    await virtual.forget();
    await page.goto(TASKS);
    await expect.poll(label).toEqual('"Virtual contest"');
    await expect.poll(label, { timeout: 8_000 }).toEqual('none');
    await expect(clock()).toHaveText(DATE);
});

test("Not on the standings: the predictions use the contest's own times", async () => {
    virtual.minutesAgo = 35;
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    for (const path of ['standings', 'standings/virtual', 'standings/extended']) {
        const url = `https://atcoder.jp/contests/abc489/${path}`;
        // AtCoder shows them to logged-in users only: its task list here, at the standings' address.
        await page.route(url, async (route) =>
            route.fulfill({ contentType: 'text/html; charset=utf-8', body: virtual.html }),
        );
        await page.goto(url);
        await page.waitForTimeout(700);
        expect(await page.evaluate('endTime.format()'), path).toContain('2026-12-20');
        expect(await page.evaluate('typeof getVirtualContest'), path).toEqual('undefined');
        await page.unroute(url);
    }
    expect(errors.filter((error) => error.includes('already been declared'))).toEqual([]);
});

test('Ask AtCoder once, and again after the registration page', async () => {
    virtual.minutesAgo = undefined;
    await page.goto(TASKS);
    await expect.poll(() => virtual.requests).toEqual(1);
    await page.waitForTimeout(500);
    await page.reload();
    await page.waitForTimeout(500);
    expect(virtual.requests).toEqual(1);

    await page.goto('https://atcoder.jp/contests/abc489/virtual');
    await page.waitForTimeout(500);
    virtual.minutesAgo = 5; // The user registers there. (This computer's clock can differ from AtCoder's.)
    await page.goto(TASKS);
    await expect(clock()).toHaveText(/^Remaining Time\s*01:3[3-6]:\d\d$/);
});

// The "日本語 / English" menu adds ?lang= to the URL.
test('Ask again after the registration page with a parameter too', async () => {
    virtual.minutesAgo = undefined;
    await page.goto(TASKS);
    await expect.poll(() => virtual.requests).toEqual(1);
    await page.waitForTimeout(500);

    await page.goto('https://atcoder.jp/contests/abc489/virtual?lang=ja');
    await page.waitForTimeout(500);
    virtual.minutesAgo = 5;
    await page.goto(TASKS);
    await expect(clock()).toHaveText(/^Remaining Time\s*01:3[3-6]:\d\d$/);
});

test('Ask nothing when logged out', async () => {
    const requests: string[] = [];
    page.on('request', (request) => requests.push(request.url()));
    // The test Chrome can be logged in: remove the user name.
    const task = 'https://atcoder.jp/contests/abc488/tasks/abc488_a';
    await page.route(task, async (route) => {
        const response = await route.fetch();
        const html = (await response.text()).replace(/var userScreenName = "[^"]*"/, 'var userScreenName = ""');
        await route.fulfill({ response, body: html });
    });
    await page.goto(task);
    await page.waitForTimeout(1000);
    await expect(clock()).toHaveText(DATE);
    expect(requests.filter((url) => url.endsWith('/virtual'))).toEqual([]);
});
