const PREDICTION_DATA_URL = 'https://raw.githubusercontent.com/conlacda/ac-perf-data/refs/heads/main/data';

/**
 * AHC only: the division of this standings page. Only some long contests have divisions.
 * @returns {string|null}
 * - 'human_only': /standings/human_only
 * - 'with_ai': /standings/with_ai
 * - null: the other standings, and all the algorithm contests
 */
const getAhcDivision = (pathname = location.pathname) => {
    const page = /^\/contests\/[^/]+\/standings\/([^/]+)\/?$/.exec(pathname)?.[1];
    if (!page || ['extended', 'virtual', 'team'].includes(page)) return null;
    return page;
};

/**
 * @example
 * getStandingsJsonPath('abc400'); // 'contests/abc400/standings/json'
 * getStandingsJsonPath('ahc074'); // 'contests/ahc074/standings/human_only/json' on /standings/human_only
 */
const getStandingsJsonPath = (contestName) => {
    const division = getAhcDivision();
    const standingsPath = `contests/${contestName}/standings`;
    return division ? `${standingsPath}/${division}/json` : `${standingsPath}/json`;
};

/**
 * AHC only: our data has one file per division. The first division of AtCoder's menu has the contest's own file.
 * @example
 * getAhcDivisionSuffix('ahc074'); // '' on /standings/human_only, the first one: ahc074_ranking_to_perf.json
 * getAhcDivisionSuffix('ahc074'); // '_with_ai' on /standings/with_ai: ahc074_with_ai_ranking_to_perf.json
 */
const getAhcDivisionSuffix = (contestName) => {
    const division = getAhcDivision();
    if (!division) return '';
    // The links with a "?" change the language.
    const links = document.querySelectorAll(`a[href^="/contests/${contestName}/standings/"]:not([href*="?"])`);
    const firstDivision = Array.from(links, (link) => getAhcDivision(link.pathname)).find(Boolean);
    return firstDivision === division ? '' : `_${division}`;
};

class Contest {
    constructor(contestName) {
        this.contestName = contestName;
    }

    async fetchStandingFromAtcoder() {
        const resourceUrl = `https://atcoder.jp/${getStandingsJsonPath(this.contestName)}`;
        let res = await fetchWithRetry(resourceUrl);
        if (res.status !== 200) return { StandingsData: [] };

        res = await res.json();
        return res;
    }

    async fetchVirtualStandingFromAtcoder() {
        const resourceUrl = `https://atcoder.jp/contests/${this.contestName}/standings/virtual/json`;
        let res = await fetchWithRetry(resourceUrl);
        if (res.status !== 200) return [];

        res = await res.json();
        return res;
    }

    async fetchExtendedStandingsFromAtcoder() {
        const resourceUrl = `https://atcoder.jp/contests/${this.contestName}/standings/extended/json`;
        let res = await fetchWithRetry(resourceUrl);
        if (res.status !== 200) return [];

        res = await res.json();
        return res;
    }

    async fetchFinalResultFromAtcoder() {
        const resourceUrl = `https://atcoder.jp/contests/${this.contestName}/results/json`;
        let res = await fetchWithRetry(resourceUrl);
        if (res.status !== 200) return [];

        res = await res.json();
        this.#setPerformanceEqualToNearestUser(res);
        return res;
    }

    // Not cached: the file is 404 in the first minutes, and a cached 404 would stay.
    async fetchPredictedPerfArr(needToCache = false) {
        const resourceUrl = `${PREDICTION_DATA_URL}/${this.contestName}${getAhcDivisionSuffix(this.contestName)}_ranking_to_perf.json`;
        const option = needToCache ? {} : { cache: 'no-store' };
        let res = await fetchWithRetry(resourceUrl, option);
        if (res.status !== 200) return [];

        res = await res.json();
        return res;
    }

    // Everyone's past performances, ~5 MB for 10k users.
    // Algo: {user: perfs[]}; heuristic: {user: [perfs[], contests[]]}.
    async fetchRoundedPerfHistory(needToCache = false) {
        const resourceUrl = `${PREDICTION_DATA_URL}/${this.contestName}_rounded_perf_history.json`;
        const option = needToCache ? {} : { cache: 'no-store' };
        let res = await fetchWithRetry(resourceUrl, option);
        if (res.status !== 200) return {};

        res = await res.json();
        return res;
    }

    // Unrated users have 0: they take the next user's performance. A rated 0 is a real performance.
    #setPerformanceEqualToNearestUser(res) {
        let cur = 0;
        for (let i = res.length - 1; i >= 0; i--) {
            if (res[i].Performance === 0 && !res[i].IsRated) res[i].Performance = cur;
            cur = res[i].Performance;
        }
    }

    // 'algo' unless the name or our data says heuristic (for names like wtf22-day2-open).
    async getContestType() {
        if (
            this.contestName.startsWith('abc') ||
            this.contestName.startsWith('arc') ||
            this.contestName.startsWith('agc')
        ) {
            return 'algo';
        }
        if (this.contestName.includes('ahc')) {
            return 'heuristic';
        }

        const resourceUrl = `${PREDICTION_DATA_URL}/${this.contestName}_contest_type.json`;
        let res = await fetchWithRetry(resourceUrl, { cache: 'no-store' });
        if (res.status === 200) {
            res = await res.json();
            return res.type;
        }
        return 'algo';
    }

    // short_name => contest, for all heuristic contests.
    async getHeuristicContestList() {
        const resourceUrl = `${PREDICTION_DATA_URL}/heuristic_contests.json`;
        let res = await fetchWithRetry(resourceUrl, { cache: 'no-store' });
        let contests = {};
        if (res.status === 200) {
            const contestList = await res.json();
            for (const contest of contestList) {
                contests[contest.short_name] = contest;
            }
        }
        return contests;
    }
}
