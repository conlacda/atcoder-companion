import { test, expect } from '../fixtures';
import type { Page } from '@playwright/test';
import { VirtualContestMock } from './helpers/virtual_contest';

test.describe.configure({ mode: 'default' });

let page: Page;
let virtual: VirtualContestMock;
const DATE = /^\d{4}-\d{2}-\d{2}/;
const clock = () => page.locator('#fixed-server-timer');
const label = () => clock().evaluate((clock) => getComputedStyle(clock, '::before').content);

test.beforeAll(async ({ sharedContext }) => {
    virtual = new VirtualContestMock(sharedContext, 'abc489');
    await virtual.start();
});

test.beforeEach(async ({ sharedContext }) => {
    virtual.reset();
    page = await sharedContext.newPage();
});

test.afterEach(async () => {
    await page.close();
});

test.afterAll(async () => {
    await virtual.stop();
});

test('The virtual clock counts down to the start, shows time left, and returns to the date', async () => {
    virtual.minutesSinceVirtualStart = -10;
    await page.clock.install();
    try {
        await page.goto(virtual.tasksUrl);
        await expect(clock()).toContainText('Contest begins in');

        await page.clock.fastForward(30 * 60_000);
        await expect(clock()).toHaveText(/^Remaining Time\s*01:[12]\d:/);
        expect(await label()).toContain('Virtual contest');

        await page.clock.fastForward(2 * 3600_000);
        await expect(clock()).toHaveText(DATE);
        expect(await label()).not.toContain('Virtual contest');
    } finally {
        // Playwright's clock applies to every page in the shared browser context.
        await page.clock.setSystemTime(Date.now());
    }
});

test('The clock shows the date when there is no virtual participation', async () => {
    const lookup = page.waitForResponse(virtual.registrationUrl);
    await page.goto(virtual.tasksUrl);
    await lookup;
    await expect(clock()).toHaveText(DATE);
    expect(await label()).not.toContain('Virtual contest');
});

test('The clock keeps the mode chosen while the virtual contest is loading', async () => {
    virtual.minutesSinceVirtualStart = 35;
    const resumeLookup = virtual.pauseLookups();
    try {
        const lookup = page.waitForRequest(virtual.registrationUrl);
        await page.goto(virtual.tasksUrl);
        await lookup;
        await expect(clock()).toHaveText(DATE);
        await clock().click();

        resumeLookup();
        await expect.poll(label).toContain('Virtual contest');
        await expect(clock()).toHaveText(DATE);
        await clock().click();
        await expect(clock()).toContainText('Remaining Time');
    } finally {
        resumeLookup();
    }
});

test('The clock picks up a registration made in another tab during a slow lookup', async ({ sharedContext }) => {
    const registrationTab = await sharedContext.newPage();
    const resumeLookup = virtual.pauseLookups();
    try {
        const lookup = page.waitForRequest(virtual.registrationUrl);
        await page.goto(virtual.tasksUrl);
        await lookup;

        const registrationLookup = registrationTab.waitForRequest(virtual.registrationUrl);
        await registrationTab.goto(`${virtual.registrationUrl}?lang=en`);
        await registrationLookup;
        virtual.minutesSinceVirtualStart = 5;
        await registrationTab.goto('about:blank');

        resumeLookup();
        await expect(clock()).toContainText('Remaining Time');

        // The next page can still show the timer if AtCoder refuses the lookup.
        await page.route(virtual.registrationUrl, (route) => route.fulfill({ status: 403 }));
        await page.reload();
        await expect(clock()).toContainText('Remaining Time');
    } finally {
        resumeLookup();
        await registrationTab.close();
    }
});
