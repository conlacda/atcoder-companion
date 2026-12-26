import { test, expect } from '../fixtures';
import { Page } from '@playwright/test';

require('dotenv').config({ path: './.env' });

/**
 * A long heuristic contest with divisions, like AHC074: each division has its standings page and its
 * performances. Stand-ins for AtCoder's pages and for our data on GitHub: no login needed.
 */
test.describe.configure({ mode: 'serial' });

const CONTEST = 'ahc999';
let page: Page;
let requests: string[];

test.beforeAll(async ({ sharedContext: context, extensionId }) => {
    page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/settings.html`);
    await page.locator('#prediction').selectOption('0');
    page.on('request', request => requests?.push(request.url()));
});

test.afterAll(async () => {
    await page.close();
});

test.afterEach(async () => {
    await page.unrouteAll();
});

const user = (name: string, rank: number) =>
    ({ UserScreenName: name, Rank: rank, Rating: 1500, IsRated: true, UserIsDeleted: false, TotalResult: { Count: 1 } });

/** AtCoder's page `path` of the contest: its menu, and a table that its refresh fills like AtCoder's. */
const mockPage = async (path: string, standings: { rows: ReturnType<typeof user>[] }, isOver = false) => {
    const url = `https://atcoder.jp/contests/${CONTEST}/${path}`;
    const links = ['with_ai?lang=ja', 'with_ai?lang=en', 'human_only', 'with_ai', 'extended', 'virtual']
        .map(link => `<a href="/contests/${CONTEST}/standings/${link}">${link}</a>`).join('');
    await page.route(url, route => route.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: `<!DOCTYPE html><html><head></head><body>${links}
            <table><thead><tr><th>Rank</th><th>User</th></tr></thead><tbody id="standings-tbody"></tbody></table>
            <script>
                var userScreenName = '', isHeuristic = true, endTime = {}, getServerTime = () => ({ isAfter: () => ${isOver} });
                var vueStandings = {
                    contestScreenName: '${CONTEST}', isVirtual: null, isExtended: ${path.endsWith('extended') || null},
                    update(standings) {
                        this.standings = standings;
                        this.currentStandings = standings.StandingsData;
                        document.querySelector('#standings-tbody').innerHTML = standings.StandingsData
                            .map(user => '<tr id="' + user.UserScreenName + '"><td>' + user.Rank + '</td><td>' + user.UserScreenName + '</td></tr>')
                            .join('') + '<tr><td>FA</td></tr><tr><td>AC</td></tr>';
                    },
                    refresh() {
                        const xhr = new XMLHttpRequest();
                        xhr.open('GET', '/contests/${CONTEST}/${path}/json');
                        xhr.onload = () => this.update(JSON.parse(xhr.responseText));
                        xhr.send();
                    },
                };
                vueStandings.update(${JSON.stringify({ StandingsData: standings.rows })});
            </script></body></html>`,
    }));
    await page.route(`${url}/json`, route => route.fulfill({ json: { StandingsData: standings.rows } }));
    requests = [];
    return url;
};

const mockOurData = (performances: Record<string, number[]>) =>
    page.route('https://raw.githubusercontent.com/conlacda/ac-perf-data/**', route => {
        const file = route.request().url().split('/').pop()!;
        const headers = { 'access-control-allow-origin': '*' };
        const heuristic = (name: string, start: string) => ({ short_name: name, start_time: start, duration: 864000, weight: 1 });
        const history = [[1500, 1500], ['ahc001', 'ahc002']];
        if (file === 'heuristic_contests.json')
            return route.fulfill({ headers, json: [heuristic('ahc001', '2098-01-01'), heuristic('ahc002', '2098-06-01'), heuristic(CONTEST, '2099-01-01')] });
        if (file === `${CONTEST}_rounded_perf_history.json`)
            return route.fulfill({ headers, json: { ann: history, bob: history, cat: history } });
        const table = performances[file];
        return table ? route.fulfill({ headers, json: table }) : route.fulfill({ headers, status: 404 });
    });

const cells = (name: string) => page.locator(`#${name} td.ext-added`);
const ourFiles = () => [...new Set(requests.filter(url => url.includes('ranking_to_perf')).map(url => url.split('/').pop()))];
const TABLES = { [`${CONTEST}_ranking_to_perf.json`]: [2800, 2000], [`${CONTEST}_with_ai_ranking_to_perf.json`]: [2600, 1800] };

for (const { division, file, performances } of [
    { division: 'human_only', file: `${CONTEST}_ranking_to_perf.json`, performances: ['2800', '2000'] },
    { division: 'with_ai', file: `${CONTEST}_with_ai_ranking_to_perf.json`, performances: ['2600', '1800'] },
]) {
    test(`${division}: the division's own performances, also after a refresh`, async () => {
        await mockOurData(TABLES);
        const standings = { rows: [user('ann', 1), user('bob', 2)] };
        await page.goto(await mockPage(`standings/${division}`, standings));
        await expect(cells('ann')).toHaveText([performances[0], /^[+-]\d+$/, /^1500[↗↘]\d+$/]);
        await expect(cells('bob').first()).toHaveText(performances[1]);

        standings.rows = [user('cat', 1), user('ann', 2)];
        await page.evaluate(() => (window as any).vueStandings.refresh());
        await expect(cells('cat')).toHaveText([performances[0], /^[+-]\d+$/, /^1500[↗↘]\d+$/]);
        await expect(cells('ann').first()).toHaveText(performances[1]);
        expect(ourFiles()).toEqual([file]);
    });
}

test('with_ai: no predictions rather than Human Only\'s, while its file does not exist', async () => {
    await mockOurData({ [`${CONTEST}_ranking_to_perf.json`]: [2800, 2000] });
    const answered = page.waitForResponse(response => response.url().endsWith(`${CONTEST}_with_ai_ranking_to_perf.json`));
    await page.goto(await mockPage('standings/with_ai', { rows: [user('ann', 1), user('bob', 2)] }));
    expect((await answered).status()).toBe(404);
    await page.waitForTimeout(500);
    await expect(page.locator('.ext-added')).toHaveCount(0);
});

const result = (name: string, performance: number, division: number, isRated = true) =>
    ({ UserScreenName: name, Performance: performance, IsRated: isRated, Division: division, OldRating: 1500, NewRating: 1500 });

test('Extended standings: each user\'s own performance with divisions, by position without', async () => {
    // Everyone is there: bob won With AI, ann Human Only with a lower score, dan joined after the contest.
    const standings = { rows: [user('bob', 1), user('cat', 2), user('dan', 3), user('ann', 4)] };
    let results = [result('ann', 3515, 1), result('bob', 3448, 2), result('cat', 3093, 2)];
    await page.route(`https://atcoder.jp/contests/${CONTEST}/results/json`, route => route.fulfill({ json: results }));
    const url = await mockPage('standings/extended', standings, true);
    await page.goto(url);
    for (const [name, performance] of [['bob', '3448'], ['cat', '3093'], ['dan', '-'], ['ann', '3515']])
        await expect(cells(name).first()).toHaveText(performance);

    results = results.map(result => ({ ...result, Division: 0 }));
    await page.goto(url);
    for (const [name, performance] of [['bob', '3515'], ['cat', '3448'], ['dan', '3093']])
        await expect(cells(name).first()).toHaveText(performance);
});
