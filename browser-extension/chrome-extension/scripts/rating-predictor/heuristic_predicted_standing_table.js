// Predicts the ratings during a heuristic contest.
class HeuristicPredictedStandingTable extends StandingTable {
    constructor(roundedPerfHistories, rank2Perf, standings, heuristicContests) {
        super();
        this.roundedPerfHistories = roundedPerfHistories;
        this.rank2Perf = rank2Perf;
        this.heuristicContests = heuristicContests;
        this.perfRatingData = new Map();
        this.standings = standings;
    }

    get standings() {
        return this._standings;
    }

    set standings(newStandings) {
        this._standings = newStandings;
        this.performanceByRank = this.calculatePerformancesByRank();
        this.perfRatingData.clear();
        this.fillDataToColumns();
    }

    // During a heuristic contest, IsRated is true for everyone: rated means submitted.
    isRatedUser(user) {
        return user.IsRated && user.TotalResult.Count > 0;
    }

    // Users enter our data at their first submission.
    needsNewHistories(standings) {
        return standings.StandingsData.some(
            (user) => this.isRatedUser(user) && !(user.UserScreenName in this.roundedPerfHistories),
        );
    }

    async fetchPredictionData(standings) {
        const contestName = getContestName();
        const predictionData = await super.fetchPredictionData(standings);
        const missingHistoryMetadata = standings.StandingsData.some((user) => {
            if (!this.isRatedUser(user)) return false;
            const contestNames = predictionData.roundedPerfHistories[user.UserScreenName]?.[1];
            return Array.isArray(contestNames) && contestNames.some((name) => !this.heuristicContests[name]);
        });
        if (!this.heuristicContests[contestName] || missingHistoryMetadata) {
            const contests = await new Contest(contestName).getHeuristicContestList().catch(() => ({}));
            predictionData.heuristicContests = { ...this.heuristicContests, ...contests };
        }
        return predictionData;
    }

    // Only the users on the page, to keep it fast.
    recalculatePerfAndRating() {
        const displayingUsers = new Set(this.getDisplayingUserList());
        const contestName = getContestName();
        for (let i = 0; i < this.standings.StandingsData.length; i++) {
            const userScreenName = this.standings.StandingsData[i].UserScreenName;
            if (this.perfRatingData.has(userScreenName) || !displayingUsers.has(userScreenName)) {
                continue;
            }
            if (!this.isRatedUser(this.standings.StandingsData[i])) continue;

            const isDeleted = this.standings.StandingsData[i].UserIsDeleted;
            const oldRating = this.standings.StandingsData[i].Rating;
            // Our data is missing, or older than this user: "-" in the 3 columns. 0 is a real performance.
            const perfInContest = this.performanceByRank.get(this.standings.StandingsData[i].Rank);
            if (perfInContest === undefined) continue;

            // Our data has a new user a few minutes after their first submission.
            const history = this.roundedPerfHistories[userScreenName];
            const canPredictRating = Boolean(
                Array.isArray(history?.[1]) &&
                this.heuristicContests[contestName] &&
                history[1].every((name) => this.heuristicContests[name]),
            );
            let newRating = oldRating;
            if (!isDeleted && canPredictRating) {
                const decayedPerfsAndWeights = this.getDecayedPerfsAndWeights(
                    [...history[0], perfInContest],
                    [...history[1], contestName],
                );
                newRating = this.calculateRatingFromPerfArr(decayedPerfsAndWeights);
            }

            this.perfRatingData.set(userScreenName, {
                performance: positivize(perfInContest),
                userScreenName: userScreenName,
                oldRating: oldRating,
                newRating: newRating,
                isRated: canPredictRating,
            });
        }
    }

    /**
     * Tied users have the average performance of their places, rounded to the nearest integer:
     * https://info.atcoder.jp/entry/ahc_rating_v3_en#23-Performance
     * A tie needs a performance for every rated position it occupies.
     * @returns {Map<number, number>} rank => performance
     */
    calculatePerformancesByRank() {
        const rows = this.standings.StandingsData;
        const performances = new Map();
        let rowIndex = 0;
        let performanceIndex = 0;
        while (rowIndex < rows.length) {
            const rank = rows[rowIndex].Rank;
            const firstPosition = performanceIndex;
            let sum = 0;
            do {
                const user = rows[rowIndex++];
                if (!this.isRatedUser(user)) continue;
                const performance = this.rank2Perf[performanceIndex++];
                sum += Number.isFinite(performance) ? performance : NaN;
            } while (rows[rowIndex]?.Rank === rank);

            const positions = performanceIndex - firstPosition;
            if (positions > 0 && Number.isFinite(sum)) {
                performances.set(rank, Math.round(sum / positions));
            }
        }
        return performances;
    }

    // Days between the ends of two contests (Tokyo dates).
    getDiffInDays(contestShortName1, contestShortName2) {
        const contest1 = this.heuristicContests[contestShortName1];
        const contest2 = this.heuristicContests[contestShortName2];

        const datetime1 = new Date(new Date(contest1['start_time']).getTime() + contest1['duration'] * 1000);
        const datetime2 = new Date(new Date(contest2['start_time']).getTime() + contest2['duration'] * 1000);
        const options = { timeZone: 'Asia/Tokyo', year: 'numeric', month: 'numeric', day: 'numeric' };

        const date1 = datetime1.toLocaleDateString('en-US', options);
        const date2 = datetime2.toLocaleDateString('en-US', options);

        return (new Date(date1) - new Date(date2)) / (1000 * 3600 * 24);
    }

    // Decays each performance: p + 150 - 100 * days / 365.
    getDecayedPerfsAndWeights(perfs, contestNames) {
        const lastContest = contestNames[contestNames.length - 1];

        const weights = [];
        for (let i = 0; i < perfs.length; i++) {
            const contest = contestNames[i];
            perfs[i] = perfs[i] + 150 - (100 * this.getDiffInDays(lastContest, contest)) / 365;
            weights.push(this.heuristicContests[contest].weight);
        }
        return [perfs, weights];
    }

    calculateRatingFromPerfArr(decayedPerfsAndWeights) {
        let [perfs, weights] = decayedPerfsAndWeights;
        perfs = perfs.toReversed();
        weights = weights.toReversed();

        const S = 724.4744301;
        let Q = [];
        for (let i = 0; i < perfs.length; i++) {
            for (let j = 1; j <= 100; j++) {
                Q.push([perfs[i] - S * Math.log(j), weights[i]]);
            }
        }
        Q.sort((x, y) => y[0] - x[0]);
        let rating = 0,
            sum = 0;
        const R = 0.8271973364;
        for (let i = 0; i < Q.length; i++) {
            const [q, w] = Q[i];
            sum += w;
            rating += q * (Math.pow(R, sum - w) - Math.pow(R, sum));
        }
        return positivize(Math.floor(rating + 0.5));
    }
}
