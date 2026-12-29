/**
 * Takes the OFF/ON screenshots of the settings page, in English and Japanese, with the extension on
 * AtCoder's pages (logged out). Run it again when a feature looks different:
 *     xvfb-run -a node tools/settings_screenshots.cjs [setting...]
 * A red rectangle in the ON one shows what changes.
 * AtCoder shows the standings to logged-in users only: they are made here, with invented users.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const EXTENSION = path.join(__dirname, '../../chrome-extension');
const CONTEST = 'https://atcoder.jp/contests/abc489';
const OFF = {
    prediction: 2,
    testcaseSize: 0,
    showDownloadTestcasesButton: 0,
    showPracticeSolves: 0,
    showTaskDifficulty: 0,
    hideTaskDifficultyInVirtual: 1,
    showSubmitBtnsInTaskPrint: 0,
};
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** The task list's page, for a logged-in user, with another content. */
const pageOf = (html, content) =>
    html
        .replace('var userScreenName = ""', 'var userScreenName = "you"')
        .replace(
            /(<div id="main-container"[\s\S]*?<\/ul>\s*<\/div>)[\s\S]*?(<\/div>\s*<\/div>\s*<hr>)/,
            (_, tabs, end) => `${tabs}<div class="col-sm-12">${content}</div>${end}`,
        );

const USERS = [
    ['snuke', 'orange', 2510, 2538, 2400, [100, 200, 300, 400, 450, 525, 625], '48:12'],
    ['takahashi', 'blue', 1712, 1741, 1980, [100, 200, 300, 400, 450, 525], '71:03'],
    ['you', 'cyan', 1395, 1422, 1656, [100, 200, 300, 400], '39:47'],
    ['aoki', 'green', 1105, 1088, 921, [100, 200, 300], '52:30'],
];
const standings = (html, language) => {
    const task = (index) => `abc489_${'abcdefg'[index]}`;
    const cell = (points, time) =>
        points ? `<p><span class="standings-ac">${points}</span></p><p>${time}</p>` : '<p><span>-</span></p>';
    const rows = USERS.map(
        ([user, color, , , , points, time], index) => `<tr>
        <td class="standings-rank">${index * 311 + 24}</td>
        <td class="standings-username"><a class="username" href="/users/${user}"><span class="user-${color}">${user}</span></a></td>
        <td class="standings-result"><p><span class="standings-score">${points.reduce((sum, p) => sum + p, 0)}</span></p><p>${time}</p></td>
        ${[0, 1, 2, 3, 4, 5, 6].map((i) => `<td class="standings-result">${cell(points[i], `${(i + 1) * (index + 3)}:${10 + i * 7}`)}</td>`).join('')}</tr>`,
    ).join('');
    const heads = language === 'ja' ? ['順位', 'ユーザ', '得点'] : ['Rank', 'User', 'Score'];
    const data = USERS.map(([user, , oldRating, , , points], index) => ({
        UserScreenName: user,
        Rank: index + 1,
        IsRated: true,
        OldRating: oldRating,
        Rating: oldRating,
        Competitions: 30,
        TotalResult: { Count: points.length, Score: 1 },
        TaskResults: Object.fromEntries(points.map((p, i) => [task(i), { Score: p * 100, Count: 1 }])),
    }));
    return pageOf(
        html,
        `<script>
            var isHeuristic = false, contestScreenName = 'abc489';
            var toScoreString = x => String(x / 100);
            var vueStandings = { standings: { StandingsData: ${JSON.stringify(data)}, TaskInfo: ${JSON.stringify([0, 1, 2, 3, 4, 5, 6].map((i) => ({ TaskScreenName: task(i) })))} },
                currentStandings: ${JSON.stringify(data)}, contestScreenName, favSet: new Set(['aoki']), showFavBtn: false };
        </script>
        <div class="panel panel-default table-responsive"><table class="table table-bordered table-hover th-center td-center td-middle"><thead><tr>
            ${[...heads, 'A', 'B', 'C', 'D', 'E', 'F', 'G'].map((head) => `<th>${head}</th>`).join('')}</tr></thead>
        <tbody id="standings-tbody">${rows}<tr></tr><tr></tr></tbody></table></div>`,
    );
};

/**
 * The key of each setting: the pages to open, the settings to turn on, and what to show. mark: what changes, in one
 * rectangle for each list of elements, or for each element with markEach.
 */
