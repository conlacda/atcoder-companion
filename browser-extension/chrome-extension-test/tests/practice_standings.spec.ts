import { test, expect } from '../fixtures';
import { BrowserContext, Page, Locator, Route } from '@playwright/test';

// chromium.launch PersistentContext prevents you from using multiple pages, so do not use parallel mode.
// The parallel mode opens each tab for each test, and the context will be closed after one test.
test.describe.configure({ mode: 'serial' });

let context: BrowserContext;
let page: Page;
let _extensionId: string;

/**
 * The test account, a favorite here, solved A (100) after these contests:
 * - ABC360, in its row: it joined ABC360 (8542nd) without solving anything;
 * - ABC487, in a row marked with *: it did not join ABC487.
 * The logged-in account solved ABC294 G (600) after the contest.
 */
const FAVORITE = 'clndvn';

// Columns of ABC294's, ABC360's and ABC487's standings: rank, user, score, then the tasks A to G.
const TASK_COLUMN = { A: 3, F: 8, G: 9 };

/** This browser's settings, favorites and saved results, restored after the tests. */
let originalSettings: { practice: boolean; prediction: number };
let originalStorage: Record<string, string>;
const RESTORED_KEYS = '^(fav|show_fav_only|show_fav_btn|practice-results:.*)$';

/** The extension's requests to AtCoder's submissions pages, in all the tabs. */
let requests: { time: number; user: string; page: number }[] = [];

const saveSettings = async (settings: { practice: boolean; prediction?: number }) => {
    await page.goto(`chrome-extension://${_extensionId}/settings.html`);
    await page.locator('#showPracticeSolves').setChecked(settings.practice);
    if (settings.prediction !== undefined) {
        await page.locator('#prediction').selectOption(String(settings.prediction));
    }
};

/**
 * Set the favorites in this browser only, like AtCoder's page does (its favorites list on the
 * server does not change).
 */
const setFavorites = async (favorites: string[], favoritesOnly: boolean) => {
    if (!page.url().startsWith('https://atcoder.jp/')) await page.goto('https://atcoder.jp/contests/');
    await page.evaluate(
        ({ favorites, favoritesOnly }) => {
            localStorage.setItem('fav', JSON.stringify(favorites));
            localStorage.setItem('show_fav_only', JSON.stringify(favoritesOnly));
        },
        { favorites, favoritesOnly },
    );
};

/**
 * Change the saved results: remove them, or make them 2 hours old. A standings page may still be
 * loading results, and would save them again: leave it first.
 */
const changeSavedResults = async (change: 'remove' | 'age') => {
    await page.goto('https://atcoder.jp/contests/');
    await page.evaluate((change) => {
        for (const key of Object.keys(localStorage).filter((key) => key.startsWith('practice-results:'))) {
            if (change === 'remove') localStorage.removeItem(key);
            else
                localStorage.setItem(
                    key,
                    JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), time: Date.now() - 2 * 3600_000 }),
                );
        }
    }, change);
};

const openStandings = async (contest: string, path = 'standings') => {
    requests = [];
    await page.goto(`https://atcoder.jp/contests/${contest}/${path}`);
};

/** Answer the request of a page of the favorite's accepted submissions to ABC360 with these rows. */
const fakeSubmissionsPage = (pageNumber: number, rows: { time: string; task: string; score: number }[]) =>
    page.route(
        (url) =>
            url.pathname === '/contests/abc360/submissions' &&
            url.searchParams.get('f.User') === FAVORITE &&
            url.searchParams.get('page') === String(pageNumber),
        (route: Route) =>
            route.fulfill({
                contentType: 'text/html',
                body: `<form action="/contests/abc360/submissions"></form><table><tbody>${rows
                    .map(
                        (row) => `<tr>
            <td><time class="fixtime fixtime-second">${row.time}</time></td>
            <td><a href="/contests/abc360/tasks/${row.task}">${row.task}</a></td>
            <td class="text-right submission-score">${row.score}</td>
        </tr>`,
                    )
                    .join('')}</tbody></table>`,
            }),
    );

const userRow = (user: string): Locator =>
    page.locator(`#standings-tbody tr:not(.ext-practice-row):has(a.username[href="/users/${user}"])`);

const practiceRows = (): Locator => page.locator('.ext-practice-row');

/** The text of a cell, its lines joined by spaces, like '100* -'. */
const cellText = async (row: Locator, column: number) =>
    (await row.locator('td').nth(column).innerText()).replace(/\s+/g, ' ').trim();

