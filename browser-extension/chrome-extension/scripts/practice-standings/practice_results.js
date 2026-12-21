// AtCoder allows about 1 request per 0.7 s.
const PAUSE_MS = 1000;
const MAX_USERS_PER_LOAD = 30;
const CACHE_MS = 60 * 60 * 1000;
// atcoder.jp's localStorage: about 5 MB, not covered by unlimitedStorage.
const KEEP_MS = 24 * 60 * 60 * 1000;
// Rows per page of AtCoder's submissions.
const PAGE_SIZE = 20;
// Pages per user at most: shared accounts like vjudge1 have thousands of submissions.
const MAX_PAGES = 5;

// What users solved after a contest, saved in localStorage.
class PracticeResults {
    /**
     * @param {string} contest - Like "abc487".
     * @param {number} contestEnd - Unix time in seconds.
     * @param {string} loggedInUser
     */
    constructor(contest, contestEnd, loggedInUser) {
        PracticeResults.removeOldResults();

        this.contest = contest;
        this.contestEnd = contestEnd;
        this.loggedInUser = loggedInUser;
        /** @type {Map<string, Object<string, number>>} user => task => best score */
        this.results = new Map();
        /** @type {Map<string, number>} user => when the results were saved */
        this.savedTimes = new Map();
        /** @type {Set<string>} users loaded or queued since the page was opened */
        this.requestedUsers = new Set();
        // Loads one user after the other.
        this.loading = Promise.resolve();
        this.requestCount = 0;
        this.failed = false;

        const keyPrefix = this.cacheKey('');
        for (const key of Object.keys(localStorage).filter(key => key.startsWith(keyPrefix))) {
            const saved = JSON.parse(localStorage.getItem(key));
            const user = key.slice(keyPrefix.length);
            this.results.set(user, saved.points);
            this.savedTimes.set(user, saved.time);
        }
    }

    /**
     * @param {string} user
     * @returns {Object<string, number>} task => best score
     */
    get(user) {
        return this.results.get(user) ?? {};
    }

    /**
     * Loads the users not saved within the hour, never loaded first, 30 per page load at most.
     * @param {string[]} users
     * @param {() => void} onLoad - Called after each user.
     */
    load(users, onLoad) {
        const savedTime = user => this.savedTimes.get(user) ?? 0;
        const usersToLoad = users
            .filter(user => !this.requestedUsers.has(user) && Date.now() - savedTime(user) >= CACHE_MS)
            .sort((a, b) => savedTime(a) - savedTime(b))
            .slice(0, MAX_USERS_PER_LOAD - this.requestedUsers.size);
        for (const user of usersToLoad) {
            this.requestedUsers.add(user);
            this.loading = this.loading.then(() => this.loadUser(user, onLoad));
        }
    }

    /**
     * Stops at the first error: AtCoder may be limiting the request rate.
     * @param {string} user
     * @param {() => void} onLoad
     */
    async loadUser(user, onLoad) {
        if (this.failed)
            return;

        try {
            const points = await this.fetchPoints(user);
            this.results.set(user, points);
            localStorage.setItem(this.cacheKey(user), JSON.stringify({ time: Date.now(), points }));
        } catch (error) {
            console.error(`Failed to load the practice results of ${user}:`, error);
            this.failed = true;
            return;
        }
        onLoad();
    }

    static removeOldResults() {
        for (const key of Object.keys(localStorage)) {
            if (key.startsWith('practice-results:') && Date.now() - JSON.parse(localStorage.getItem(key)).time > KEEP_MS)
                localStorage.removeItem(key);
        }
    }

    /** @param {string} user */
    cacheKey(user) {
        return `practice-results:${this.loggedInUser}:${this.contest}:${user}`;
    }

    /**
     * Reads the accepted submissions, newest first, back to the contest's end (5 pages at most).
     * @param {string} user
     * @returns {Promise<Object<string, number>>} task => best score
     */
    async fetchPoints(user) {
        /** @type {Object<string, number>} */
        const points = {};
        for (let page = 1; page <= MAX_PAGES; page++) {
            const submissions = await this.fetchSubmissions(user, page);
            for (const { time, task, score } of submissions) {
                if (time < this.contestEnd)
                    return points;
                points[task] = Math.max(points[task] ?? 0, score);
            }
            if (submissions.length < PAGE_SIZE)
                return points;
        }
        return points;
    }

    /**
     * @param {string} user
     * @param {number} page
     * @returns {Promise<{time: number, task: string, score: number}[]>}
     */
    async fetchSubmissions(user, page) {
        if (this.requestCount++ > 0)
            await sleep(PAUSE_MS);

        const url = `/contests/${this.contest}/submissions?f.User=${user}&f.Status=AC&page=${page}`;
        const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
        if (!response.ok)
            throw new Error(`Failed to fetch ${url}: HTTP ${response.status}`);

        // Not the submissions page (login, maintenance): keep the saved results.
        const html = new DOMParser().parseFromString(await response.text(), 'text/html');
        if (!html.querySelector(`form[action="/contests/${this.contest}/submissions"]`))
            throw new Error(`Not a submissions page: ${response.url}`);

        return [...html.querySelectorAll('td.submission-score')].map(scoreCell => {
            const row = scoreCell.closest('tr');
            return {
                time: moment(row.querySelector('time').textContent).unix(),
                task: row.querySelector('a[href*="/tasks/"]').getAttribute('href').split('/').pop(),
                score: Number(scoreCell.textContent),
            };
        });
    }
}
