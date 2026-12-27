/**
 * Saves your AtCoder login for the tests: npm run login
 * You log in by hand, in a normal window: AtCoder's login page blocks the browsers that a script runs.
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('@playwright/test');
const { isLoggedIn, saveSession } = require('../atcoder_session.cjs');

(async () => {
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'atcoder-login-'));
    try {
        console.log('Log in to AtCoder in the new window, then close the window.');
        const options = [`--user-data-dir=${profile}`, '--password-store=basic', '--no-first-run'];
        spawnSync(chromium.executablePath(), [...options, 'https://atcoder.jp/login']);

        const context = await chromium.launchPersistentContext(profile, { channel: 'chromium' });
        const cookies = await context.cookies('https://atcoder.jp');
        await context.close();
        if (!(await isLoggedIn(cookies))) throw new Error('You are not logged in: try again.');
        saveSession(cookies);
        console.log('Saved: the tests can run.');
    } finally {
        fs.rmSync(profile, { recursive: true, force: true });
    }
})().catch((error) => {
    console.error(error.message);
    process.exit(1);
});
