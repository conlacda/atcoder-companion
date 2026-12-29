/*
TODO: test the data's correctness
* https://atcoder.jp/contests/wtf22-day1-open/standings/ - same standing should have same performance
* Check performance of newcomers
* Test when click the refresh button or execute "vueStandings.refresh()"
* Rating should never be negative
* Performance of a user with lower rank should be less than or equal to users with higher rank

TODO: test against a running contest
* Algo
* Heuristic 
*/

import { test, expect } from '../fixtures';
import { Page, Locator } from '@playwright/test';

// From the scripts of the extension, in the page.
declare const AlgoPredictedStandingTable: any;
declare const Contest: any;
declare const HeuristicPredictedStandingTable: any;
declare const calc_rating: (performances: number[]) => number;

const predictionDataUrl = 'https://raw.githubusercontent.com/conlacda/ac-perf-data/refs/heads/main/data';

test.describe.configure({ mode: 'serial' });

let page: Page;
let _extensionId: string;

test.beforeAll(async ({ sharedContext: context, extensionId }) => {
    page = await context.newPage();
    _extensionId = extensionId;

    await page.goto(`chrome-extension://${_extensionId}/settings.html`);
    await page.locator('#prediction').selectOption('0');
});

test.afterAll(async () => {
    await page.close();
});

let tableConfigures = {
    perPage: 20,
    showAffiliation: false,
    showRatedOnly: false,
    showFavOnly: false,
};

const showAffiliation = async (show: boolean = true): Promise<void> => {
    tableConfigures.showAffiliation = true;
    if (show) await page.evaluate(() => (vueStandings.showAffiliation = true));
    else await page.evaluate(() => (vueStandings.showAffiliation = false));
};

const showRatedOnly = async (show: boolean = true): Promise<void> => {
    tableConfigures.showRatedOnly = true;
    if (show) await page.evaluate(() => (vueStandings.showRatedOnly = true));
    else await page.evaluate(() => (vueStandings.showRatedOnly = false));
};

const showFavOnly = async (show: boolean = true): Promise<void> => {
    tableConfigures.showFavOnly = true;
    if (show) await page.evaluate(() => (vueStandings.showFavOnly = true));
    else await page.evaluate(() => (vueStandings.showFavOnly = false));
};

const setPerPage = async (perPage: number = 1000): Promise<void> => {
    tableConfigures.perPage = perPage;
    await page.locator('a.standings-per-page').getByText(`${perPage}`, { exact: true }).click();
};

const changePage = async (pageNum: number): Promise<void> => {
    await page.getByRole('link', { name: '2', exact: true }).first().click();
};

const resetSettings = async (): Promise<void> => {
    await setPerPage(tableConfigures.perPage);
    await showAffiliation(false);
    await showRatedOnly(false);
    await showFavOnly(false);
};

const testTable = async () => {
    // Check header
    await expect(page.locator('th.ext-added')).toHaveCount(3);
    // Check table's body
    if (!tableConfigures.showFavOnly) {
        await expect(page.locator('td.ext-added')).toHaveCount(tableConfigures.perPage * 3 + 6);
    }
    // Check content format of the added cells
    const tdCells: Locator = page.locator('td.ext-added');
    const tdTextContents: Array<string> = await tdCells.allTextContents();
    for (const text of tdTextContents) {
        let match: boolean = false;
        match ||= /^\d+$/gm.test(text); // 2400
        match ||= /^[\+\-±]\d+$/gm.test(text); // +20 -20
        match ||= /^\d+[↗↘]\d+$/.test(text); // 1500↗1600 1600↘1500
        match ||= text === '-'; // -
        expect(match).toBe(true);
    }
};

const checkIfThereArePerfOnly = async (): Promise<void> => {
    // Test the performance column
    const allTextContents: string[] = await page.locator('td.ext-added').allTextContents();
    const perfs: string[] = allTextContents.filter((value, i) => {
        if (i % 3 == 0 && i < tableConfigures.perPage * 3) return value;
    });
    for (const perf in perfs) {
        expect(perf).not.toBeNaN();
    }

    // Test the diff & color change column
    const diffsAndColorChanges: string[] = allTextContents.filter((value, i) => {
        if (i % 3 != 0 && i < tableConfigures.perPage * 3) return value;
    });
    for (const item of diffsAndColorChanges) {
        expect(item === '-').toBe(true);
    }
};

