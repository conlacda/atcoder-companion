// Virtual standings with AtCoder's final results.
class VirtualStandingTable extends StandingTable {
    constructor(virtualStandings, standings, finalResult) {
        super();
        this.virtualStandings = virtualStandings;
        this.standings = standings;
        this.finalResult = finalResult;
        this.calPerfAndRating();
        this.fillDataToColumns();
    }

    calPerfAndRating() {
        // Calculate the final result of each user
        let ratedResult = [];

        // Old contests' standings and results differ in length: map by user, not by index.
        let user2Perf = new Map();
        for (let i = 0; i < this.finalResult.length; i++) {
            if (this.finalResult[i].IsRated) {
                user2Perf.set(this.finalResult[i].UserScreenName, this.finalResult[i].Performance);
            }
        }

        for (let i = 0; i < this.standings.StandingsData.length; i++) {
            if (!this.standings.StandingsData[i].IsRated)
                continue;

            const username = this.standings.StandingsData[i].UserScreenName;
            ratedResult.push({
                username: username,
                score: this.standings.StandingsData[i].TotalResult.Score,
                elapsed: this.standings.StandingsData[i].TotalResult.Elapsed,
                performance: user2Perf.get(username) ?? 0 // some users are not in the final results
            });
        }

        const isUnratedContest = ratedResult.length === 0;

        // Calculate the virtual performance
        this.perfRatingData = new Map();
        let j = 0;
        for (let i = 0; i < this.virtualStandings.StandingsData.length; i++) {
            const score = this.virtualStandings.StandingsData[i].TotalResult.Score;
            const elapsed = this.virtualStandings.StandingsData[i].TotalResult.Elapsed;
            // Skip the results above this score.
            while (j < ratedResult.length && score < ratedResult[j].score) {
                j++;
            }

            while (j < ratedResult.length
                && score === ratedResult[j].score
                && elapsed > ratedResult[j].elapsed) {
                j++;
            }

            const userScreenName = this.virtualStandings.StandingsData[i].UserScreenName;
            this.perfRatingData.set(userScreenName, {
                performance: isUnratedContest ? '-' : positivize(ratedResult[j]?.performance ?? 0),
                userScreenName: userScreenName,
                oldRating: 0,
                newRating: 0,
                isRated: false, // do not use virtualStandings.StandingsData[i].IsRated,
                confident: true
            });
        }
    }
}