const SCREENSHOTS = {
    prediction: {
        url: `${CONTEST}/standings`,
        on: { prediction: 0 },
        clip: ['thead', '#standings-tbody tr:nth-child(4)'],
        ready: '.ext-added',
        mark: ['th.ext-added', '#standings-tbody tr:nth-child(-n+4) .ext-added'],
    },
    showTaskDifficulty: {
        url: `${CONTEST}/tasks`,
        on: { showTaskDifficulty: 1 },
        clip: '#main-container table',
        ready: 'table .user-red',
        mark: ['#main-container tbody td:nth-child(2) a'],
    },
    showSubmitBtnsInTaskPrint: {
        url: `${CONTEST}/tasks_print`,
        on: { showSubmitBtnsInTaskPrint: 1 },
        ready: '.ext-submit',
        markEach: '.ext-submit',
        clip: { height: 235 },
        viewport: { width: 640, height: 900 },
    },
    showPracticeSolves: {
        url: `${CONTEST}/standings`,
        on: { showPracticeSolves: 1 },
        clip: ['thead', '#standings-tbody tr:nth-child(4)'],
        ready: '.ext-practice-score',
        markEach: '.ext-practice-score a',
    },
    testcaseSize: {
        url: 'https://atcoder.jp/contests/abc298/tasks/abc298_a',
        on: { testcaseSize: 512 },
        mark: ['#task-statement > .part, #task-statement > hr'],
        clip: { height: 275 },
        viewport: { width: 640, height: 900 },
    },
    showDownloadTestcasesButton: {
        url: 'https://atcoder.jp/contests/abc298/tasks/abc298_a',
        on: { showDownloadTestcasesButton: 1 },
        ready: '#dltc',
        markEach: '#dltc',
        clip: 'title',
        viewport: { width: 820, height: 900 },
    },
};

/** The part of the page to show, in the viewport. */
const findClip = (page, clip) =>
    page.evaluate(async (clip) => {
        const box = (element) => element.getBoundingClientRect();
        const visible = (selector) =>
            [...document.querySelectorAll(selector)].filter(
                (element) => element.offsetParent || getComputedStyle(element).position === 'fixed',
            );
        const scrollTo = async (y) => {
            window.scrollTo(0, y);
            await new Promise((resolve) => setTimeout(resolve, 300));
        };
        const right = box(document.querySelector('#main-container span.h2')?.parentElement ?? document.body).right;
        if (clip === 'title') {
            const title = box(document.querySelector('span.h2'));
            return { x: title.x - 8, y: title.y - 8, width: right - title.x, height: 330 };
        }
        // From the last sample, of the first task on the print page.
        if (clip.height) {
            const statement = document.querySelector('[id^="task-statement"]');
            const sample = [...statement.querySelectorAll('h3')]
                .filter((title) => title.offsetParent && /^(Sample Output|出力例)/.test(title.textContent))
                .at(-1);
            await scrollTo(box(sample).top + scrollY - 80);
            return { x: box(sample).x - 8, y: box(sample).top - 8, width: right - box(sample).x, height: clip.height };
        }
        const elements = [clip].flat().map((selector) => box(visible(selector)[0]));
        const x = Math.min(...elements.map((e) => e.left)),
            y = Math.min(...elements.map((e) => e.top));
        return {
            x,
            y,
            width: Math.max(...elements.map((e) => e.right)) - x,
            height: Math.max(...elements.map((e) => e.bottom)) - y,
        };
    }, clip);

/** Red rectangles around what changes, inside the part to show. */
const drawRectangles = (page, mark, markEach, area) =>
    page.evaluate(
        ({ mark, markEach, area }) => {
            const visible = (selector) =>
                [...document.querySelectorAll(selector)].filter((element) => element.offsetParent);
            const groups = markEach ? visible(markEach).map((element) => [element]) : [mark.flatMap(visible)];
            for (const group of groups) {
                const boxes = group.map((element) => element.getBoundingClientRect());
                const left = Math.max(area.x + 1, Math.min(...boxes.map((box) => box.left)) - 5);
                const top = Math.max(area.y + 1, Math.min(...boxes.map((box) => box.top)) - 5);
                const right = Math.min(area.x + area.width - 1, Math.max(...boxes.map((box) => box.right)) + 5);
                const bottom = Math.min(area.y + area.height - 1, Math.max(...boxes.map((box) => box.bottom)) + 5);
                const rectangle = document.createElement('div');
                rectangle.style.cssText = `position: fixed; z-index: 9999; left: ${left}px; top: ${top}px; width: ${right - left}px; height: ${bottom - top}px;
            box-sizing: border-box; border: 3px solid #e11d48; border-radius: 6px;`;
                document.body.append(rectangle);
            }
        },
        { mark, markEach, area },
    );

