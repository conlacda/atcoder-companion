class StandingTable {
    constructor() {
        this.perfRatingData = new Map();
        this._table = document.querySelector('table');
        this.observer = new MutationObserver(() => this.fillDataToColumns());
        this.listenStandingsChange();
    }

    /**
     * Add data to the columns of performnace, diff, color change
     */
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
            const confident = (data[i]?.confident === false) ? false : true;

            const performanceSpan = (data[i]?.performance ? Color.performance(data[i].performance) : '-') + (confident ? '' : '*');
            trows[i].insertAdjacentHTML('beforeend', `<td class="standings-result ext-added"><p ${confident ? '' : 'title="not sure"'}>${performanceSpan}</p></td>`);

            const diffSpan = data[i]?.isRated ? Color.diff(data[i].newRating - data[i].oldRating) : '-';
            trows[i].insertAdjacentHTML('beforeend', `<td class="standings-result ext-added"><p>${diffSpan}</p></td>`);

            let colorChangeSpan = '-';
            if (data[i]?.isRated)
                colorChangeSpan = (data[i].oldRating === data[i].newRating) ? Color.rating(data[i].newRating) : Color.colorChange(data[i].oldRating, data[i].newRating);
            trows[i].insertAdjacentHTML('beforeend', `<td class="standings-result ext-added"><p>${colorChangeSpan}</p></td>`);
        }

        // Add header & footer cells
        this.addHeaderAndFooter();

        this.observer.observe(this._table, { childList: true, subtree: true });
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

    /**
     * Add columns for performance, diff, color change
     */
    addHeaderAndFooter() {
        // Header
        const tr = this._table.querySelector('thead').querySelector('tr');
        tr.appendChild(Object.assign(document.createElement('th'), {
            innerText: '⚡',
            title: 'Performance',
            className: 'ext-added',
        }));
        tr.appendChild(Object.assign(document.createElement('th'), {
            innerText: '🔺',
            title: 'Diff',
            className: 'ext-added',
        }));
        tr.appendChild(Object.assign(document.createElement('th'), {
            innerText: '🌈',
            title: 'Color change',
            className: 'ext-added',
        }));

        // Footer
        const trows = this._table.querySelector('tbody').querySelectorAll('tr:not(.ext-practice-row)');
        for (let i = trows.length - 2; i < trows.length; i++) {
            for (let _ = 0; _ < 3; _++) {
                trows[i].insertAdjacentHTML('beforeend', '<td class="standings-result ext-added"><p>-</p></td>');
            }
        }
    }

    /**
     * The displaying rank array is the first column of the standings table.
     */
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
     * Listen the standings data changes when user click the refresh button
     */
    listenStandingsChange() {
        // Intercept XMLHttpRequest
        const originalXhrOpen = XMLHttpRequest.prototype.open;
        const standingTable = this;
        XMLHttpRequest.prototype.open = function (...args) {
            const xhr = this;
            xhr.addEventListener('load', async () => {
                if (this.responseURL.endsWith(`contests/${getContestName()}/standings/json`) && this.status === 200) {
                    // TODO: fetch roundedPerfHistories
                    // Only the predicting tables use our data, not the finished contest's.
                    if (standingTable.rank2Perf)
                        standingTable.rank2Perf = await (new Contest(getContestName())).fetchPredictedPerfArr();
                    standingTable.standings = JSON.parse(this.responseText);
                }
            });
            return originalXhrOpen.apply(this, args);
        };
    }
}