/** Show the page of the standings with this user, like AtCoder's page buttons, with all the users. */
const showPageOf = (user: string) =>
    page.evaluate((user) => {
        const standings = (window as any).vueStandings;
        standings.showFavOnly = false;
        const index = standings.orderedStandings.findIndex((row: any) => row.UserScreenName === user);
        Object.assign(standings, { page: Math.floor(index / standings.perPage) + 1, watchIndex: -1 });
    }, user);

const userRow = (user: string): Locator =>
    page.locator('#standings-tbody tr', { has: page.locator(`a.username[href="/users/${user}"]`) });

test.describe('Test against the contests that have fixed result', (): void => {
    test('The 3 columns should be added by the extension', async (): Promise<void> => {
        await page.goto('https://atcoder.jp/contests/abc360/standings');
        await resetSettings();
        await testTable();

        await setPerPage(50);
        await showAffiliation();
        await testTable();

        await changePage(2);
        await testTable();

        await setPerPage(10);
        await showRatedOnly();
        await testTable();

        await showFavOnly();
        await testTable();
    });

    test('Unrated contests', async (): Promise<void> => {
        await page.goto('https://atcoder.jp/contests/abc306/standings');
        const tdTextContents: Array<string> = await page.locator('td.ext-added').allTextContents();
        for (const text of tdTextContents) {
            expect(text).toBe('-');
        }
    });

    test("Users without a performance do not hide the others'", async (): Promise<void> => {
        // ABC487's 1st is a deleted account, not in AtCoder's results: the first rated user in the results shows its own.
        await page.goto('https://atcoder.jp/contests/abc487/standings');
        await resetSettings();
        const first = await page.evaluate(async () =>
            (await (await fetch('/contests/abc487/results/json')).json()).find((result: any) => result.IsRated),
        );
        await expect(userRow(first.UserScreenName).locator('td.ext-added').first()).toHaveText(
            String(first.Performance),
            { timeout: 15_000 },
        );
    });

    test("Rated users show AtCoder's performance, 147 for a performance of 0", async (): Promise<void> => {
        // The test account, hoanglong, rated in ABC410: 2211.
        await page.goto('https://atcoder.jp/contests/abc410/standings');
        await page.locator('#standings-tbody tr').first().waitFor();
        await showPageOf('hoanglong');
        await expect(userRow('hoanglong').first().locator('td.ext-added').first()).toHaveText('2211', {
            timeout: 15_000,
        });

        // A rated user of ABC487 with a performance of 0, which our code must not take for a missing one.
        await page.goto('https://atcoder.jp/contests/abc487/standings');
        await page.locator('#standings-tbody tr').first().waitFor();
        const zeroUser = await page.evaluate(
            async () =>
                (await (await fetch('/contests/abc487/results/json')).json()).find(
                    (result: any) => result.IsRated && result.Performance === 0,
                ).UserScreenName,
        );
        await showPageOf(zeroUser);
        await expect(userRow(zeroUser).locator('td.ext-added').first()).toHaveText('147', { timeout: 15_000 });
    });

    test("Unrated users get the average of AtCoder's performances around them, without our data", async (): Promise<void> => {
        const ourDataRequests: string[] = [];
        const recordRequest = (request: { url: () => string }) => {
            if (request.url().includes('ranking_to_perf')) ourDataRequests.push(request.url());
        };
        page.on('request', recordRequest);
        try {
            await page.goto('https://atcoder.jp/contests/abc487/standings');
            await page.locator('#standings-tbody tr').first().waitFor();
            // The first unrated user of ABC487 between two rated users with different performances, not tied.
            const { user, expected } = await page.evaluate(async () => {
                const results = new Map(
                    (await (await fetch('/contests/abc487/results/json')).json()).map((result: any) => [
                        result.UserScreenName,
                        result,
                    ]),
                );
                const data = (window as any).vueStandings.standings.StandingsData;
                const official = (row: any) => (row.IsRated ? results.get(row.UserScreenName)?.Performance : undefined);
                for (let i = 1; i + 1 < data.length; i++) {
                    const [above, row, below] = [data[i - 1], data[i], data[i + 1]];
                    if (row.IsRated || above.Rank === row.Rank || below.Rank === row.Rank) continue;
                    const [up, down] = [official(above), official(below)];
                    if (up !== undefined && down !== undefined && up !== down)
                        return {
                            user: row.UserScreenName,
                            expected: (window as any).positivize(Math.floor((up + down) / 2)),
                        };
                }
                throw new Error('No such user');
            });
            await showPageOf(user);
            await expect(userRow(user).locator('td.ext-added').first()).toHaveText(String(expected), {
                timeout: 15_000,
            });

            // Nor after AtCoder's refresh.
            const refreshed = page.waitForResponse((response) =>
                response.url().endsWith('/contests/abc487/standings/json'),
            );
            await page.evaluate(() => (window as any).vueStandings.refresh(true));
            const response = await refreshed;
            expect(response.status()).toBe(200); // On an error, no code would download our data.
            await response.finished();
            await page.waitForTimeout(1000);
            expect(ourDataRequests).toEqual([]);
        } finally {
            page.off('request', recordRequest);
        }
    });

    test('Old contests with data is not correct', async (): Promise<void> => {
        // https://atcoder.jp/contests/agc033/standings - last page
        // Some unrated users contain IsRated = true
        // TODO
    });
});