(async () => {
    const names = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(SCREENSHOTS);
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'settings-screenshots-'));
    const context = await chromium.launchPersistentContext(profile, {
        headless: false,
        deviceScaleFactor: 2,
        args: ['--ozone-platform=x11', `--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`],
    });
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
    const page = await context.newPage();
    for (const language of ['en', 'ja']) {
        const folder = path.join(EXTENSION, 'images/settings', language);
        fs.mkdirSync(folder, { recursive: true });
        await page.goto(`${CONTEST}/tasks?lang=${language}`);
        const html = await (await page.request.get(`${CONTEST}/tasks`)).text();
        const answer = (body) => (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body });

        for (const name of names) {
            const { url, on, ready, clip, viewport, mark, markEach } = SCREENSHOTS[name];
            await page.setViewportSize(viewport ?? { width: 820, height: 900 });
            await page.unrouteAll();
            await page.route(`${CONTEST}/standings`, answer(standings(html, language)));
            await page.route(`${CONTEST}/results/json`, (route) =>
                route.fulfill({
                    json: USERS.map(([user, , oldRating, newRating, performance], index) => ({
                        UserScreenName: user,
                        IsRated: true,
                        Place: index + 1,
                        Performance: performance,
                        OldRating: oldRating,
                        NewRating: newRating,
                        Competitions: 30,
                    })),
                }),
            );
            if (name === 'showSubmitBtnsInTaskPrint')
                await page.route(
                    `${CONTEST}/tasks`,
                    answer(
                        `<div id="main-container"><table><tbody>${[...'ABCDEFG']
                            .map(
                                (
                                    letter,
                                ) => `<tr><td><a href="/contests/abc489/tasks/abc489_${letter.toLowerCase()}">${letter}</a></td>
                    <td><a href="/contests/abc489/submit?taskScreenName=abc489_${letter.toLowerCase()}">${language === 'ja' ? '提出' : 'Submit'}</a></td></tr>`,
                            )
                            .join('')}</tbody></table></div>`,
                    ),
                );
            // What "you" and your favorite solved after the contest.
            await page.evaluate(() => {
                for (const [user, points] of [
                    ['you', { abc489_e: 450, abc489_f: 525 }],
                    ['aoki', { abc489_d: 400 }],
                ])
                    localStorage.setItem(
                        `practice-results:you:abc489:${user}`,
                        JSON.stringify({ time: Date.now(), points }),
                    );
            });

            for (const [state, changes] of [
                ['off', {}],
                ['on', on],
            ]) {
                await worker.evaluate(
                    (settings) => chrome.storage.local.set({ user_settings: JSON.stringify(settings) }),
                    { ...OFF, ...changes },
                );
                await page.mouse.move(0, 0);
                await page.goto(url);
                if (state === 'on' && ready) await page.locator(ready).first().waitFor();
                await pause(1500);
                // AtCoder's menu and the links to the tasks would cover the page after a scroll.
                await page.addStyleTag({
                    content:
                        '#contest-nav-tabs { position: static !important; } .navbar-fixed-top, .ext-jump-links { visibility: hidden; }',
                });
                const file = path.join(folder, `${name}-${state}`);
                const area = await findClip(page, clip);
                if (state === 'on') await drawRectangles(page, mark ?? [], markEach, area);
                await page.screenshot({ path: `${file}.png`, clip: area });
                execFileSync('python3', [
                    '-c',
                    'import sys; from PIL import Image; Image.open(sys.argv[1] + ".png").convert("RGB").save(sys.argv[1] + ".webp", quality=80, method=6)',
                    file,
                ]);
                fs.rmSync(`${file}.png`);
                console.log(language, name, state);
            }
        }
    }
    await context.close();
    fs.rmSync(profile, { recursive: true, force: true });
})();
