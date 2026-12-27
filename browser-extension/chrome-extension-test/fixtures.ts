import { test as base, chromium, firefox, type BrowserContext } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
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

const waitForExtension = async (context: BrowserContext) => {
    const page = await context.newPage();
    try {
        await page.route('https://atcoder.jp/', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
        await expect(async () => {
            await page.goto('https://atcoder.jp/');
            await expect(page.locator('meta[name="user_settings_ext_added"]')).toBeAttached({ timeout: 500 });
        }).toPass({ timeout: 15_000 });
    } finally {
        await page.close();
    }
};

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
    await waitForExtension(context);
    return context;
};

const checkLoggedInChrome = async (context: BrowserContext) => {
    const page = await context.newPage();
    try {
        // An installed extension's service worker can be asleep in Chrome. Its content script
        // identifies the extension as soon as an AtCoder page opens.
        let extensionId = process.env.PLAYWRIGHT_EXTENSION_ID;
        const session = await context.newCDPSession(page);
        session.on('Runtime.executionContextCreated', ({ context: world }) => {
            if (world.name === 'Atcoder Companion' && world.origin.startsWith('chrome-extension://'))
                extensionId ??= new URL(world.origin).hostname;
        });
        await session.send('Runtime.enable');
        await page.goto('https://atcoder.jp/home', { waitUntil: 'domcontentloaded', timeout: 15_000 });
        if (!await page.evaluate(() => Boolean((window as Window & { userScreenName?: string }).userScreenName)))
            throw new Error('Log in to AtCoder in the open Chrome window, then run npm run test:cdp again.');
        await expect.poll(() => extensionId, {
            message: 'Load and enable the unpacked Atcoder Companion extension in the open Chrome window.',
        }).toBeTruthy();
        return extensionId!;
    } finally {
        await page.close();
    }
};

const reloadUnpackedExtension = async (context: BrowserContext, extensionId: string) => {
    const page = await context.newPage();
    try {
        await page.goto(`chrome-extension://${extensionId}/settings.html`, { waitUntil: 'domcontentloaded' });
        const installType = await page.evaluate(async () => (await chrome.management.getSelf()).installType);
        if (installType !== 'development')
            throw new Error('Load the unpacked extension from the checkout you want to test.');
        // Reloading closes the old extension pages before the new scripts are ready.
        await Promise.all([
            page.waitForEvent('close', { timeout: 10_000 }),
            page.evaluate(() => { setTimeout(() => chrome.runtime.reload(), 100); }),
        ]);
    } finally {
        await page.close();
    }
    await waitForExtension(context);
};

export const test = base.extend<{}, {
    testBrowser: { context: BrowserContext; extensionId?: string };
    sharedContext: BrowserContext;
    extensionId: string;
}>({
    testBrowser: [async ({ browserName, headless }, use) => {
        const cdpUrl = process.env.PLAYWRIGHT_CDP_URL;
        if (cdpUrl && browserName === 'chromium') {
            const browser = await chromium.connectOverCDP(cdpUrl, { timeout: 5_000 }).catch(error => {
                throw new Error(`Open the logged-in test Chrome with remote debugging at ${cdpUrl}.`, { cause: error });
            });
            try {
                const context = browser.contexts()[0];
                const session = await browser.newBrowserCDPSession();
                // Keep a visible test window in this profile so Chrome can render Playwright's tabs.
                const { targetId } = await session.send('Target.createTarget', { url: 'about:blank', newWindow: true });
                try {
                    const extensionId = await checkLoggedInChrome(context);
                    await reloadUnpackedExtension(context, extensionId);
                    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'https://atcoder.jp' });
                    await use({ context, extensionId });
                } finally {
                    await session.send('Target.closeTarget', { targetId }).catch(() => {});
                }
            } finally {
                // Closing the Playwright connection leaves the user's Chrome open.
                await browser.close();
            }
            return;
        }

        const context = await (browserName === 'firefox' ? launchFirefox(headless) : launchChromium(headless));
        try {
            await use({ context });
        } finally {
            await context.close();
        }
    }, { scope: 'worker' }],
    sharedContext: [async ({ testBrowser }, use) => {
        await use(testBrowser.context);
    }, { scope: 'worker' }],
    // Chromium only: Playwright cannot open the extension's pages in Firefox.
    extensionId: [async ({ testBrowser }, use) => {
        const { context, extensionId } = testBrowser;
        if (extensionId) {
            await use(extensionId);
            return;
        }
        const background = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
        await use(background.url().split('/')[2]);
    }, { scope: 'worker' }],
});
export const expect = test.expect;
