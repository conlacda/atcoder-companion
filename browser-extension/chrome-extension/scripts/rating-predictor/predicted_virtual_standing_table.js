// Virtual standings without AtCoder's final results: performances from our data.
class PredictedVirtualStandingTable extends StandingTable {
    constructor(virtualStandings, standings, rank2Perf) {
        super();
        this.virtualStandings = virtualStandings;
        this.standings = standings;
        this.rank2Perf = rank2Perf;
        this.calPerfAndRating();
        this.fillDataToColumns();
    }

    async refreshVirtualStandings(virtualStandings) {
        this.lastRefreshOrder++;
        const refreshOrder = this.lastRefreshOrder;
        const contest = new Contest(getContestName());
        const [standings, rank2Perf] = await Promise.all([
            contest.fetchStandingFromAtcoder().catch(() => null),
            contest.fetchPredictedPerfArr().catch(() => []),
        ]);
        if (this.disposed || refreshOrder < this.shownRefreshOrder) return;

        this.shownRefreshOrder = refreshOrder;
        this.standings = standings;
        this.rank2Perf = rank2Perf;
        super.refreshVirtualStandings(virtualStandings);
    }

    calPerfAndRating() {
        // Map (score, elapsed) to performance
        const standingsData = this.standings?.StandingsData ?? [];
        const sep = standingsData
            .filter((user) => user.IsRated)
            .map(({ TotalResult }, i) => ({
                score: TotalResult.Score,
                elapsed: TotalResult.Elapsed,
                performance: this.rank2Perf[i],
            }));

        // Predict performance of (score, time) in virtualStandings
        this.perfRatingData = new Map();
        let pointer = 0;
        for (let i = 0; i < this.virtualStandings.StandingsData.length; i++) {
            const score = this.virtualStandings.StandingsData[i].TotalResult.Score;
            const elapsed = this.virtualStandings.StandingsData[i].TotalResult.Elapsed;
            while (pointer < sep.length && score < sep[pointer].score) {
                pointer++;
            }
            while (pointer < sep.length && score == sep[pointer].score && elapsed > sep[pointer].elapsed) {
                pointer++;
            }
            const userScreenName = this.virtualStandings.StandingsData[i].UserScreenName;
            const performance = sep[pointer]?.performance;
            this.perfRatingData.set(userScreenName, {
                performance: Number.isFinite(performance) ? positivize(performance) : '-',
                userScreenName: userScreenName,
                oldRating: 0,
                newRating: 0,
                isRated: false,
            });
        }
    }
}
