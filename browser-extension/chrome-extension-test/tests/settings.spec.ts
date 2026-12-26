import { test, expect } from '../fixtures';
import { BrowserContext, Page } from "@playwright/test";

require('dotenv').config({ path: './.env' });

test.describe.configure({ mode: 'serial' });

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
});

test.afterAll(async () => {
    await page.goto(settingsUrl);
    await page.evaluate(settings => settings === undefined
        ? chrome.storage.local.remove('user_settings')
        : chrome.storage.local.set({ user_settings: settings }), originalSettings);
    await page.close();
});

test('The popup shows its version and all the settings, with pictures behind "?"', async () => {
    await page.setViewportSize({ width: 340, height: 600 });
    await page.goto(popupUrl);
    const version = await page.evaluate(() => chrome.runtime.getManifest().version);
    await expect(page.locator('h1')).toHaveText(`Atcoder Companion v${version}`);
    await expect(page.locator('.row')).toHaveCount(7);
    await expect(page.locator('.explanation:visible')).toHaveCount(0);

    for (const language of ['en', 'ja']) {
        await page.evaluate(language => chrome.storage.local.set({ language }), language);
        await page.reload();
        await expect(page.locator('.info')).toHaveCount(7);
        for (const info of await page.locator('.info').all()) {
            await info.click();
            // One at a time.
            await expect(page.locator('.explanation:visible')).toHaveCount(1);
            await expect(page.locator('.info[aria-expanded="true"]')).toHaveCount(1);
            await expect(page.locator('.explanation:visible p')).not.toBeEmpty();
            await expect.poll(() => page.locator('.explanation:visible img').evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
            // Chrome and Firefox cut popups at 600 pixels. Each setting is on one line.
            expect(await page.evaluate(() => document.body.offsetHeight)).toBeLessThanOrEqual(600);
            expect(await page.locator('.row label').evaluateAll(labels => labels.every(label => (label as HTMLElement).offsetHeight < 30))).toBe(true);
        }
        await page.locator('.info').last().click();
        await expect(page.locator('.explanation:visible')).toHaveCount(0);
    }
    await page.evaluate(() => chrome.storage.local.set({ language: 'en' }));
    await page.setViewportSize({ width: 1280, height: 720 });
});

test('Hiding the colors in virtual contests needs the colors', async () => {
    await page.goto(popupUrl);
    await page.locator('#show-task-difficulty').setChecked(false);
    await expect(page.locator('#hide-task-difficulty-in-virtual')).toBeDisabled();
    await page.locator('#show-task-difficulty').setChecked(true);
    await expect(page.locator('#hide-task-difficulty-in-virtual')).toBeEnabled();
    await page.locator('#show-task-difficulty').setChecked(false);
});

test('The popup\'s link opens the page that explains the settings', async () => {
    await page.goto(popupUrl);
    const popup = await context.newPage(); // It closes itself, like the popup.
    await popup.goto(popupUrl);
    const [settingsPage] = await Promise.all([context.waitForEvent('page'), popup.locator('#open-settings-page').click()]);
    await expect(settingsPage).toHaveURL(settingsUrl);
    await settingsPage.close();
});

test('The page has the same settings as the popup, each with its explanation and screenshots', async () => {
    const inputs = () => page.locator('input, select').evaluateAll(inputs => inputs.map(input => input.id));
    await page.goto(popupUrl);
    await expect(page.locator('#prediction')).toBeVisible();
    const popupInputs = await inputs();

    for (const language of ['en', 'ja']) {
        await page.evaluate(language => chrome.storage.local.set({ language }), language);
        await page.goto(settingsUrl);
        await expect(page.locator('article')).toHaveCount(7);
        expect(await inputs()).toEqual(popupInputs);
        for (const article of await page.locator('article').all()) {
            await expect(article.locator('p')).not.toBeEmpty();
            await expect(article.locator('figcaption')).toHaveText(['OFF', 'ON']);
        }
        const images = page.locator('article img');
        await expect(images).toHaveCount(14);
        await expect.poll(() => images.evaluateAll(images => images.every(image => (image as HTMLImageElement).naturalWidth > 0))).toBe(true);
        expect(await images.first().getAttribute('src')).toContain(`/${language}/`);
    }
    await page.evaluate(() => chrome.storage.local.set({ language: 'en' }));
});

test('A change is saved at once, and shown by the popup', async () => {
    await page.goto(settingsUrl);
    for (const on of [true, false]) {
        await page.locator('#show-practice-solves').setChecked(on);
        await page.locator('#testcase-size').selectOption(on ? '512' : '0');
        await page.locator('#prediction').selectOption(on ? '1' : '0');
        await expect.poll(async () => JSON.parse(await savedSettings())).toMatchObject({ showPracticeSolves: on ? 1 : 0, testcaseSize: on ? 512 : 0, prediction: on ? 1 : 0 });

        const popup = await context.newPage();
        await popup.goto(popupUrl);
        await expect(popup.locator('#prediction')).toHaveValue(on ? '1' : '0');
        await expect(popup.locator('#show-practice-solves')).toBeChecked({ checked: on });
        await popup.close();
    }
});

test('The open page follows a change made in the popup', async () => {
    await page.goto(settingsUrl);
    await expect(page.locator('#show-print-page-submit')).not.toBeChecked();
    // The popup has the focus. (Playwright's pages always have it.)
    await page.evaluate(() => document.hasFocus = () => false);
    const popup = await context.newPage();
    await popup.goto(popupUrl);
    await popup.locator('#show-print-page-submit').setChecked(true);
    await expect(page.locator('#show-print-page-submit')).toBeChecked();
    await popup.locator('#show-print-page-submit').setChecked(false);
    await expect(page.locator('#show-print-page-submit')).not.toBeChecked();
    await popup.close();
});
