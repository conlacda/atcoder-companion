class Contest {
    constructor(contestName) {
        this.contestName = contestName;
    }

    async fetchStandingFromAtcoder() {
        const resourceUrl = `https://atcoder.jp/contests/${this.contestName}/standings/json`;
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

    /**
     * Fetch the performance array which is predicted by backend server
     * Do not to cache, because the size of this file is pretty small (an integer array of around 10k elements)
     * But maybe it should be cached to improve performance.
     * The reason to not cache here is at the first 10 minutes, the backend fetch data then calculate the predicted data
     * If the extension send a request without specifying no-cache, the browser will return 404 response from cache
     * If need to cache, cache for algo contests only, do not cache for heuristic contests
     * because the number of participants is not fixed until the contest ends.
     */
    async fetchPredictedPerfArr(needToCache = false) {
        const resourceUrl = `https://raw.githubusercontent.com/conlacda/ac-perf-data/main/data/${this.contestName}_ranking_to_perf.json`;
        const option = (needToCache) ? {} : { cache: "no-store" }; // headers: { 'Cache-Control': 'max-age=120' }
        let res = await fetchWithRetry(resourceUrl, option);
        if (res.status !== 200)
            return [];

        res = await res.json();
        return res;
    }

    /**
     * Fetch the rounded performance history of all participants before contest, the data of a contest with 10k users is about 5MB.
     * Note that the file format of the algo and heuristic contests are different
     * an algo contest contains a map of user to perf array [p1, p2, ...]
     * but a heuristic contest contains a map of user to pert array and rated contests [[p1, p2, ...], [contest1, contest2, ...]]
     */
    async fetchRoundedPerfHistory(needToCache = false) {
        const resourceUrl = `https://raw.githubusercontent.com/conlacda/ac-perf-data/main/data/${this.contestName}_rounded_perf_history.json`;
        const option = (needToCache) ? {} : { cache: "no-store" }; // headers: { 'Cache-Control': 'max-age=120' }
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

    /**
     * Retrieves the type of contest.
     * Sometimes we can not know the type of contest if the contest has an unusual name like wtf22-day2-open,...
     * @default 'algo'
     * @returns {string} The type of contest, which can be either "heuristic" or "algo".
     */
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
        let res = await fetchWithRetry(resourceUrl, { cache: "no-store" }); // headers: { 'Cache-Control': 'max-age=120' }
        if (res.status === 200) {
            res = await res.json();
            return res.type;
        }
        return 'algo';
    }

    /**
     * Fetch a list of information of all heuristic contests.
     * @returns {object[]}
     */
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
