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

import {test, expect} from '../fixtures';
import {Page, Locator} from "@playwright/test";

require('dotenv').config({path: './.env'});

test.describe.configure({mode: 'serial'});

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
    showFavOnly: false
};


const showAffiliation = async (show: boolean = true): Promise<void> => {
    tableConfigures.showAffiliation = true;
    if (show)
        await page.evaluate(() => vueStandings.showAffiliation = true);
    else
        await page.evaluate(() => vueStandings.showAffiliation = false);
}

const showRatedOnly = async (show: boolean = true): Promise<void> => {
    tableConfigures.showRatedOnly = true;
    if (show)
        await page.evaluate(() => vueStandings.showRatedOnly = true);
    else
        await page.evaluate(() => vueStandings.showRatedOnly = false);
}

const showFavOnly = async (show: boolean = true): Promise<void> => {
    tableConfigures.showFavOnly = true;
    if (show)
        await page.evaluate(() => vueStandings.showFavOnly = true);
    else
        await page.evaluate(() => vueStandings.showFavOnly = false);
}

const setPerPage = async (perPage: number = 1000): Promise<void> => {
    tableConfigures.perPage = perPage;
    await page.locator('a.standings-per-page').getByText(`${perPage}`, {exact: true}).click();
}

const changePage = async (pageNum: number): Promise<void> => {
    await page.getByRole('link', {name: '2', exact: true}).first().click();
}

const resetSettings = async (): Promise<void> => {
    await setPerPage(tableConfigures.perPage);
    await showAffiliation(false)
    await showRatedOnly(false);
    await showFavOnly(false);
}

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
        match ||= (text === '-'); // -
        expect(match).toBe(true);
    }
}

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
}

/** Show the page of the standings with this user, like AtCoder's page buttons, with all the users. */
const showPageOf = (user: string) => page.evaluate(user => {
    const standings = (window as any).vueStandings;
    standings.showFavOnly = false;
    const index = standings.orderedStandings.findIndex((row: any) => row.UserScreenName === user);
    Object.assign(standings, { page: Math.floor(index / standings.perPage) + 1, watchIndex: -1 });
}, user);

