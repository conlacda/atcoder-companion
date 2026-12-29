// A finished contest: AtCoder's results, and estimates for the unrated users.
class FixedStandingTable extends StandingTable {
    constructor(standings, fixedResult) {
        super();
        this.fixedResult = fixedResult;
        this.refreshStandings(standings);
    }

    refreshStandings(standings) {
        this.standings = standings;
        this.calPerfAndRating();
        this.correctPerformance();
        this.fillDataToColumns();
    }

    calPerfAndRating() {
        this.addRatedRankToStandings();

        this.perfRatingData = new Map(); // map of {username: DataObject{}}

        const isUnratedContest = this.fixedResult.every((x) => !x.IsRated);
        if (isUnratedContest) return;

        /*
         * Set data for rated participants but there are not results data for them
         * Check users at the last page of https://atcoder.jp/contests/agc032/standings
         */
        for (let i = 0; i < this.standings.StandingsData.length; i++) {
            this.perfRatingData.set(this.standings.StandingsData[i].UserScreenName, {
                performance: '-',
                userScreenName: this.standings.StandingsData[i].UserScreenName,
                oldRating: this.standings.StandingsData[i].OldRating,
                newRating: this.standings.StandingsData[i].OldRating,
                isRated: false,
            });
        }

        // Set data for users who have results
        for (let i = 0; i < this.fixedResult.length; i++) {
            this.perfRatingData.set(this.fixedResult[i].UserScreenName, {
                performance: isUnratedContest ? '-' : positivize(this.fixedResult[i].Performance),
                userScreenName: this.fixedResult[i].UserScreenName,
                oldRating: this.fixedResult[i].OldRating,
                newRating: this.fixedResult[i].NewRating,
                isRated: this.fixedResult[i].IsRated,
            });
        }

        // Unrated users: the average of AtCoder's performances of the rated users around them.
        const rawPerformances = new Map(this.fixedResult.map((result) => [result.UserScreenName, result.Performance]));
        const ratedPerformances = this.standings.StandingsData.filter((data) => data.IsRated).map((data) =>
            rawPerformances.get(data.UserScreenName),
        );
        for (const data of this.standings.StandingsData) {
            if (data.IsRated) continue;

            const upPerformance =
                ratedPerformances[Math.floor(data.RatedRank) - 1] ?? ratedPerformances[Math.ceil(data.RatedRank) - 1];
            const downPerformance = ratedPerformances[Math.ceil(data.RatedRank) - 1] ?? upPerformance;
            if (upPerformance !== undefined)
                this.perfRatingData.get(data.UserScreenName).performance = positivize(
                    Math.floor((upPerformance + downPerformance) / 2),
                );
        }
    }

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

            for (let i = startIndex; i <= endIndex; i++) if (this.standings.StandingsData[i].IsRated) ratedCount++;

            let actualRatedRank = (beforeRatedCount + 1 + beforeRatedCount + ratedCount) / 2;
            if (actualRatedRank < 1) actualRatedRank = 1;

            for (let i = startIndex; i <= endIndex; i++) this.standings.StandingsData[i].RatedRank = actualRatedRank;

            beforeRatedCount += ratedCount;
            endIndex++;
            startIndex = endIndex;
        }
    }
}
