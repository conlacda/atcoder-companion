import { test as base, chromium, firefox, type BrowserContext } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { readSession } from './atcoder_session.cjs';
import { installAddon, prepareAddon } from './firefox_addon';

export * from '@playwright/test';

const launchChromium = (headless: boolean) => {
    const extension = path.join(__dirname, '../chrome-extension');
    return chromium.launchPersistentContext('', {
        channel: 'chromium', // The default headless browser has no extensions.
        headless,
        permissions: ['clipboard-read', 'clipboard-write'],
        args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
    });
};

/**
 * GitHub often does not answer Playwright's Firefox (it does answer the real one), so the test cases
 * are answered here: one for each task, with the input and the output of custom_test.spec.ts.
 */
const mockTestCases = (context: BrowserContext) =>
    context.route('https://raw.githubusercontent.com/conlacda/atcoder-testcases/**', route => {
        const url = route.request().url();
        let body = 'sample00,4,2\n'; // list.txt: the name, the size of the input, the size of the output
        if (url.includes('/in/'))
            body = 'yay\n';
        else if (url.includes('/out/'))
            body = '5\n';
        return route.fulfill({ contentType: 'text/plain', headers: { 'Access-Control-Allow-Origin': '*' }, body });
    });

const launchFirefox = async (headless: boolean) => {
    const { folder, addon, socket } = prepareAddon();
    const context = await firefox.launchPersistentContext('', {
        headless,
        args: ['-start-debugger-server', socket],
        firefoxUserPrefs: { 'devtools.debugger.remote-enabled': true, 'devtools.debugger.prompt-connection': false },
    });
    context.on('close', () => fs.rmSync(folder, { recursive: true }));
    await installAddon(socket, addon);
    await mockTestCases(context);

    // The extension starts a moment after its installation.
    const page = await context.newPage();
    await page.route('https://atcoder.jp/', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
    await expect(async () => {
        await page.goto('https://atcoder.jp/');
        await expect(page.locator('meta[name="user_settings_ext_added"]')).toBeAttached({ timeout: 500 });
    }).toPass({ timeout: 15_000 });
    await page.close();
    return context;
};

export const test = base.extend<{}, {
    sharedContext: BrowserContext;
    extensionId: string;
}>({
    // A new browser with the extension, logged in to AtCoder.
    sharedContext: [async ({ browserName, headless }, use) => {
        const context = await (browserName === 'firefox' ? launchFirefox(headless) : launchChromium(headless));
        await context.addCookies(readSession());
        await use(context);
        await context.close();
    }, { scope: 'worker' }],
    // Chromium only: Playwright cannot open the extension's pages in Firefox.
    extensionId: [async ({ sharedContext }, use) => {
        const background = sharedContext.serviceWorkers()[0] ?? await sharedContext.waitForEvent('serviceworker');
        await use(background.url().split('/')[2]);
    }, { scope: 'worker' }],
});
export const expect = test.expect;
