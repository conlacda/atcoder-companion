class StandingTable {
    constructor() {
        this.perfRatingData = new Map();
        this.lastRefresh = 0;
        this.shownRefresh = 0;
        this._table = document.querySelector('table');
        this.observer = new MutationObserver(() => this.fillDataToColumns());
        this.listenStandingsChange();
    }

    // Add data to the columns of performnace, diff, color change
    fillDataToColumns() {
        this.observer.disconnect();

        const displayingUsers = this.getDisplayingUserList();
        this.recalculatePerfAndRating();
        const data = displayingUsers.map(userScreenName => this.perfRatingData.get(userScreenName));
        const trows = this._table.querySelector('tbody').querySelectorAll('tr:not(.ext-practice-row)');

        // Remove old cells
        document.querySelectorAll('.ext-added').forEach(e => e.remove());

        // Add cells with new data
        for (let i = 0; i < trows.length - 2; i++) {
            const row = trows[i];
            const result = data[i];
            const performance = this.appendResultCell(row, result?.performance ? Color.rating(result.performance) : '-');
            if (result?.confident === false) {
                performance.title = i18n('notSure');
                performance.append('*');
            }

            const diff = result?.isRated ? Color.diff(result.newRating - result.oldRating) : '-';
            this.appendResultCell(row, diff);

            let colorChange = '-';
            if (result?.isRated) {
                const { oldRating, newRating } = result;
                colorChange = oldRating === newRating ? Color.rating(newRating) : Color.colorChange(oldRating, newRating);
            }
            this.appendResultCell(row, colorChange);
        }

        // Add header & footer cells
        this.addHeaderAndFooter();

        this.observer.observe(this._table, { childList: true, subtree: true });
    }

    appendResultCell(row, content) {
        const cell = row.insertCell();
        cell.className = 'standings-result ext-added';
        const line = document.createElement('p');
        line.append(content);
        cell.append(line);
        return line;
    }

    /**
     * Recalculate the predicted rating for the displaying users
     * Some standing tables calculate all the data before displaying it
     * It is easier to implement but also hurts performance at the first render
     * Implement this function for some heavy calculation tables (like: heuristic standing table)
     */
    recalculatePerfAndRating() {}

    /**
     * Correct data - the lower rank users should have lower performance
     * Check the bottom users
     *     https://atcoder.jp/contests/wtf22-day1-open/standings/
     *     https://atcoder.jp/contests/ahc035/standings/extended
     * Many people with same rank but not same performance
     */
    correctPerformance() {
        let maxPerf = 5000;
        this.perfRatingData.forEach((data, user) => {
            // '-': deleted users, not in AtCoder's results (ABC487's 1st).
            if (data.performance === '-')
                return;
            // AtCoder's performance of a rated user stays; only the estimates are lowered.
            if (!data.isRated)
                data.performance = Math.min(maxPerf, data.performance);
            maxPerf = Math.min(maxPerf, data.performance);
        });
    }

    // Adds the header and footer cells of the 3 columns.
    addHeaderAndFooter() {
        // Header
        const tr = this._table.querySelector('thead').querySelector('tr');
        tr.appendChild(Object.assign(document.createElement('th'), {
            innerText: '⚡',
            title: i18n('performance'),
            className: 'ext-added',
        }));
        tr.appendChild(Object.assign(document.createElement('th'), {
            innerText: '🔺',
            title: i18n('diff'),
            className: 'ext-added',
        }));
        tr.appendChild(Object.assign(document.createElement('th'), {
            innerText: '🌈',
            title: i18n('colorChange'),
            className: 'ext-added',
        }));

        // Footer
        const trows = this._table.querySelector('tbody').querySelectorAll('tr:not(.ext-practice-row)');
        for (let i = trows.length - 2; i < trows.length; i++) {
            for (let _ = 0; _ < 3; _++) {
                this.appendResultCell(trows[i], '-');
            }
        }
    }

    // The displaying rank array is the first column of the standings table.
    getDisplayingUserList() {
        if (isVuePresent('currentStandings')) {
            return vueStandings.currentStandings.map(user => user.UserScreenName);
        }

        const tbody = this._table.querySelector('#standings-tbody');
        const trs = tbody.querySelectorAll('tr:not(.ext-practice-row)');
        const userRows = Array.from(trs);
        return userRows.slice(0, -2).map((trow) => {
            const nameWithAffiliation = trow.querySelectorAll('td')[1].innerText.trim();
            return nameWithAffiliation.split('\n')[0].trim();
        });
    }

    /**
     * The histories are big: a refresh downloads them again only when this is true.
     * Implement this function for the tables that cannot predict without a history.
     */
    needsNewHistories(standings) {
        return false;
    }

    // Our data changes during the contest: the performance of each rank, and the histories of the new users.
    async fetchPredictionData(standings) {
        const contest = new Contest(getContestName());
        const [rank2Perf, newHistories] = await Promise.all([
            contest.fetchPredictedPerfArr(),
            this.needsNewHistories(standings) ? contest.fetchRoundedPerfHistory() : null
        ]);
        // Added to the old ones: main.js gets the current user's history from AtCoder.
        return newHistories
            ? { rank2Perf, roundedPerfHistories: { ...this.roundedPerfHistories, ...newHistories } }
            : { rank2Perf };
    }

    async refreshStandings(standings) {
        const refresh = ++this.lastRefresh;
        // Only the predicting tables use our data, not the finished contest's.
        const predictionData = this.rank2Perf ? await this.fetchPredictionData(standings) : {};
        // A slow download can end after the next refresh's: keep the newer standings.
        if (refresh < this.shownRefresh)
            return;
        this.shownRefresh = refresh;
        Object.assign(this, predictionData);
        this.standings = standings;
    }

    // Listen the standings data changes when user click the refresh button, or with the auto refresh
    listenStandingsChange() {
        // Intercept XMLHttpRequest
        const originalXhrOpen = XMLHttpRequest.prototype.open;
        const standingTable = this;
        XMLHttpRequest.prototype.open = function (...args) {
            const xhr = this;
            xhr.addEventListener('load', () => {
                if (this.responseURL.endsWith(`contests/${getContestName()}/standings/json`) && this.status === 200)
                    standingTable.refreshStandings(JSON.parse(this.responseText));

                // The virtual standings: "Show ghost" adds a parameter to the URL.
                if (this.responseURL.split('?')[0].endsWith(`contests/${getContestName()}/standings/virtual/json`) && this.status === 200) {
                    standingTable.virtualStandings = JSON.parse(this.responseText);
                    standingTable.calPerfAndRating();
                    standingTable.fillDataToColumns();
                }
            });
            return originalXhrOpen.apply(this, args);
        };
    }
}