const setFavoritesOnly = (favoritesOnly: boolean) =>
    page.evaluate((favoritesOnly) => {
        (window as any).vueStandings.showFavOnly = favoritesOnly;
    }, favoritesOnly);

/** Show the page of the standings with this user, like AtCoder's page buttons. */
const showPage = (pageNumber: number) =>
    page.evaluate((pageNumber) => {
        Object.assign((window as any).vueStandings, { page: pageNumber, watchIndex: -1 });
    }, pageNumber);
const showPageOf = async (user: string) =>
    showPage(
        await page.evaluate((user) => {
            const standings = (window as any).vueStandings;
            const index = standings.orderedStandings.findIndex((row: any) => row.UserScreenName === user);
            return Math.floor(index / standings.perPage) + 1;
        }, user),
    );

test.beforeAll(async ({ sharedContext, extensionId }) => {
    context = sharedContext;
    page = await context.newPage();
    // because we have the set-up step, don't put extensionId into the following tests directly like test('Test something', async ({extensionId}) => {}));
    // it makes the test run twice, then playwright will crash
    _extensionId = extensionId;

    context.on('request', (request) => {
        const url = new URL(request.url());
        if (url.host === 'atcoder.jp' && url.pathname.endsWith('/submissions') && url.searchParams.has('f.User'))
            requests.push({
                time: Date.now(),
                user: url.searchParams.get('f.User')!,
                page: Number(url.searchParams.get('page')),
            });
    });

    await page.goto('https://atcoder.jp/contests/');
    const settings = JSON.parse(
        (await page.locator('meta[name="user_settings_ext_added"]').getAttribute('content')) ?? '',
    );
    originalSettings = { practice: Boolean(settings.showPracticeSolves), prediction: settings.prediction };
    originalStorage = await page.evaluate(
        (keys) => Object.fromEntries(Object.entries(localStorage).filter(([key]) => new RegExp(keys).test(key))),
        RESTORED_KEYS,
    );
    // AtCoder's "edit favorites" mode shows the rows that the tests expect hidden.
    await page.evaluate(() => localStorage.setItem('show_fav_btn', 'false'));
    await saveSettings({ practice: true, prediction: 0 });
});

test.afterAll(async () => {
    await page.goto('https://atcoder.jp/contests/');
    await page.evaluate(
        ({ keys, originalStorage }) => {
            for (const key of Object.keys(localStorage).filter((key) => new RegExp(keys).test(key)))
                localStorage.removeItem(key);
            for (const [key, value] of Object.entries(originalStorage)) localStorage.setItem(key, value);
        },
        { keys: RESTORED_KEYS, originalStorage },
    );
    await saveSettings(originalSettings);
    await page.close();
});

