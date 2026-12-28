import { test, expect } from '../fixtures';
import { BrowserContext, Page } from '@playwright/test';

let context: BrowserContext;
let page: Page;
let popupUrl: string;
let settingsUrl: string;
let originalSettings: string | undefined;

const savedSettings = () => page.evaluate(async () => (await chrome.storage.local.get('user_settings')).user_settings);
declare const chrome: any;

test.beforeAll(async ({ sharedContext, extensionId }) => {
    context = sharedContext;
    page = await context.newPage();
    popupUrl = `chrome-extension://${extensionId}/index.html`;
    settingsUrl = `chrome-extension://${extensionId}/settings.html`;
    await page.goto(settingsUrl);
    originalSettings = await savedSettings();
    await page.close();
});

// Each test opens its own tab: they can run in any order.
test.afterEach(async () => {
    await page.close();
});

test.afterAll(async () => {
    page = await context.newPage();
    await page.goto(settingsUrl);
    await page.evaluate(
        (settings) =>
            settings === undefined
                ? chrome.storage.local.remove('user_settings')
                : chrome.storage.local.set({ user_settings: settings }),
        originalSettings,
    );
    await page.close();
});

test('The popup shows its version and all the settings, with a big picture beside them for each "?"', async () => {
    page = await context.newPage();
    // The most that Chrome and Firefox show of a popup.
    await page.setViewportSize({ width: 800, height: 600 });
    await page.goto(popupUrl);
    const version = await page.evaluate(() => chrome.runtime.getManifest().version);
    await expect(page.locator('h1')).toHaveText(`Atcoder Companion v${version}`);

    const picture = page.locator('#picture');
    const size = () => page.evaluate(() => [document.body.offsetWidth, document.body.offsetHeight]);
    for (const language of ['en', 'ja']) {
        await page.evaluate((language) => chrome.storage.local.set({ language }), language);
        await page.mouse.move(790, 590);
        await page.reload();
        await expect(page.locator('.info')).toHaveCount(4);
        await expect(picture).toBeHidden();
        const [width, height] = await size();
        expect(width).toEqual(340);
        // Each setting is on one line.
        expect(
            await page
                .locator('.row label')
                .evaluateAll((labels) => labels.every((label) => (label as HTMLElement).offsetHeight < 30)),
        ).toBe(true);
        expect(
            await page.locator('.row').evaluateAll((rows) => rows.every((row) => row.scrollWidth <= row.clientWidth)),
        ).toBe(true);

        for (const [index, info] of (await page.locator('.info').all()).entries()) {
            // The popup is attached to its right side: the page moves like it.
            await info.dispatchEvent('mouseenter');
            await expect(picture).toBeVisible();
            await expect(picture.locator('h2')).toHaveText(await page.locator('.row label').nth(index).innerText());
            await expect(picture.locator('p')).not.toBeEmpty();
            await expect
                .poll(() => picture.locator('img').evaluate((image) => (image as HTMLImageElement).naturalWidth))
                .toBeGreaterThan(0);
            expect((await picture.locator('img').boundingBox())!.width).toBeGreaterThan(400);
            await expect(page.locator('.info.open')).toHaveCount(1);
            const [openWidth, openHeight] = await size();
            expect(openWidth).toBeLessThanOrEqual(800);
            expect(openHeight).toBeLessThanOrEqual(Math.max(height, 400));
            await info.dispatchEvent('mouseleave');
        }
        await expect(picture).toBeHidden();
        await expect(page.locator('.info.open')).toHaveCount(0);
    }
    await page.evaluate(() => chrome.storage.local.set({ language: 'en' }));
});

test('The picture stays under the mouse, and works with the keyboard', async () => {
    page = await context.newPage();
    await page.goto(popupUrl);
    const picture = page.locator('#picture');
    await page.locator('.info').first().dispatchEvent('mouseenter');
    await page.locator('.info').first().dispatchEvent('mouseleave');
    await picture.hover();
    await page.waitForTimeout(500);
    await expect(picture).toBeVisible();
    await page.mouse.move(1200, 700);
    await expect(picture).toBeHidden();

    await page.locator('#open-settings-page').focus();
    await page.keyboard.press('Tab');
    await expect(picture.locator('h2')).toHaveText('Rating prediction');
    await page.keyboard.press('Tab'); // Its list.
    await expect(picture).toBeHidden();
});

