import { test as base, chromium, type BrowserContext } from '@playwright/test';
import * as path from 'path';
import { readSession } from './atcoder_session.cjs';

export * from '@playwright/test';

export const test = base.extend<
    {},
    {
        sharedContext: BrowserContext;
        extensionId: string;
    }
>({
    // A new Chromium with the extension, logged in to AtCoder.
    sharedContext: [
        async ({ headless }, use) => {
            const extension = path.join(__dirname, '../chrome-extension');
            const context = await chromium.launchPersistentContext('', {
                channel: 'chromium', // The default headless browser has no extensions.
                headless,
                viewport: { width: 1920, height: 1080 },
                permissions: ['clipboard-read', 'clipboard-write'],
                args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
            });
            await context.addCookies(readSession());
            await use(context);
            await context.close();
        },
        { scope: 'worker' },
    ],
    extensionId: [
        async ({ sharedContext }, use) => {
            const background = sharedContext.serviceWorkers()[0] ?? (await sharedContext.waitForEvent('serviceworker'));
            await use(background.url().split('/')[2]);
        },
        { scope: 'worker' },
    ],
});
export const expect = test.expect;