test.describe('Practice results on the standings', () => {
    test("Add the tasks solved after the contest to the participants' rows", async () => {
        await changeSavedResults('remove');
        await setFavorites([FAVORITE], true);
        await openStandings('abc360');
        // "Show favs only" shows the favorites only, not you.
        await expect.poll(() => requests.map((request) => request.user), { timeout: 20_000 }).toEqual([FAVORITE]);

        const favorite = userRow(FAVORITE);
        // Grey, with a *, in place of the "-", and "-" for the time.
        await expect.poll(() => cellText(favorite, TASK_COLUMN.A)).toEqual('100* -');
        expect(await cellText(favorite, TASK_COLUMN.G)).toEqual('-');

        // AtCoder's style of a score, in grey, with a link to the submissions.
        const score = favorite.locator('.ext-practice-score .standings-ac');
        await expect(score).toHaveCSS('color', 'rgb(136, 136, 136)');
        await expect(score).toHaveCSS('font-weight', '700');
        const link = favorite.locator('.ext-practice-score a');
        await expect(link).toHaveAttribute('title', 'after contest');
        await expect(link).toHaveAttribute('href', `/contests/abc360/submissions?f.User=${FAVORITE}&f.Task=abc360_a`);
    });

    test('Show the favorites who did not join in rows marked with *', async () => {
        await setFavorites([FAVORITE], true);
        await openStandings('abc487');
        const favorite = practiceRows().filter({ hasText: FAVORITE });
        await expect(favorite).toHaveCount(1, { timeout: 20_000 });
        expect(await cellText(favorite, 0)).toEqual('*');
        expect(await cellText(favorite, TASK_COLUMN.A)).toEqual('100* -');
        // In place of AtCoder's empty row.
        await expect(userRow(FAVORITE)).toBeHidden();

        // Without "Show favs only", AtCoder does not show them, and may reuse their rows for
        // participants: these must be visible.
        await setFavoritesOnly(false);
        await expect(practiceRows()).toHaveCount(0);
        await expect(page.locator('#standings-tbody tr[hidden]')).toHaveCount(0);
        await setFavoritesOnly(true);
        await expect(practiceRows()).toHaveCount(1);
    });

    test('Work with the columns of the rating prediction', async () => {
        await expect(userRow(FAVORITE).locator('.ext-added')).toHaveCount(3, { timeout: 15_000 });
        const columnCount = await page.locator('#standings-tbody').locator('xpath=..').locator('thead th').count();
        await expect(practiceRows().first().locator('td')).toHaveCount(columnCount);

        // Each redraws the table after the other's changes: they must stop.
        const changes = await page.evaluate(async () => {
            let count = 0;
            new MutationObserver((records) => (count += records.length)).observe(
                document.querySelector('#standings-tbody')!,
                { childList: true, subtree: true, characterData: true },
            );
            await new Promise((resolve) => setTimeout(resolve, 2000));
            return count;
        });
        expect(changes).toEqual(0);
    });

    test('Add your own tasks solved after a contest to your row', async () => {
        await setFavorites([], false);
        await openStandings('abc294');
        const me = userRow(await page.evaluate(() => (window as any).userScreenName));
        await expect.poll(() => cellText(me, TASK_COLUMN.G), { timeout: 15_000 }).toEqual('600* -');
    });

    test('Draw nothing for the users who are not favorites, even with saved results', async () => {
        await setFavorites([], false);
        await openStandings('abc487');
        await page.locator('#standings-tbody tr').first().waitFor();
        const user = await page.evaluate(() => (window as any).vueStandings.currentStandings[1].UserScreenName);
        // A result saved for a user of the first page, as if they had been a favorite until now.
        await page.evaluate(
            (user) =>
                localStorage.setItem(
                    `practice-results:${(window as any).userScreenName}:abc487:${user}`,
                    JSON.stringify({ time: Date.now(), points: { abc487_a: 1000 } }),
                ),
            user,
        );
        await openStandings('abc487');
        await expect(userRow(user)).toBeVisible();
        await page.waitForTimeout(2000);
        await expect(userRow(user).locator('.ext-practice-score')).toHaveCount(0);
    });

    test('Show AtCoder\'s row of a favorite who did not join, with its star, in "edit favorites" mode', async () => {
        await setFavorites([FAVORITE], true);
        await openStandings('abc487');
        await expect(practiceRows().filter({ hasText: FAVORITE })).toHaveCount(1, { timeout: 20_000 });
        await expect(userRow(FAVORITE)).toBeHidden();
        // Do not click the star: it changes the favorites saved on the account (/settings/fav/delete).
        const setEditMode = (on: boolean) =>
            page.evaluate((on) => {
                (window as any).vueStandings.showFavBtn = on;
            }, on);
        await setEditMode(true);
        await expect(userRow(FAVORITE).locator('.fav-btn-standings')).toBeVisible();
        await setEditMode(false);
        await expect(userRow(FAVORITE)).toBeHidden();
    });
});

