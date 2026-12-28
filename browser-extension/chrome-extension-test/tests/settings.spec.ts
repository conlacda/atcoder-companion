import { test, expect } from '../fixtures';
import { BrowserContext, Page } from '@playwright/test';

declare const chrome: any;

let context: BrowserContext;
let page: Page;
let popupUrl: string;
let settingsUrl: string;

test.beforeAll(async ({ sharedContext, extensionId }) => {
    context = sharedContext;
    popupUrl = `chrome-extension://${extensionId}/index.html`;
    settingsUrl = `chrome-extension://${extensionId}/settings.html`;
});

// Each test opens its own tab, and leaves the default settings: they can run in any order.
test.afterEach(async () => {
    await page.goto(settingsUrl);
    await page.evaluate(() => chrome.storage.local.remove(['user_settings', 'language']));
    await page.close();
});

test('A click on "?" in the popup shows what the setting does', async () => {
    page = await context.newPage();
    await page.goto(popupUrl);
    const picture = page.locator('#picture');
    const rowsWithPicture = page.locator('.row', { has: page.locator('.info') });
    await expect(rowsWithPicture).not.toHaveCount(0);
    for (const row of await rowsWithPicture.all()) {
        await row.locator('.info').click();
        await expect(picture).toBeVisible();
        await expect(picture).toContainText(await row.locator('label').innerText());
    }
    await page.locator('.info.open').click();
    await expect(picture).toBeHidden();
});

test("The popup's link opens the settings page", async () => {
    page = await context.newPage();
    await page.goto(popupUrl);
    // The popup closes itself.
    [page] = await Promise.all([context.waitForEvent('page'), page.locator('#open-settings-page').click()]);
    await expect(page).toHaveURL(settingsUrl);
});

test('The settings page has the same settings as the popup, with screenshots in both languages', async () => {
    page = await context.newPage();
    const names = page.locator('.row label');
    await page.goto(popupUrl);
    await expect(names).not.toHaveCount(0);
    const popupNames = await names.allInnerTexts();
    await page.goto(settingsUrl);
    await expect(names).toHaveText(popupNames);

    const images = page.locator('article img');
    for (const language of ['en', 'ja']) {
        await page.evaluate((language) => chrome.storage.local.set({ language }), language);
        await page.reload();
        await expect(images).not.toHaveCount(0);
        // A missing image has no width.
        await expect
            .poll(() =>
                images.evaluateAll((images) => images.every((image) => (image as HTMLImageElement).naturalWidth > 0)),
            )
            .toBe(true);
    }
});

test('A change in the settings page is saved, and shown by the popup', async () => {
    page = await context.newPage();
    await page.goto(settingsUrl);
    await page.locator('#prediction').selectOption('1');
    await page.locator('#showPracticeSolves').setChecked(true);

    await page.goto(popupUrl);
    await expect(page.locator('#prediction')).toHaveValue('1');
    await expect(page.locator('#showPracticeSolves')).toBeChecked();
});

test('The open settings page follows a change made in the popup', async () => {
    page = await context.newPage();
    await page.goto(settingsUrl);
    await expect(page.locator('#showPracticeSolves')).not.toBeChecked();
    // The popup has the focus. (Playwright's pages always have it.)
    await page.evaluate(() => (document.hasFocus = () => false));

    const popup = await context.newPage();
    await popup.goto(popupUrl);
    await popup.locator('#showPracticeSolves').setChecked(true);
    await expect(page.locator('#showPracticeSolves')).toBeChecked();
    await popup.close();
});
