// Predicts the ratings during an algorithm contest.
class AlgoPredictedStandingTable extends StandingTable {
    constructor(roundedPerfHistories, rank2Perf, standings) {
        super();
        this.roundedPerfHistories = roundedPerfHistories;
        this.rank2Perf = rank2Perf;
        this.perfRatingData = new Map(); // user => data
        this.standings = standings;
    }

    get standings() {
        return this._standings;
    }

    set standings(newStandings) {
        this._standings = newStandings;
        this.addRatedRankToStandings();
        this.perfRatingData.clear();
        this.calPerfAndRating();
        this.fillDataToColumns();
    }

    calPerfAndRating() {
        const standingsData = this.standings.StandingsData;
        for (let i = 0; i < standingsData.length; i++) {
            const userScreenName = standingsData[i].UserScreenName;
            const isRated = standingsData[i].IsRated;
            const isDeleted = standingsData[i].UserIsDeleted;
            const oldRating = standingsData[i].Rating;
            const rank = standingsData[i].RatedRank; // rank has not been rounded
            const upPerformance = this.rank2Perf[Math.floor(rank) - 1];
            const downPerformance = this.rank2Perf[Math.ceil(rank) - 1];
            // Our data is missing, or older than this user: "-" in the 3 columns. 0 is a real performance.
            if (!Number.isFinite(upPerformance) || !Number.isFinite(downPerformance))
                continue;

            const perfInContest = Math.floor((upPerformance + downPerformance) / 2);
            const competitionNum = standingsData[i].Competitions;
            let newRating = oldRating;
            if (isRated && !isDeleted) {
                // The history is exact, unless our data misses a contest: up to 195 points off in ABC490.
                const history = this.roundedPerfHistories[userScreenName];
                if (history?.length === competitionNum) {
                    newRating = this.calculateRatingFromPerfArr(history, perfInContest);
                } else {
                    newRating = this.predictNewRatingFromLast(oldRating, perfInContest, competitionNum);
                }
            }

            this.perfRatingData.set(userScreenName, {
                performance: positivize(perfInContest),
                userScreenName: userScreenName,
                oldRating: oldRating,
                newRating: newRating,
                isRated: isRated
            });
        }
    }

    // For the users whose history is not in our data, or not complete: at most 1 or 2 points from the rating with the history.
    predictNewRatingFromLast(oldRating, performance, competitionNum) {
        if (competitionNum === 0)
            return this.calculateRatingFromPerfArr([], performance);
        // AtCoder shows the ratings under 400 "positivized": the formula needs the original one.
        return calc_rating_from_last(unpositivize_rating(oldRating), performance, competitionNum);
    }

    calculateRatingFromPerfArr(pastPerfArr, perfInContest) {
        // Slower than predictNewRatingFromLast, but exact.
        return calc_rating([...pastPerfArr, perfInContest].toReversed());
    }

    // Ties take the average of their places, like AtCoder: 3 users tied at 2nd are all 3rd.
    addRatedRankToStandings() {
        // add rated rank for the rated participants
        const len = this.standings.StandingsData.length;
        let startIndex = 0, endIndex = 0;
        let beforeRatedCount = 0;
        while (endIndex < len) {
            let ratedCount = 0;
            while (endIndex + 1 < len && this.standings.StandingsData[endIndex + 1].Rank === this.standings.StandingsData[startIndex].Rank)
                endIndex++;

            for (let i = startIndex; i <= endIndex; i++)
                if (this.standings.StandingsData[i].IsRated) ratedCount++;

            let actualRatedRank = (beforeRatedCount + 1 + beforeRatedCount + ratedCount) / 2;
            if (actualRatedRank < 1) actualRatedRank = 1;

            for (let i = startIndex; i <= endIndex; i++)
                this.standings.StandingsData[i].RatedRank = actualRatedRank;

            beforeRatedCount += ratedCount;
            endIndex++;
            startIndex = endIndex;
        }
    }
}
