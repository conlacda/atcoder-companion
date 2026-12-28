const PRACTICE_ROW = 'ext-practice-row';
const PRACTICE_SCORE = 'ext-practice-score';
const PRACTICE_TIME = 'ext-practice-time';
const AFTER_CONTEST = 'after contest';
const GREY = '#888';

/** @param {HTMLTableRowElement} row */
const getRowUser = (row) =>
    row
        .querySelector('.standings-username a.username')
        ?.getAttribute('href')
        ?.match(/^\/users\/(\w+)/)?.[1];

/** @param {Object<string, number>} points */
const hasPoints = (points) => Object.keys(points).length > 0;

/**
 * With "Show favs only", AtCoder ranks the favorites who did not join '-'.
 * @param {HTMLTableRowElement} row
 */
const isAbsentFavorite = (row) => row.querySelector('.standings-rank')?.textContent.trim() === '-';

/**
 * Replaces only when different: each change runs render() again.
 * @param {Element|null} current
 * @param {string} html - '' for none.
 * @param {(element: Element) => void} insert
 */
const updateElement = (current, html, insert) => {
    const template = document.createElement('template');
    template.innerHTML = html.trim();
    const updated = template.content.firstElementChild;
    if (current && updated?.isEqualNode(current)) return;

    current?.remove();
    if (updated) insert(updated);
};

// Adds the scores solved after the contest in grey with a *, like "(2) 200*".
class PracticeTable {
    /** @param {PracticeResults} results */
    constructor(results) {
        this.results = results;
        /** @type {Map<string, Object<string, {Score: number}>>} user => task => contest result */
        this.contestResults = new Map(
            vueStandings.standings.StandingsData.map((data) => [data.UserScreenName, data.TaskResults]),
        );
        this.tbody = document.querySelector('#standings-tbody');
        this.table = this.tbody.closest('table');

        this.render();
        // AtCoder redraws the table and reuses its rows.
        new MutationObserver(() => this.render()).observe(this.table, {
            childList: true,
            subtree: true,
            characterData: true,
        });
    }

    // Draws the users on the page, and loads you and your favorites among them.
    render() {
        const shownMeAndFavorites = new Set();
        for (const row of this.tbody.querySelectorAll(`tr:not(.${PRACTICE_ROW})`)) {
            const user = getRowUser(row);
            if (!user) continue;

            const isMeOrFavorite = user === userScreenName || vueStandings.favSet.has(user);
            if (isMeOrFavorite) shownMeAndFavorites.add(user);
            const practicePoints = isMeOrFavorite ? this.results.get(user) : {};

            // Hide AtCoder's empty row behind ours, but keep it: Vue reuses it. In AtCoder's "edit
            // favorites" mode, show it: it has the star.
            const isAbsent = isAbsentFavorite(row);
            row.hidden = isAbsent && hasPoints(practicePoints) && !vueStandings.showFavBtn;
            if (isAbsent) this.renderAbsentFavorite(row, user, practicePoints);
            else this.renderParticipant(row, user, practicePoints);
        }

        // Remove our rows that AtCoder no longer shows.
        for (const practiceRow of this.tbody.querySelectorAll(`.${PRACTICE_ROW}`)) {
            const row = practiceRow.nextElementSibling;
            if (!row || !isAbsentFavorite(row) || getRowUser(row) !== practiceRow.dataset.user) practiceRow.remove();
        }

        this.results.load([...shownMeAndFavorites], () => this.render());
    }

    /**
     * @param {HTMLTableRowElement} row
     * @param {string} user
     * @param {Object<string, number>} practicePoints - task => best score after the contest
     */
    renderParticipant(row, user, practicePoints) {
        // Most rows have nothing to draw, nor anything of ours left from a user Vue showed there before.
        if (!hasPoints(practicePoints) && !row.querySelector(`.${PRACTICE_SCORE}, .${PRACTICE_TIME}, p[hidden]`))
            return;

        const { TaskInfo: tasks, AdditionalColumns: additionalColumns } = vueStandings.standings;
        const firstTaskCell = 3 + (additionalColumns?.length ?? 0);
        const contestResults = this.contestResults.get(user) ?? {};

        tasks.forEach(({ TaskScreenName: task }, index) => {
            const cell = row.cells[firstTaskCell + index];
            if (!cell) return;

            const points = practicePoints[task];
            const contestScore = contestResults[task]?.Score ?? 0; // × 100, like AtCoder's.
            const isBetter = points !== undefined && points * 100 > contestScore;
            this.renderTaskCell(cell, isBetter ? this.scoreHtml(user, task, points) : '');
        });
    }