test.describe('Test the virtual standings tables', (): void => {
    test('Algorithm contests', async (): Promise<void> => {
        await page.goto('https://atcoder.jp/contests/abc365/standings/virtual');
        await resetSettings();
        await setPerPage(100);
        await testTable();
        await checkIfThereArePerfOnly();
        await changePage(2);
        await testTable();
        await checkIfThereArePerfOnly();
    });

    test('A refresh recalculates the performances', async (): Promise<void> => {
        await page.goto('https://atcoder.jp/contests/abc365/standings/virtual');
        await resetSettings();

        // Each refresh loads one user only, with this score: task A only, then more than anyone.
        let score = 10000;
        await page.route('https://atcoder.jp/contests/abc365/standings/virtual/json*', async (route) => {
            const response = await route.fetch();
            const standings = await response.json();
            standings.StandingsData = standings.StandingsData.slice(0, 1);
            standings.StandingsData[0].TotalResult.Score = score;
            await route.fulfill({ response, json: standings });
        });
        try {
            const performance = page.locator('#standings-tbody tr').first().locator('.ext-added').first();
            await page.evaluate(() => vueStandings.refresh(true));
            await expect(performance).toHaveText(/^\d{1,3}$/);
            score = 1000000;
            await page.evaluate(() => vueStandings.refresh(true));
            await expect(performance).toHaveText('2400');
        } finally {
            await page.unrouteAll();
        }
    });

    test('Heuristic contests', async (): Promise<void> => {
        await page.goto('https://atcoder.jp/contests/ahc033/standings/virtual');
        await resetSettings();
        await setPerPage(10);
        await testTable();
        await checkIfThereArePerfOnly();
        await changePage(2);
        await testTable();
        await checkIfThereArePerfOnly();
    });
});

test.describe('Test the extended standings tables', () => {
    test("Heuristic contest's extended standings table", async () => {
        await page.goto('https://atcoder.jp/contests/ahc033/standings/extended ');
        await resetSettings();
        await setPerPage(1000);
        await testTable();
        await checkIfThereArePerfOnly();
    });

    test('With divisions, each user has the performance of their own division', async () => {
        await page.goto('https://atcoder.jp/contests/ahc074/standings/extended');
        await expect(page.locator('td.ext-added').first()).toBeVisible();
        const { users, results } = await page.evaluate(async () => ({
            users: (window as any).vueStandings.currentStandings.map((user: any) => user.UserScreenName),
            results: await (await fetch('/contests/ahc074/results/json')).json(),
        }));
        for (const user of users) {
            const result = results.find((result: any) => result.UserScreenName === user && result.IsRated);
            const performance = userRow(user).locator('td.ext-added').first();
            await expect(performance).toHaveText(result ? String(result.Performance) : '-');
        }
    });
});

