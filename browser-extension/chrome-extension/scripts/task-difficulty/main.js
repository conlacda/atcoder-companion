/**
 * Color the task names of past contests by their estimated difficulty, on the task list, the task
 * pages and the print page, when the setting is on.
 */
(async () => {
    const meta = document.querySelector('meta[name="user_settings_ext_added"]');
    const settings = meta ? JSON.parse(meta.content) : {};
    if (!settings.showTaskDifficulty)
        return;

    const page = /^\/contests\/([a-z0-9][a-z0-9_-]*)\/tasks(_print)?(?:\/([\w-]+))?\/?$/.exec(location.pathname);
    if (!page || typeof getServerTime !== 'function' || typeof endTime === 'undefined' || !getServerTime().isAfter(endTime))
        return;

    const [, contest, print, task] = page;
    if (contest.startsWith('ahc') || window.isHeuristic === true)
        return;

    /**
     * Is the user in a virtual participation, or registered for a later one? The task pages do not
     * tell: only the contest's virtual participation page shows its start, the only time on it
     * after the contest.
     */
    const isVirtual = async () => {
        const response = await fetchWithRetry('/contests/' + contest + '/virtual');
        if (response.status === 404)
            return false;
        if (!response.ok)
            throw new Error('Unknown: do not show the colors');
        const html = new DOMParser().parseFromString(await response.text(), 'text/html');
        const duration = endTime.diff(startTime);
        return Array.from(html.querySelectorAll('#main-container time'), time => moment(time.textContent.trim()))
            .some(start => start.isAfter(endTime) && getServerTime().isBefore(start.add(duration)));
    };

    const prefix = contest.slice(0, 3);
    const family = ['abc', 'arc', 'agc'].includes(prefix) ? prefix : 'other';
    const url = 'https://raw.githubusercontent.com/conlacda/ac-perf-data/main/data/task_difficulties/'
        + family + '/' + contest + '.json';

    // The difficulties rarely change: only when AtCoder removes cheaters after the contest.
    const CACHE_MS = 3 * 24 * 60 * 60 * 1000;
    const cachePrefix = 'task-difficulty:';

    const loadScores = async () => {
        for (const key of Object.keys(localStorage)) {
            if (key.startsWith(cachePrefix) && Date.now() - JSON.parse(localStorage.getItem(key)).time >= CACHE_MS)
                localStorage.removeItem(key);
        }
        const saved = localStorage.getItem(cachePrefix + contest);
        if (saved)
            return JSON.parse(saved).scores;

        // A missing file is not saved: it may be published soon.
        const response = await fetch(url);
        if (!response.ok)
            return null;
        const scores = await response.json();
        if (!scores || typeof scores !== 'object' || Array.isArray(scores))
            return null;
        try {
            localStorage.setItem(cachePrefix + contest, JSON.stringify({ time: Date.now(), scores }));
        } catch {
            // The storage is full: load them again next time.
        }
        return scores;
    };

    let scores;
    try {
        scores = await loadScores();
        if (!scores || (settings.hideTaskDifficultyInVirtual && await isVirtual()))
            return;
    } catch {
        return;
    }

    const colorByDifficulty = (element, id) => {
        if (!Object.hasOwn(scores, id) || !Number.isFinite(scores[id]))
            return;
        element.classList.add(Color.rating(Math.round(positivize(scores[id]))).className);
    };

    if (task) {
        const heading = document.querySelector('#main-container span.h2');
        if (heading)
            colorByDifficulty(heading, task);
        return;
    }

    // Each row of the task list links to its task twice: the letter, then the name.
    const tasksOf = taskList => {
        const taskPath = '/contests/' + contest + '/tasks/';
        return Array.from(taskList.querySelectorAll('#main-container table tbody tr'), row => {
            const [letter, name] = Array.from(row.querySelectorAll('a')).filter(link => link.pathname.startsWith(taskPath));
            return name && { letter: letter.textContent.trim(), name, id: name.pathname.slice(taskPath.length).replace(/\/$/, '') };
        }).filter(Boolean);
    };

    if (print) {
        // The print page has the letters only, and old contests share tasks: ABC042's C is arc058_a.
        const response = await fetchWithRetry('/contests/' + contest + '/tasks');
        const taskList = new DOMParser().parseFromString(await response.text(), 'text/html');
        const idByLetter = new Map(tasksOf(taskList).map(({ letter, id }) => [letter, id]));
        for (const heading of document.querySelectorAll('#main-container span.h2'))
            colorByDifficulty(heading, idByLetter.get(heading.textContent.split(' - ')[0].trim()));
        return;
    }

    for (const { name, id } of tasksOf(document))
        colorByDifficulty(name, id);
})();
