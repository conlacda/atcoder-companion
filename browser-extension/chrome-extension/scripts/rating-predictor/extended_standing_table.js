/**
 * Performances on the extended standings, matched by index to the standings. With divisions, these
 * standings have everyone but the performances are per division: each user's own is shown.
 */
class ExtendedStandingTable extends StandingTable {
    constructor(extendedStandings, finalStandings) {
        super();
        this.extendedStandings = extendedStandings;
        this.finalStandings = finalStandings;
        this.hasDivisions = finalStandings.some(result => result.Division > 0);
        this.calPerfAndRating();
        if (!this.hasDivisions)
            this.correctPerformance();
        this.fillDataToColumns();
    }

    calPerfAndRating() {
        this.perfRatingData = new Map();
        const ownResults = new Map(this.finalStandings.filter(result => result.IsRated).map(result => [result.UserScreenName, result]));
        for (let i = 0; i < this.extendedStandings.StandingsData.length; i++) {
            const userScreenName = this.extendedStandings.StandingsData[i].UserScreenName;
            const result = this.hasDivisions ? ownResults.get(userScreenName) : this.finalStandings[i];
            this.perfRatingData.set(userScreenName, {
                performance: result ? positivize(result.Performance) : (this.hasDivisions ? '-' : 0),
                userScreenName: userScreenName,
                oldRating: 0,
                newRating: 0,
                isRated: false,
                confident: true
            });
        }
    }
}
