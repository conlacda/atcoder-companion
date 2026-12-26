// Shows what you and your favorites solved after a contest, in grey.
// AtCoder's globals: vueStandings, endTime, userScreenName, isHeuristic.

const waitForStandings = async () => {
    while (!vueStandings.standings || !document.querySelector('#standings-tbody'))
        await sleep(100);
}

(async () => {
    // No practice results on the virtual, extended and team standings.
    const isMainStandingsPage = /^\/contests\/[^/]+\/standings\/?$/.test(window.location.pathname);
    // Heuristic contests: the submissions' scores are not the standings' scores.
    if (!isMainStandingsPage || isHeuristic || !(await getPageUserSettings()).showPracticeSolves)
        return;

    const contestEnd = endTime.unix();
    if (contestEnd > Date.now() / 1000)
        return;

    await waitForStandings();
    const results = new PracticeResults(getContestName(), contestEnd, userScreenName);
    new PracticeTable(results);
})();