test('Without room beside the settings, the picture is under them', async () => {
    page = await context.newPage();
    await page.setViewportSize({ width: 490, height: 600 });
    await page.goto(popupUrl);
    for (const info of await page.locator('.info').all()) {
        await info.dispatchEvent('mouseenter');
        await expect(page.locator('body')).toHaveClass('narrow');
        const settings = (await page.locator('main').boundingBox())!;
        const picture = (await page.locator('#picture').boundingBox())!;
        expect(settings.x).toEqual(0);
        expect(picture.y).toBeGreaterThanOrEqual(settings.y + settings.height);
        await expect
            .poll(() => page.locator('#picture img').evaluate((image) => (image as HTMLImageElement).naturalWidth))
            .toBeGreaterThan(0);
        expect(await page.evaluate(() => document.body.offsetHeight)).toBeLessThanOrEqual(600);
        await info.dispatchEvent('mouseleave');
    }
});

test("The popup's link opens the page that explains the settings", async () => {
    page = await context.newPage();
    await page.goto(popupUrl);
    const popup = await context.newPage(); // It closes itself, like the popup.
    await popup.goto(popupUrl);
    const [settingsPage] = await Promise.all([
        context.waitForEvent('page'),
        popup.locator('#open-settings-page').click(),
    ]);
    await expect(settingsPage).toHaveURL(settingsUrl);
    await settingsPage.close();
});

test('The page has the same settings as the popup, each with its explanation and screenshots', async () => {
    page = await context.newPage();
    const inputs = () => page.locator('input, select').evaluateAll((inputs) => inputs.map((input) => input.id));
    await page.goto(popupUrl);
    await expect(page.locator('#prediction')).toBeVisible();
    const popupInputs = await inputs();

    for (const language of ['en', 'ja']) {
        await page.evaluate((language) => chrome.storage.local.set({ language }), language);
        await page.goto(settingsUrl);
        await expect(page.locator('article')).toHaveCount(4);
        expect(await inputs()).toEqual(popupInputs);
        for (const article of await page.locator('article').all()) {
            await expect(article.locator('p')).not.toBeEmpty();
            await expect(article.locator('figcaption')).toHaveText(['OFF', 'ON']);
        }
        const images = page.locator('article img');
        await expect(images).toHaveCount(8);
        await expect
            .poll(() =>
                images.evaluateAll((images) => images.every((image) => (image as HTMLImageElement).naturalWidth > 0)),
            )
            .toBe(true);
        expect(await images.first().getAttribute('src')).toContain(`/${language}/`);
    }
    await page.evaluate(() => chrome.storage.local.set({ language: 'en' }));
});

test('A change is saved at once, and shown by the popup', async () => {
    page = await context.newPage();
    await page.goto(settingsUrl);
    for (const on of [true, false]) {
        await page.locator('#showPracticeSolves').setChecked(on);
        await page.locator('#testcaseSize').selectOption(on ? '512' : '0');
        await page.locator('#prediction').selectOption(on ? '1' : '0');
        await expect
            .poll(async () => JSON.parse(await savedSettings()))
            .toMatchObject({ showPracticeSolves: on ? 1 : 0, testcaseSize: on ? 512 : 0, prediction: on ? 1 : 0 });

        const popup = await context.newPage();
        await popup.goto(popupUrl);
        await expect(popup.locator('#prediction')).toHaveValue(on ? '1' : '0');
        await expect(popup.locator('#showPracticeSolves')).toBeChecked({ checked: on });
        await popup.close();
    }
});

test('The open page follows a change made in the popup', async () => {
    page = await context.newPage();
    await page.goto(settingsUrl);
    await expect(page.locator('#showPracticeSolves')).not.toBeChecked();
    // The popup has the focus. (Playwright's pages always have it.)
    await page.evaluate(() => (document.hasFocus = () => false));
    const popup = await context.newPage();
    await popup.goto(popupUrl);
    await popup.locator('#showPracticeSolves').setChecked(true);
    await expect(page.locator('#showPracticeSolves')).toBeChecked();
    await popup.locator('#showPracticeSolves').setChecked(false);
    await expect(page.locator('#showPracticeSolves')).not.toBeChecked();
    await popup.close();
});