test.describe('Test a contest that is not over', () => {
    /** The contest's standings, with its end moved to 2099: AtCoder has no final results for it yet. */
    const openRunningContest = async (contest: string, standingsPage?: string) => {
        const standingsUrl = `https://atcoder.jp/contests/${contest}/standings${standingsPage ? `/${standingsPage}` : ''}`;
        await page.route(standingsUrl, async (route) => {
            const response = await route.fetch();
            const body = (await response.text()).replace(
                /var endTime = moment\("[^"]+"\)/,
                'var endTime = moment("2099-01-01T00:00:00+09:00")',
            );
            await route.fulfill({ response, body });
        });
        await page.goto(standingsUrl);
        await resetSettings();
    };

    const refresh = () => page.evaluate(() => (window as any).vueStandings.refresh(true));

    test.afterEach(async () => {
        await page.unrouteAll();
    });

    test('Ask AtCoder for no final results, and predict with the data on GitHub', async () => {
        const requests: string[] = [];
        const recordRequest = (request: { url: () => string }) => requests.push(request.url());
        page.on('request', recordRequest);
        try {
            await openRunningContest('abc487');
            await testTable();
            expect(requests.filter((url) => url.endsWith('/results/json'))).toEqual([]);
            expect(requests).toContain(`${predictionDataUrl}/abc487_rounded_perf_history.json`);
        } finally {
            page.off('request', recordRequest);
            await page.unrouteAll();
        }
    });

    for (const contest of ['abc487', 'ahc065']) {
        test(`${contest}: predictions recover on refresh when the performance file is missing`, async () => {
            const performancesUrl = `https://raw.githubusercontent.com/**/${contest}_ranking_to_perf.json`;
            let missing = true;
            await page.route(performancesUrl, (route) => (missing ? route.fulfill({ status: 404 }) : route.continue()));
            await openRunningContest(contest);
            await showRatedOnly();
            const cells = page.locator('#standings-tbody td.ext-added');
            await page.waitForLoadState('networkidle');
            await expect(cells).toHaveCount(0);

            missing = false;
            await refresh();
            await expect(cells.filter({ hasText: /^\+\d+$/ }).first()).toBeVisible();
            const predictions = await cells.allTextContents();

            missing = true;
            await refresh();
            await expect(cells).toHaveText(predictions.map(() => '-'));

            missing = false;
            await refresh();
            await expect(cells).toHaveText(predictions);
        });
    }

    test('A virtual refresh uses the latest official standings and preserves missing ranks', async () => {
        const contest = 'abc365';
        const standingsUrl = `https://atcoder.jp/contests/${contest}/standings`;
        let rankPerformances = [1800];
        let leadingScore = 30000;
        await page.route(`https://raw.githubusercontent.com/**/${contest}_ranking_to_perf.json`, (route) =>
            route.fulfill({ json: rankPerformances }),
        );
        await page.route(`${standingsUrl}/json`, async (route) => {
            const response = await route.fetch();
            const standings = await response.json();
            standings.StandingsData = standings.StandingsData.filter((user: any) => user.IsRated).slice(0, 2);
            standings.StandingsData[0].TotalResult.Score = leadingScore;
            standings.StandingsData[1].TotalResult.Score = 10000;
            await route.fulfill({ response, json: standings });
        });
        await page.route(`${standingsUrl}/virtual/json*`, async (route) => {
            const response = await route.fetch();
            const standings = await response.json();
            standings.StandingsData = standings.StandingsData.slice(0, 1);
            standings.StandingsData[0].TotalResult.Score = 20000;
            await route.fulfill({ response, json: standings });
        });
        await openRunningContest(contest, 'virtual');
        const performance = page.locator('#standings-tbody tr').first().locator('td.ext-added').first();
        await expect(performance).toHaveText('-');

        rankPerformances = [1800, 0];
        await refresh();
        await expect(performance).toHaveText('147');

        leadingScore = 15000;
        rankPerformances = [2100, 1700];
        await refresh();
        await expect(performance).toHaveText('2100');
    });

    test('In a heuristic contest, a refresh gets the history of a user who has just submitted', async () => {
        const historiesUrl = 'https://raw.githubusercontent.com/**/ahc065_rounded_perf_history.json';
        await page.route(historiesUrl, async (route) => {
            const newUser = await page.evaluate(
                () => (window as any).vueStandings.standings.StandingsData[0].UserScreenName,
            );
            const response = await route.fetch();
            const histories = await response.json();
            delete histories[newUser];
            await route.fulfill({ response, json: histories });
        });
        await openRunningContest('ahc065');
        const newUserCells = page.locator('#standings-tbody tr').first().locator('td.ext-added');
        await expect(newUserCells).toHaveText([/^\d+$/, '-', '-']);

        await page.unroute(historiesUrl);
        await refresh();
        await expect(newUserCells).toHaveText([/^\d+$/, /^[+\-±]\d+$/, /\d+$/]);
    });

    test('A slow heuristic metadata download cannot overwrite a newer refresh', async () => {
        await openRunningContest('ahc065');
        await expect(page.locator('#standings-tbody td.ext-added').first()).toBeVisible();
        const finalWeight = await page.evaluate(async () => {
            const standings = { StandingsData: [{ UserScreenName: 'viewer', IsRated: true, TotalResult: { Count: 1 } }] };
            const table = Object.create(HeuristicPredictedStandingTable.prototype);
            Object.assign(table, {
                roundedPerfHistories: { viewer: [[1200], ['ahc064']] },
                heuristicContests: { ahc065: { weight: 0.5 } },
                rank2Perf: [1600],
                lastRefreshOrder: 0,
                shownRefreshOrder: 0,
            });
            Object.defineProperty(table, 'standings', { value: standings, writable: true });

            const originalPerformanceFetch = Contest.prototype.fetchPredictedPerfArr;
            const originalCatalogFetch = Contest.prototype.getHeuristicContestList;
            let reportCatalogRequest!: () => void;
            let sendOldCatalog!: (catalog: object) => void;
            const oldCatalogRequested = new Promise<void>((resolve) => {
                reportCatalogRequest = resolve;
            });
            const oldCatalog = new Promise<object>((resolve) => {
                sendOldCatalog = resolve;
            });
            try {
                Contest.prototype.fetchPredictedPerfArr = async () => [1600];
                Contest.prototype.getHeuristicContestList = () => {
                    reportCatalogRequest();
                    return oldCatalog;
                };
                const oldRefresh = table.refreshStandings(standings);
                await oldCatalogRequested;
                Contest.prototype.getHeuristicContestList = async () => ({ ahc064: { weight: 0.5 } });
                await table.refreshStandings(standings);
                sendOldCatalog({ ahc064: { weight: 1 } });
                await oldRefresh;
                return table.heuristicContests.ahc064.weight;
            } finally {
                Contest.prototype.fetchPredictedPerfArr = originalPerformanceFetch;
                Contest.prototype.getHeuristicContestList = originalCatalogFetch;
            }
        });
        expect(finalWeight).toBe(0.5);
    });

    test('In a heuristic contest, tied users have the average performance of their places', async () => {
        // A stale file is missing the last two places of the last tie.
        const performancesUrl = 'https://raw.githubusercontent.com/**/ahc065_ranking_to_perf.json';
        let complete = false;
        let nullEntry = false;
        await page.route(performancesUrl, async (route) => {
            const response = await route.fetch();
            const performances = await response.json();
            if (nullEntry) performances[performances.length - 1] = null;
            await route.fulfill({ response, json: complete ? performances : performances.slice(0, -2) });
        });
        await openRunningContest('ahc065');
        await page.locator('#standings-tbody tr').first().waitFor();
        const { tiedUser, officialPerformance } = await page.evaluate(async () => {
            const { vueStandings, positivize } = window as any;
            const tiedUser = vueStandings.standings.StandingsData.find(
                (user: any) => user.TotalResult.Count > 0 && user.TotalResult.Score === 0,
            ).UserScreenName;
            const results = await (await fetch('/contests/ahc065/results/json')).json();
            const result = results.find((result: any) => result.UserScreenName === tiedUser);
            return { tiedUser, officialPerformance: positivize(result.Performance) };
        });
        await showPageOf(tiedUser);
        const performance = userRow(tiedUser).locator('td.ext-added').first();
        await expect(performance).toHaveText('-');

        complete = true;
        await refresh();
        await expect(performance).toHaveText(String(officialPerformance));

        nullEntry = true;
        await refresh();
        await expect(performance).toHaveText('-');
    });

    test('In an algorithm contest, the prediction from the last rating is close to the one from the history', async () => {
        await openRunningContest('abc487');
        // The first contest, a rating under 400 (AtCoder does not show its original value), and a high one.
        for (const history of [[], [300, 200, 350], [1900, 2100, 2000, 1800]]) {
            const { fromLastRating, fromHistory } = await page.evaluate((history) => {
                const table = AlgoPredictedStandingTable.prototype;
                const lastRating = history.length > 0 ? calc_rating(history.toReversed()) : 0;
                return {
                    fromLastRating: table.predictNewRatingFromLast(lastRating, 1600, history.length),
                    fromHistory: table.calculateRatingFromPerfArr(history, 1600),
                };
            }, history);
            expect(Math.abs(fromLastRating - fromHistory)).toBeLessThanOrEqual(2);
        }
    });

    test('Each division of a heuristic contest has its own performances, also after a refresh', async () => {
        for (const [division, file, refreshedPerformance] of [
            ['human_only', 'ahc074_ranking_to_perf.json', 2700],
            ['with_ai', 'ahc074_with_ai_ranking_to_perf.json', 2500],
        ] as const) {
            const response = await page.request.get(`${predictionDataUrl}/${file}`);
            expect(response.ok()).toBe(true);
            const [performance] = await response.json();
            await openRunningContest('ahc074', division);
            const cells = page.locator('#standings-tbody tr').first().locator('td.ext-added');
            await expect(cells).toHaveText([String(performance), /^[+\-±]\d+$/, /\d+$/]);

            await page.route(`https://raw.githubusercontent.com/**/${file}`, (route) =>
                route.fulfill({ json: Array(2000).fill(refreshedPerformance) }),
            );
            await refresh();
            await expect(cells.first()).toHaveText(String(refreshedPerformance));
        }
    });

    test('An open standings page switches to official results and ignores a pending prediction', async () => {
        const performanceUrl = 'https://raw.githubusercontent.com/**/abc365_ranking_to_perf.json';
        let finishPrediction!: () => void;
        const pendingPrediction = new Promise<void>((resolve) => {
            finishPrediction = resolve;
        });
        let delayPrediction = false;
        await page.route(performanceUrl, async (route) => {
            if (delayPrediction) await pendingPrediction;
            await route.fulfill({ json: Array(20).fill(1800) });
        });
        let resultsAvailable = false;
        let resultsRequests = 0;
        await page.route('https://atcoder.jp/contests/abc365/results/json', async (route) => {
            resultsRequests++;
            const firstUser = await page.evaluate(() => vueStandings.currentStandings[0].UserScreenName);
            await route.fulfill({
                json: resultsAvailable
                    ? [{ UserScreenName: firstUser, IsRated: true, Performance: 2000, OldRating: 800, NewRating: 1100 }]
                    : [],
            });
        });

        await page.clock.install();
        await openRunningContest('abc365');
        const cells = page.locator('#standings-tbody tr').first().locator('td.ext-added');
        await expect(cells.first()).toHaveText('1800');
        expect(resultsRequests).toBe(0);

        try {
            delayPrediction = true;
            await page.evaluate(() => {
                const atCoder = window as any;
                atCoder.endTime = atCoder.moment(0);
            });
            await Promise.all([page.waitForRequest(performanceUrl), refresh()]);
            await expect.poll(() => resultsRequests).toBe(1);
            await expect(cells.first()).toHaveText('1800');

            resultsAvailable = true;
            await page.clock.fastForward(31_000);
            await expect(cells.first()).toHaveText('2000');
            await expect(cells.nth(1)).toHaveText('+300');
            const response = page.waitForResponse(performanceUrl);
            finishPrediction();
            await (await response).finished();
            await page.clock.fastForward(31_000);
            await expect(cells.first()).toHaveText('2000');
            expect(resultsRequests).toBe(2);
        } finally {
            finishPrediction();
        }
    });
});
