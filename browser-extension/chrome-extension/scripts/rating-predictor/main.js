const waitForElm = (selector) => {
    return new Promise((resolve) => {
        if (document.querySelector(selector)) {
            return resolve(document.querySelector(selector));
        }

        const observer = new MutationObserver((mutations) => {
            if (document.querySelector(selector)) {
                observer.disconnect();
                resolve(document.querySelector(selector));
            }
        });

        // https://stackoverflow.com/a/77855838/492336
        observer.observe(document.body, {
            childList: true,
            subtree: true,
        });
    });
};

const isVuePresent = (property = '') => {
    let present = typeof vueStandings !== 'undefined';
    if (property) present = present && vueStandings.hasOwnProperty(property);
    return present;
};

const isVirtualStandingPage = () => {
    if (isVuePresent() && vueStandings.isVirtual) return vueStandings.isVirtual ?? false;

    const curUrl = window.location.pathname;
    const regex = /contests\/(.*)\/standings\/virtual/gm;
    const match = regex.exec(curUrl);
    return match?.length > 0;
};

const isExtendedStandingPage = () => {
    if (isVuePresent('isExtended')) return vueStandings.isExtended ?? false;

    const curUrl = window.location.pathname;
    const regex = /contests\/(.*)\/standings\/extended/gm;
    const match = regex.exec(curUrl);
    return match?.length > 0;
};

const getContestName = () => {
    if (isVuePresent('contestScreenName')) return vueStandings.contestScreenName;

    const regex = /contests\/(.*)\/standings/gm;
    const match = regex.exec(window.location.pathname);
    return match[1];
};

const joinedAsRatedUser = (standings, userScreenName) => {
    for (let i = 0; i < standings.StandingsData.length; i++) {
        if (standings.StandingsData[i].UserScreenName === userScreenName && standings.StandingsData[i].IsRated) {
            return true;
        }
    }
    return false;
};

const getPerfHistory = async (userScreenName, contest_type) => {
    const res = await fetchWithRetry(
        `https://atcoder.jp/users/${userScreenName}/history/json?contestType=${contest_type}`,
    );
    let userPerfHistory = await res.json();
    userPerfHistory = userPerfHistory.filter((item) => item.IsRated);
    const perfs = userPerfHistory.map((item) => item.Performance);
    if (contest_type == 'algo') return perfs;

    const contests = userPerfHistory.map((item) => item.ContestScreenName.split('.')[0]);
    return [perfs, contests];
};

const USER_SETTINGS = {
    PREDICT: {
        ALWAYS: 0,
        PAST_CONTESTS_ONLY: 1,
        DISABLED: 2,
    },
};

// AtCoder uses the same XHR for manual and automatic refreshes.
const listenStandingsChange = (pathname, onRefresh) => {
    const originalOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (...args) {
        const request = originalOpen.apply(this, args);
        this.addEventListener(
            'load',
            () => {
                if (this.status === 200 && this.responseURL && new URL(this.responseURL).pathname === pathname) {
                    onRefresh(JSON.parse(this.responseText));
                }
            },
            { once: true },
        );
        return request;
    };
};

(async () => {
    const userSettings = await getPageUserSettings();
    if (userSettings.prediction === USER_SETTINGS.PREDICT.DISABLED) return;

    const contestName = getContestName();
    const contest = new Contest(contestName);
    await waitForElm('table');

    const isVirtual = isVirtualStandingPage();
    const isExtended = isExtendedStandingPage();
    const isContestOver = () => getServerTime().isAfter(endTime);
    const fetchFinalResults = () => contest.fetchFinalResultFromAtcoder().catch(() => []);
    const fetchOfficialStandings = () => contest.fetchStandingFromAtcoder().catch(() => ({ StandingsData: [] }));
    let fixedResult = isContestOver() ? await fetchFinalResults() : [];
    let officialStandings = isVirtual ? await fetchOfficialStandings() : null;
    const missingOfficialStandings = (results) =>
        isVirtual && officialStandings.StandingsData.length === 0 && results.some((row) => row.IsRated);
    if (missingOfficialStandings(fixedResult)) fixedResult = [];

    const getVueStandings = () => (isVuePresent('standings') ? vueStandings.standings : null);
    let standings = getVueStandings();
    if (!standings) {
        if (isVirtual) standings = await contest.fetchVirtualStandingFromAtcoder();
        else if (isExtended) standings = await contest.fetchExtendedStandingsFromAtcoder();
        else standings = await contest.fetchStandingFromAtcoder();
    }

    let table;
    const showFinalResults = () => {
        table?.dispose();
        if (isVirtual) {
            table = new VirtualStandingTable(standings, officialStandings, fixedResult);
        } else if (isExtended) {
            table = new ExtendedStandingTable(standings, fixedResult);
        } else {
            table = new FixedStandingTable(standings, fixedResult);
        }
    };

    if (fixedResult.length > 0) {
        showFinalResults();
    } else if (isVirtual) {
        const rank2Perf = await contest.fetchPredictedPerfArr().catch(() => []);
        standings = getVueStandings() ?? standings;
        table = new PredictedVirtualStandingTable(standings, officialStandings, rank2Perf);
    } else if (isExtended) {
        table = new ExtendedStandingTable(standings, fixedResult);
    } else if (userSettings.prediction !== USER_SETTINGS.PREDICT.PAST_CONTESTS_ONLY) {
        const [rank2Perf, contest_type, roundedPerfHistories] = await Promise.all([
            contest.fetchPredictedPerfArr().catch(() => []),
            contest.getContestType(),
            contest.fetchRoundedPerfHistory().catch(() => ({})),
        ]);

        standings = getVueStandings() ?? standings;
        if (joinedAsRatedUser(standings, userScreenName) && !(userScreenName in roundedPerfHistories)) {
            const history = await getPerfHistory(userScreenName, contest_type).catch(() => null);
            if (history) roundedPerfHistories[userScreenName] = history;
        }
        const heuristicContests =
            contest_type === 'heuristic' ? await contest.getHeuristicContestList().catch(() => ({})) : null;
        standings = getVueStandings() ?? standings;
        if (contest_type === 'algo') {
            table = new AlgoPredictedStandingTable(roundedPerfHistories, rank2Perf, standings);
        } else if (contest_type === 'heuristic') {
            table = new HeuristicPredictedStandingTable(roundedPerfHistories, rank2Perf, standings, heuristicContests);
        }
    }

    let checkingFinalResults = false;
    const checkForFinalResults = async () => {
        if (fixedResult.length > 0 || checkingFinalResults || !isContestOver()) return;
        checkingFinalResults = true;
        try {
            const results = await fetchFinalResults();
            if (results.length === 0) return;
            if (isVirtual) officialStandings = await fetchOfficialStandings();
            if (missingOfficialStandings(results)) return;
            fixedResult = results;
            clearInterval(finalResultsPoll);
            showFinalResults();
        } finally {
            checkingFinalResults = false;
        }
    };

    // AtCoder can stop refreshing the standings before publishing the results.
    const finalResultsPoll = fixedResult.length === 0 ? setInterval(checkForFinalResults, 30_000) : undefined;
    const standingsPath =
        isVirtual || isExtended
            ? `contests/${contestName}/standings/${isVirtual ? 'virtual' : 'extended'}/json`
            : getStandingsJsonPath(contestName);
    listenStandingsChange(`/${standingsPath}`, (latestStandings) => {
        standings = latestStandings;
        if (isVirtual) table?.refreshVirtualStandings(standings);
        else table?.refreshStandings(standings);
        checkForFinalResults();
    });
})();