    /**
     * "(2)" becomes "(2) 200*", "-" becomes "200*", with "-" for the time.
     * @param {HTMLTableCellElement} cell
     * @param {string} scoreHtml - '' for none.
     */
    renderTaskCell(cell, scoreHtml) {
        const [contestLine, timeLine] = cell.querySelectorAll(`p:not(.${PRACTICE_SCORE}):not(.${PRACTICE_TIME})`);
        if (!contestLine) return;

        const contestText = [...contestLine.childNodes]
            .filter((node) => !node.classList?.contains(PRACTICE_SCORE))
            .map((node) => node.textContent)
            .join('')
            .trim();
        const replacesDash = Boolean(scoreHtml) && contestText === '-';
        // Vue owns this line: hide it, do not change it.
        contestLine.hidden = replacesDash;

        const current = cell.querySelector(`.${PRACTICE_SCORE}`);
        if (replacesDash)
            updateElement(current, `<p class="${PRACTICE_SCORE}">${scoreHtml}</p>`, (element) =>
                contestLine.before(element),
            );
        else
            updateElement(current, scoreHtml && `<span class="${PRACTICE_SCORE}"> ${scoreHtml}</span>`, (element) =>
                contestLine.append(element),
            );

        const timeHtml = scoreHtml && !timeLine ? `<p class="${PRACTICE_TIME}">-</p>` : '';
        updateElement(cell.querySelector(`.${PRACTICE_TIME}`), timeHtml, (element) => cell.append(element));
    }

    /**
     * @param {HTMLTableRowElement} row
     * @param {string} user
     * @param {Object<string, number>} practicePoints - task => best score after the contest
     */
    renderAbsentFavorite(row, user, practicePoints) {
        const previous = row.previousElementSibling;
        const current = previous?.matches(`.${PRACTICE_ROW}[data-user="${user}"]`) ? previous : null;
        updateElement(current, hasPoints(practicePoints) ? this.rowHtml(user, practicePoints) : '', (element) =>
            row.before(element),
        );
    }

    /**
     * @param {string} user
     * @param {Object<string, number>} points - task => best score after the contest
     */
    rowHtml(user, points) {
        const { TaskInfo: tasks, AdditionalColumns: additionalColumns } = vueStandings.standings;
        const additionalCount = additionalColumns?.length ?? 0;
        const columnCount = this.table.querySelector('thead tr').children.length;
        const predictionCount = Math.max(0, columnCount - 3 - additionalCount - tasks.length);
        const emptyCells = (count) => '<td class="standings-result"></td>'.repeat(count);

        const total = Object.values(points).reduce((sum, taskPoints) => sum + taskPoints, 0);
        const taskCells = tasks.map(({ TaskScreenName: task }) =>
            points[task] !== undefined
                ? `<td class="standings-result"><p>${this.scoreHtml(user, task, points[task])}</p><p>-</p></td>`
                : '<td class="standings-result"><p>-</p></td>',
        );

        return (
            `<tr class="${PRACTICE_ROW}" data-user="${user}">` +
            '<td class="standings-rank">*</td>' +
            `<td class="standings-username" title="Did not join the contest">
                <a href="/users/${user}" class="username"><span class="user-unrated">${user}</span></a>
            </td>` +
            `<td class="standings-result" title="${AFTER_CONTEST}"><p><span class="standings-score" style="color: ${GREY}">${toScoreString(total * 100)}</span></p><p>-</p></td>` +
            emptyCells(additionalCount) +
            taskCells.join('') +
            emptyCells(predictionCount) +
            '</tr>'
        );
    }

    /**
     * @param {string} user
     * @param {string} task
     * @param {number} points
     */
    scoreHtml(user, task, points) {
        const score = toScoreString(points * 100);
        const url = `/contests/${this.results.contest}/submissions?f.User=${user}&f.Task=${task}`;
        return `<a href="${url}" title="${AFTER_CONTEST}"><span class="standings-ac" style="color: ${GREY}">${score}*</span></a>`;
    }
}
