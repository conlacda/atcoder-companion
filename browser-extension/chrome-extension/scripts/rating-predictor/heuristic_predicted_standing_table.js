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
        this.addRatedRankToStandings();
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
        const [data, contests] = await Promise.all([
            super.fetchPredictionData(standings),
            this.heuristicContests[contestName]
                ? null
                : new Contest(contestName).getHeuristicContestList().catch(() => null),
        ]);
        if (contests) data.heuristicContests = { ...this.heuristicContests, ...contests };
        return data;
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
            const rank = this.standings.StandingsData[i].RatedRank; // rank has not been rounded
            const upPerformance = this.rank2Perf[Math.floor(rank) - 1];
            const downPerformance = this.rank2Perf[Math.ceil(rank) - 1];
            // Our data is missing, or older than this user: "-" in the 3 columns. 0 is a real performance.
            if (!Number.isFinite(upPerformance) || !Number.isFinite(downPerformance)) continue;

            const perfInContest = Math.floor((upPerformance + downPerformance) / 2);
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

    // Ties take the average of their places, like AtCoder: 3 users tied at 2nd are all 3rd.
    addRatedRankToStandings() {
        // add rated rank for the rated participants
        const len = this.standings.StandingsData.length;
        let startIndex = 0,
            endIndex = 0;
        let beforeRatedCount = 0;
        while (endIndex < len) {
            let ratedCount = 0;
            while (
                endIndex + 1 < len &&
                this.standings.StandingsData[endIndex + 1].Rank === this.standings.StandingsData[startIndex].Rank
            )
                endIndex++;

            for (let i = startIndex; i <= endIndex; i++) {
                if (this.isRatedUser(this.standings.StandingsData[i])) ratedCount++;
            }

            const actualRatedRank = (beforeRatedCount + 1 + beforeRatedCount + ratedCount) / 2;
            for (let i = startIndex; i <= endIndex; i++) this.standings.StandingsData[i].RatedRank = actualRatedRank;

            beforeRatedCount += ratedCount;
            endIndex++;
            startIndex = endIndex;
        }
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
