import { test, expect } from '../fixtures';
import { Page } from "@playwright/test";
import { VirtualContestMock } from './helpers/virtual_contest';

require('dotenv').config({ path: './.env' });

test.describe.configure({ mode: 'serial' });

let page: Page;
let virtual: VirtualContestMock;
const TASKS = 'https://atcoder.jp/contests/abc489/tasks';
const DATE = /^\d{4}-\d{2}-\d{2} \(\w{3}\)/;
const clock = () => page.locator('#fixed-server-timer');

test.beforeAll(async ({ sharedContext: context }) => {
    page = await context.newPage();
    virtual = new VirtualContestMock(page, 'abc489');
    await virtual.start();
});

test.beforeEach(async () => {
    await virtual.forget();
    virtual.requests = 0;
});

test.afterAll(async () => {
    await virtual.stop();
    await page.close();
});

test('AtCoder\'s clock shows the time left of the 100 minutes', async () => {
    virtual.minutesAgo = 35;
    await page.goto(TASKS);
    await expect(clock()).toHaveText(/^Virtual contest\s*Remaining Time\s*01:0[3-6]:\d\d$/);

    // Its clicks still work: date, almost hidden, time left.
    await clock().click();
    await expect(clock()).toHaveText(DATE);
    await clock().click();
    await expect(clock()).toHaveCSS('opacity', '0.1');
    await clock().click();
    await expect(clock()).toHaveText(/^Virtual contest\s*Remaining Time/);
});

test('Before the start, it counts down', async () => {
    virtual.minutesAgo = -30;
    await page.goto(TASKS);
    await expect(clock()).toHaveText(/^Virtual contest\D+00:(2[89]|3[01]):\d\d$/);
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
    }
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
    await expect(clock()).toHaveText(/^Virtual contest\s*Remaining Time\s*01:3[3-6]:\d\d$/);
});

test('Ask nothing when logged out', async () => {
    const requests: string[] = [];
    page.on('request', request => requests.push(request.url()));
    await page.goto('https://atcoder.jp/contests/abc488/tasks/abc488_a');
    await page.waitForTimeout(1000);
    await expect(clock()).toHaveText(DATE);
    expect(requests.filter(url => url.endsWith('/virtual'))).toEqual([]);
});