test.describe('Requests to AtCoder', () => {
    test('Ask for 30 users at most per page load, one per second, the users never loaded first', async () => {
        test.setTimeout(90_000);
        // 33 favorites, whose requests are answered here, not by AtCoder.
        const favorites = Array.from({ length: 33 }, (_, i) => `practice_test_${i + 1}`);
        await changeSavedResults('remove');
        await setFavorites(favorites, true); // All 33 on the page.
        await page.route(
            (url) => favorites.includes(url.searchParams.get('f.User')!),
            (route) =>
                route.fulfill({
                    contentType: 'text/html',
                    body: '<form action="/contests/abc487/submissions"></form>No Submissions',
                }),
        );
        try {
            await openStandings('abc487');
            await expect.poll(() => requests.length, { timeout: 45_000 }).toBe(30);
            await page.waitForTimeout(2000);
            expect(requests).toHaveLength(30);

            const loaded = requests.map((request) => request.user);
            expect(new Set(loaded).size).toEqual(30);
            expect(favorites).toEqual(expect.arrayContaining(loaded));
            for (let i = 1; i < requests.length; i++)
                expect(requests[i].time - requests[i - 1].time).toBeGreaterThan(900);

            // An hour later, the 3 users never loaded come before the 30 others.
            await changeSavedResults('age');
            await openStandings('abc487');
            await expect.poll(() => requests.length, { timeout: 15_000 }).toBeGreaterThanOrEqual(3);
            expect(
                requests
                    .slice(0, 3)
                    .map((request) => request.user)
                    .sort(),
            ).toEqual(favorites.filter((user) => !loaded.includes(user)).sort());
        } finally {
            await page.unrouteAll();
        }
    });

    test('Ask only for you and the favorites on the page, once per page load', async () => {
        await changeSavedResults('remove');
        await setFavorites([FAVORITE], false);
        await openStandings('abc360');
        /** The users loaded, in any order, and the favorites and you on the page, as AtCoder shows them. */
        const loadedAndShown = () =>
            page.evaluate(
                (requestedUsers) => {
                    const standings = (window as any).vueStandings;
                    const shown = standings.currentStandings
                        .map((row: any) => row.UserScreenName)
                        .filter(
                            (user: string) => user === (window as any).userScreenName || standings.favSet.has(user),
                        );
                    return { loaded: [...new Set(requestedUsers)].sort(), shown };
                },
                requests.map((request) => request.user),
            );

        // The first page.
        await page.locator('#standings-tbody tr').first().waitFor();
        await page.waitForTimeout(3000);
        const firstPage = await loadedAndShown();
        expect(firstPage.loaded).toEqual([...firstPage.shown].sort());

        // The favorite's page, 8542nd: the favorites there are loaded too.
        await showPageOf(FAVORITE);
        await expect.poll(() => cellText(userRow(FAVORITE), TASK_COLUMN.A), { timeout: 15_000 }).toEqual('100* -');
        const favoritePage = await loadedAndShown();
        expect(favoritePage.loaded).toEqual([...new Set([...firstPage.shown, ...favoritePage.shown])].sort());

        // Back to the first page, then to the favorite's again: nothing more.
        const requestCount = requests.length;
        await showPage(1);
        await showPageOf(FAVORITE);
        await page.waitForTimeout(2000);
        expect(requests).toHaveLength(requestCount);
    });

    test('Use the saved results in another tab and after a reload', async () => {
        await changeSavedResults('remove');
        await setFavorites([FAVORITE], true);
        await openStandings('abc360');
        await expect.poll(() => requests.length, { timeout: 20_000 }).toBe(1);
        await expect.poll(() => cellText(userRow(FAVORITE), TASK_COLUMN.A)).toEqual('100* -');

        await openStandings('abc360');
        await expect.poll(() => cellText(userRow(FAVORITE), TASK_COLUMN.A)).toEqual('100* -');
        const otherTab = await context.newPage();
        await otherTab.goto('https://atcoder.jp/contests/abc360/standings');
        await expect(otherTab.locator('.ext-practice-score')).not.toHaveCount(0, { timeout: 15_000 });
        await otherTab.close();
        await page.waitForTimeout(1000);
        expect(requests).toHaveLength(0);
    });

    for (const [failure, answer] of [
        ['an error', { status: 500 }],
        ['another page', { status: 200, contentType: 'text/html', body: '<p>Under maintenance</p>' }],
    ] as const) {
        test(`Load again after an hour, and keep the saved results on ${failure}`, async () => {
            await changeSavedResults('age');
            // A second favorite, never loaded, is asked first: after its error, nothing more.
            await setFavorites([FAVORITE, 'practice_test_1'], true);
            await page.route(
                (url) => url.pathname === '/contests/abc360/submissions',
                (route) => route.fulfill(answer),
            );
            try {
                await openStandings('abc360');
                await expect
                    .poll(() => requests.map((request) => request.user), { timeout: 15_000 })
                    .toEqual(['practice_test_1']);
                await expect.poll(() => cellText(userRow(FAVORITE), TASK_COLUMN.A)).toEqual('100* -');
                // It stops at the first error.
                await page.waitForTimeout(2000);
                expect(requests).toHaveLength(1);
            } finally {
                await page.unrouteAll();
            }
        });
    }

    test('Read the next page when a page is full', async () => {
        await changeSavedResults('remove');
        await setFavorites([FAVORITE], true);
        await fakeSubmissionsPage(
            1,
            Array(20).fill({ time: '2026-12-12 21:00:00+0900', task: 'abc360_g', score: 600 }),
        );
        try {
            await openStandings('abc360');
            await expect.poll(() => cellText(userRow(FAVORITE), TASK_COLUMN.G), { timeout: 15_000 }).toEqual('600* -');
            expect(requests.filter((request) => request.user === FAVORITE).map((request) => request.page)).toEqual([
                1, 2,
            ]);
        } finally {
            await page.unrouteAll();
        }
    });

    test('Read 5 pages at most per user', async () => {
        await changeSavedResults('remove');
        await setFavorites([FAVORITE], true);
        // Like shared accounts (vjudge1), with thousands of accepted submissions after the contest.
        for (let pageNumber = 1; pageNumber <= 6; pageNumber++)
            await fakeSubmissionsPage(
                pageNumber,
                Array(20).fill({ time: '2026-12-12 21:00:00+0900', task: 'abc360_g', score: 600 }),
            );
        try {
            await openStandings('abc360');
            await expect.poll(() => cellText(userRow(FAVORITE), TASK_COLUMN.G), { timeout: 20_000 }).toEqual('600* -');
            await page.waitForTimeout(2000);
            expect(requests.filter((request) => request.user === FAVORITE).map((request) => request.page)).toEqual([
                1, 2, 3, 4, 5,
            ]);
        } finally {
            await page.unrouteAll();
        }
    });

    test('Count the submissions from the end of the contest', async () => {
        await changeSavedResults('remove');
        await setFavorites([FAVORITE], true);
        // ABC360 ended at 22:40:00.
        await fakeSubmissionsPage(1, [
            { time: '2024-06-30 22:40:00+0900', task: 'abc360_g', score: 600 },
            { time: '2024-06-30 22:39:59+0900', task: 'abc360_f', score: 500 },
        ]);
        try {
            await openStandings('abc360');
            await expect.poll(() => cellText(userRow(FAVORITE), TASK_COLUMN.G), { timeout: 15_000 }).toEqual('600* -');
            expect(await cellText(userRow(FAVORITE), TASK_COLUMN.F)).toEqual('-');
        } finally {
            await page.unrouteAll();
        }
    });

    test('Remove the results saved more than a day ago', async () => {
        await setFavorites([], false);
        await page.evaluate(() => {
            const save = (contest: string, hoursAgo: number) =>
                localStorage.setItem(
                    `practice-results:someone:${contest}:someone`,
                    JSON.stringify({ time: Date.now() - hoursAgo * 3600_000, points: {} }),
                );
            save('abc100', 25);
            save('abc101', 23);
        });
        await openStandings('abc487');
        await expect
            .poll(() =>
                page.evaluate(() =>
                    Object.keys(localStorage).filter((key) => key.startsWith('practice-results:someone:')),
                ),
            )
            .toEqual(['practice-results:someone:abc101:someone']);
    });

    test('Ask for nothing while the contest is not over', async () => {
        await changeSavedResults('remove');
        await setFavorites([FAVORITE], true); // On the page.
        // ABC487's standings, with its end moved to 2099.
        await page.route('https://atcoder.jp/contests/abc487/standings', async (route) => {
            const response = await route.fetch();
            const body = (await response.text()).replace(
                /var endTime = moment\("[^"]+"\)/,
                'var endTime = moment("2099-01-01T00:00:00+09:00")',
            );
            await route.fulfill({ response, body });
        });
        try {
            await openStandings('abc487');
            await page.waitForTimeout(3000);
            expect(requests).toHaveLength(0);
        } finally {
            await page.unrouteAll();
        }
    });

    for (const [name, contest, path] of [
        ['on the virtual standings', 'abc487', 'standings/virtual'],
        ['on the extended standings', 'ahc033', 'standings/extended'],
        ['in a heuristic contest', 'ahc033', 'standings'],
    ]) {
        test(`Ask for nothing ${name}`, async () => {
            await changeSavedResults('remove');
            await setFavorites([FAVORITE], true); // On the page.
            await openStandings(contest, path);
            await page.waitForTimeout(3000);
            expect(requests).toHaveLength(0);
        });
    }

    test('Ask for nothing when the setting is off', async () => {
        await saveSettings({ practice: false });
        try {
            await changeSavedResults('remove');
            await setFavorites([FAVORITE], true);
            await openStandings('abc487');
            await page.waitForTimeout(3000);
            expect(requests).toHaveLength(0);
            await expect(practiceRows()).toHaveCount(0);
        } finally {
            await saveSettings({ practice: true });
        }
    });
});

test('The setting is off by default, and the popup saves it', async () => {
    await page.goto(`chrome-extension://${_extensionId}/settings.html`);
    expect(await page.evaluate('DEFAULT_USER_SETTINGS.showPracticeSolves')).toEqual(0);

    for (const practice of [false, true]) {
        await saveSettings({ practice });
        await page.goto('https://atcoder.jp');
        const userSettings = JSON.parse(
            (await page.locator('meta[name="user_settings_ext_added"]').getAttribute('content')) ?? '',
        );
        expect(userSettings.showPracticeSolves).toEqual(practice ? 1 : 0);
    }
});
