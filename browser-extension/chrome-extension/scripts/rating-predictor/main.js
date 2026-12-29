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

(async () => {
    const userSettings = await getPageUserSettings();
    if (userSettings.prediction === USER_SETTINGS.PREDICT.DISABLED) return;

    const contest = new Contest(getContestName());
    await waitForElm('table');

    // AtCoder's own check (standings.js); the final results come after the end. We ask for them only when the
    // page loads: some contests never get any, so asking again and again would never stop.
    const isContestOver = getServerTime().isAfter(endTime);
    const fixedResult = isContestOver ? await contest.fetchFinalResultFromAtcoder() : [];
    if (isVirtualStandingPage()) {
        const standings = await contest.fetchStandingFromAtcoder().catch(() => ({ StandingsData: [] }));
        if (fixedResult.length > 0) {
            // https://img.atcoder.jp/public/a68b1c6/js/standings.js
            const virtualStandings = isVuePresent('standings')
                ? vueStandings.standings
                : await contest.fetchVirtualStandingFromAtcoder();
            new VirtualStandingTable(virtualStandings, standings, fixedResult);
        } else {
            // Predict perf on the virtual standing page without the final result from Atcoder
            const rank2Perf = await contest.fetchPredictedPerfArr().catch(() => []);
            const virtualStandings = isVuePresent('standings')
                ? vueStandings.standings
                : await contest.fetchVirtualStandingFromAtcoder();
            new PredictedVirtualStandingTable(virtualStandings, standings, rank2Perf);
        }
    } else if (isExtendedStandingPage()) {
        const extendedStandings = isVuePresent('standings')
            ? vueStandings.standings
            : await contest.fetchExtendedStandingsFromAtcoder();
        new ExtendedStandingTable(extendedStandings, fixedResult);
    } else {
        /**
         * Trick: after a contest, in order to check the accuracy of the prediction
         * comment FixedStandingTable then use AlgoPredictedStandingTable to predict.
         * Now the rating changes will be the difference between prediction and reality.
         */
        if (fixedResult.length > 0) {
            const standings = isVuePresent('standings')
                ? vueStandings.standings
                : await contest.fetchStandingFromAtcoder();
            new FixedStandingTable(standings, fixedResult);
        } else {
            if (userSettings.prediction === USER_SETTINGS.PREDICT.PAST_CONTESTS_ONLY) return;
            // Set up the table while the first prediction file is still being generated.
            const [rank2Perf, contest_type, roundedPerfHistories] = await Promise.all([
                contest.fetchPredictedPerfArr().catch(() => []),
                contest.getContestType(),
                contest.fetchRoundedPerfHistory().catch(() => ({})),
            ]);

            const standings = isVuePresent('standings')
                ? vueStandings.standings
                : await contest.fetchStandingFromAtcoder();
            if (joinedAsRatedUser(standings, userScreenName) && !(userScreenName in roundedPerfHistories)) {
                const history = await getPerfHistory(userScreenName, contest_type).catch(() => null);
                if (history) roundedPerfHistories[userScreenName] = history;
            }
            if (contest_type === 'algo') {
                new AlgoPredictedStandingTable(roundedPerfHistories, rank2Perf, standings);
            } else if (contest_type === 'heuristic') {
                const heuristicContests = await contest.getHeuristicContestList().catch(() => ({}));
                new HeuristicPredictedStandingTable(roundedPerfHistories, rank2Perf, standings, heuristicContests);
            }
        }
    }
})();
