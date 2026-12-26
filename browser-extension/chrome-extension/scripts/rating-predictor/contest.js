/**
 * Long heuristic contests can have divisions, each with its own standings: /standings/human_only and
 * /standings/with_ai.
 * @returns {string} This page's division, '' on the other pages.
 */
const getDivision = () => {
    const page = /^\/contests\/[^/]+\/standings\/([^/]+)\/?$/.exec(location.pathname)?.[1] ?? '';
    return ['extended', 'virtual', 'team'].includes(page) ? '' : page;
};

const getStandingsJsonPath = (contestName) => {
    const division = getDivision();
    return `contests/${contestName}/standings/${division ? `${division}/` : ''}json`;
};

/** Our data has one file per division. The first division of AtCoder's menu has the contest's own file. */
const getDivisionSuffix = (contestName) => {
    const division = getDivision();
    if (!division)
        return '';
    const standings = `/contests/${contestName}/standings/`;
    const links = Array.from(document.querySelectorAll('a[href]'), a => a.getAttribute('href'));
    const first = links.find(href => href.startsWith(standings) && !href.includes('?'));
    return first === standings + division ? '' : `_${division}`;
};

class Contest {
    constructor(contestName) {
        this.contestName = contestName;
    }

    async fetchStandingFromAtcoder() {
        const resourceUrl = `https://atcoder.jp/${getStandingsJsonPath(this.contestName)}`;
        let res = await fetchWithRetry(resourceUrl);
        if (res.status !== 200)
            return [];

        res = await res.json();
        return res;
    }

    async fetchVirtualStandingFromAtcoder() {
        const resourceUrl = `https://atcoder.jp/contests/${this.contestName}/standings/virtual/json`;
        let res = await fetchWithRetry(resourceUrl);
        if (res.status !== 200)
            return [];

        res = await res.json();
        return res;
    }

    async fetchExtendedStandingsFromAtcoder() {
        const resourceUrl = `https://atcoder.jp/contests/${this.contestName}/standings/extended/json`;
        let res = await fetchWithRetry(resourceUrl);
        if (res.status !== 200)
            return [];

        res = await res.json();
        return res;
    }

    async fetchFinalResultFromAtcoder() {
        const resourceUrl = `https://atcoder.jp/contests/${this.contestName}/results/json`;
        let res = await fetchWithRetry(resourceUrl);
        if (res.status !== 200)
            return [];

        res = await res.json();
        this.#setPerformanceEqualToNearestUser(res);
        return res;
    }

    // Not cached: the file is 404 in the first minutes, and a cached 404 would stay.
    async fetchPredictedPerfArr(needToCache = false) {
        const resourceUrl = `https://raw.githubusercontent.com/conlacda/ac-perf-data/main/data/${this.contestName}${getDivisionSuffix(this.contestName)}_ranking_to_perf.json`;
        const option = (needToCache) ? {} : { cache: "no-store" };
        let res = await fetchWithRetry(resourceUrl, option);
        if (res.status !== 200)
            return [];

        res = await res.json();
        return res;
    }

    // Everyone's past performances, ~5 MB for 10k users.
    // Algo: {user: perfs[]}; heuristic: {user: [perfs[], contests[]]}.
    async fetchRoundedPerfHistory(needToCache = false) {
        const resourceUrl = `https://raw.githubusercontent.com/conlacda/ac-perf-data/main/data/${this.contestName}_rounded_perf_history.json`;
        const option = (needToCache) ? {} : { cache: "no-store" };
        let res = await fetchWithRetry(resourceUrl, option);
        if (res.status !== 200)
            return [];

        res = await res.json();
        return res;
    }

    // Unrated users have 0: they take the next user's performance. A rated 0 is a real performance.
    #setPerformanceEqualToNearestUser(res) {
        let cur = 0;
        for (let i = res.length - 1; i >= 0; i--) {
            if (res[i].Performance === 0 && !res[i].IsRated)
                res[i].Performance = cur;
            cur = res[i].Performance;
        }
    }

    // 'algo' unless the name or our data says heuristic (for names like wtf22-day2-open).
    async getContestType() {
        if (this.contestName.startsWith("abc")
            || this.contestName.startsWith("arc")
            || this.contestName.startsWith("agc")) {
            return "algo";
        }
        if (this.contestName.includes("ahc")) {
            return "heuristic";
        }

        const resourceUrl = `https://raw.githubusercontent.com/conlacda/ac-perf-data/main/data/${this.contestName}_contest_type.json`;
        let res = await fetchWithRetry(resourceUrl, { cache: "no-store" });
        if (res.status === 200) {
            res = await res.json();
            return res.type;
        }
        return 'algo';
    }

    // short_name => contest, for all heuristic contests.
    async getHeuristicContestList() {
        const resourceUrl = `https://raw.githubusercontent.com/conlacda/ac-perf-data/refs/heads/main/data/heuristic_contests.json`;
        let res = await fetchWithRetry(resourceUrl, { cache: "no-store" });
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