const userRow = (user: string): Locator => page.locator('#standings-tbody tr', { has: page.locator(`a.username[href="/users/${user}"]`) });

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

    test('Users without a performance do not hide the others\'', async (): Promise<void> => {
        // ABC487's 1st is a deleted account, not in AtCoder's results: the first rated user in the results shows its own.
        await page.goto('https://atcoder.jp/contests/abc487/standings');
        await resetSettings();
        const first = await page.evaluate(async () =>
            (await (await fetch('/contests/abc487/results/json')).json()).find((result: any) => result.IsRated));
        await expect(userRow(first.UserScreenName).locator('td.ext-added').first()).toHaveText(String(first.Performance), { timeout: 15_000 });
    });

    test('Rated users show AtCoder\'s performance, 147 for a performance of 0', async (): Promise<void> => {
        // The test account, hoanglong, rated in ABC410: 2211.
        await page.goto('https://atcoder.jp/contests/abc410/standings');
        await page.locator('#standings-tbody tr').first().waitFor();
        await showPageOf('hoanglong');
        await expect(userRow('hoanglong').first().locator('td.ext-added').first()).toHaveText('2211', { timeout: 15_000 });

        // A rated user of ABC487 with a performance of 0, which our code must not take for a missing one.
        await page.goto('https://atcoder.jp/contests/abc487/standings');
        await page.locator('#standings-tbody tr').first().waitFor();
        const zeroUser = await page.evaluate(async () => (await (await fetch('/contests/abc487/results/json')).json())
            .find((result: any) => result.IsRated && result.Performance === 0).UserScreenName);
        await showPageOf(zeroUser);
        await expect(userRow(zeroUser).locator('td.ext-added').first()).toHaveText('147', { timeout: 15_000 });
    });

    test('Unrated users get the average of AtCoder\'s performances around them, without our data', async (): Promise<void> => {
        const ourDataRequests: string[] = [];
        const recordRequest = (request: { url: () => string }) => {
            if (request.url().includes('ranking_to_perf'))
                ourDataRequests.push(request.url());
        };
        page.on('request', recordRequest);
        try {
            await page.goto('https://atcoder.jp/contests/abc487/standings');
            await page.locator('#standings-tbody tr').first().waitFor();
            // The first unrated user of ABC487 between two rated users with different performances, not tied.
            const { user, expected } = await page.evaluate(async () => {
                const results = new Map((await (await fetch('/contests/abc487/results/json')).json()).map((result: any) => [result.UserScreenName, result]));
                const data = (window as any).vueStandings.standings.StandingsData;
                const official = (row: any) => row.IsRated ? results.get(row.UserScreenName)?.Performance : undefined;
                for (let i = 1; i + 1 < data.length; i++) {
                    const [above, row, below] = [data[i - 1], data[i], data[i + 1]];
                    if (row.IsRated || above.Rank === row.Rank || below.Rank === row.Rank)
                        continue;
                    const [up, down] = [official(above), official(below)];
                    if (up !== undefined && down !== undefined && up !== down)
                        return { user: row.UserScreenName, expected: (window as any).positivize(Math.floor((up + down) / 2)) };
                }
                throw new Error('No such user');
            });
            await showPageOf(user);
            await expect(userRow(user).locator('td.ext-added').first()).toHaveText(String(expected), { timeout: 15_000 });

            // Nor after AtCoder's refresh.
            const refreshed = page.waitForResponse(response => response.url().endsWith('/contests/abc487/standings/json'));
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

    test('Old contests with data is not correct', async(): Promise<void> => {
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
        await page.route('https://atcoder.jp/contests/abc365/standings/virtual/json*', async route => {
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
    test('Heuristic contest\'s extended standings table', async () => {
        await page.goto('https://atcoder.jp/contests/ahc033/standings/extended ');
        await resetSettings();
        await setPerPage(1000);
        await testTable();
        await checkIfThereArePerfOnly();
    });
});

test.describe('Test a contest that is not over', () => {
    test('Ask AtCoder for no final results, and predict with the data on GitHub', async () => {
        // ABC487's standings, with its end moved to 2099: AtCoder has no final results for it yet.
        await page.route('https://atcoder.jp/contests/abc487/standings', async route => {
            const response = await route.fetch();
            const body = (await response.text()).replace(/var endTime = moment\("[^"]+"\)/, 'var endTime = moment("2099-01-01T00:00:00+09:00")');
            await route.fulfill({ response, body });
        });
        const requests: string[] = [];
        const recordRequest = (request: { url: () => string }) => requests.push(request.url());
        page.on('request', recordRequest);
        try {
            await page.goto('https://atcoder.jp/contests/abc487/standings');
            await resetSettings();
            await testTable();
            expect(requests.filter(url => url.endsWith('/results/json'))).toEqual([]);
            expect(requests).toContain('https://raw.githubusercontent.com/conlacda/ac-perf-data/main/data/abc487_rounded_perf_history.json');
        } finally {
            page.off('request', recordRequest);
            await page.unrouteAll();
        }
    });

    test('A refresh gets the histories of the users who submitted after the page was opened', async () => {
        // A stand-in for AtCoder's page of a running heuristic contest, and for our data on GitHub.
        const user = (name: string, rank: number, rating: number) =>
            ({ UserScreenName: name, Rank: rank, Rating: rating, IsRated: true, UserIsDeleted: false, TotalResult: { Count: 1 } });
        const history = [[1500, 1500], ['ahc001', 'ahc002']];
        const contest = (name: string, start: string) => ({ short_name: name, start_time: start, duration: 14400, weight: 0.5 });
        const data: Record<string, any> = {
            'heuristic_contests.json': [contest('ahc001', '2098-01-01'), contest('ahc002', '2098-06-01'), contest('ahc999', '2099-01-01')],
            'ahc999_ranking_to_perf.json': [2800, 2000],
            'ahc999_rounded_perf_history.json': { early: history },
        };
        let standings = [user('early', 1, 1500)];
        let historyDownloads = 0;

        await page.route('https://atcoder.jp/contests/ahc999/standings', route => route.fulfill({
            contentType: 'text/html; charset=utf-8',
            body: `<!DOCTYPE html><html><head></head><body>
                <table><thead><tr><th>Rank</th><th>User</th></tr></thead><tbody id="standings-tbody"></tbody></table>
                <script>
                    var userScreenName = '', isHeuristic = true, endTime = {}, getServerTime = () => ({ isAfter: () => false });
                    var vueStandings = {
                        contestScreenName: 'ahc999', isVirtual: false, isExtended: false,
                        update(standings) {
                            this.standings = standings;
                            this.currentStandings = standings.StandingsData;
                            document.querySelector('#standings-tbody').innerHTML = standings.StandingsData
                                .map(user => '<tr id="' + user.UserScreenName + '"><td>' + user.Rank + '</td><td>' + user.UserScreenName + '</td></tr>')
                                .join('') + '<tr><td>FA</td></tr><tr><td>AC</td></tr>';
                        },
                        refresh() {
                            const xhr = new XMLHttpRequest();
                            xhr.open('GET', '/contests/ahc999/standings/json');
                            xhr.onload = () => this.update(JSON.parse(xhr.responseText));
                            xhr.send();
                        },
                    };
                    vueStandings.update(${JSON.stringify({ StandingsData: standings })});
                </script></body></html>`,
        }));
        await page.route('https://atcoder.jp/contests/ahc999/standings/json', route => route.fulfill({ json: { StandingsData: standings } }));
        await page.route('https://raw.githubusercontent.com/conlacda/ac-perf-data/**', route => {
            const file = route.request().url().split('/').pop()!;
            if (file.endsWith('_rounded_perf_history.json'))
                historyDownloads++;
            return route.fulfill({ json: data[file], headers: { 'access-control-allow-origin': '*' } });
        });

        const refresh = () => page.evaluate(() => (window as any).vueStandings.refresh());
        const cells = (name: string) => page.locator(`#${name} td.ext-added`);
        try {
            await page.goto('https://atcoder.jp/contests/ahc999/standings');
            await expect(cells('early')).toHaveText(['2800', /^\+\d+$/, /^1500↗\d+$/]);
            expect(historyDownloads).toBe(1);

            // Everyone has a history: no new download.
            standings = [user('early', 1, 1600)];
            await refresh();
            await expect(cells('early').last()).toHaveText(/^1600/);
            expect(historyDownloads).toBe(1);

            // A new user, not in our data yet: no "±0".
            standings = [user('late', 1, 1500), user('early', 2, 1500)];
            await refresh();
            await expect(cells('late')).toHaveText(['2800', '-', '-']);
            await expect(cells('early').first()).toHaveText('2000');

            // Our data has the new user: the next refresh shows the rating change.
            data['ahc999_rounded_perf_history.json'] = { early: history, late: history };
            await refresh();
            await expect(cells('late')).toHaveText(['2800', /^\+\d+$/, /^1500↗\d+$/]);
            expect(historyDownloads).toBe(3);
        } finally {
            await page.unrouteAll();
        }
    });
});
