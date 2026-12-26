/**
 * Color the task names of past contests by their estimated difficulty, on the task list and the
 * task pages, when the setting is on.
 */
(async () => {
    const settings = document.querySelector('meta[name="user_settings_ext_added"]');
    if (!settings || !JSON.parse(settings.content).showTaskDifficulty)
        return;

    const page = /^\/contests\/([a-z0-9][a-z0-9_-]*)\/tasks(?:\/([\w-]+))?\/?$/.exec(location.pathname);
    if (!page || typeof getServerTime !== 'function' || typeof endTime === 'undefined' || !getServerTime().isAfter(endTime))
        return;

    const [, contest, task] = page;
    const isVirtual = () => window.isVirtualContestActive === true
        || (window.virtualEndTime && getServerTime().isBefore(window.virtualEndTime))
        || Boolean(document.querySelector('[data-virtual-contest="active"], .virtual-contest-active'));
    if (isVirtual() || contest.startsWith('ahc') || window.isHeuristic === true)
        return;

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
    } catch {
        return;
    }
    if (!scores || isVirtual())
        return;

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

    // Each row links to its task twice: the letter, then the name.
    const taskPath = '/contests/' + contest + '/tasks/';
    for (const row of document.querySelectorAll('#main-container table tbody tr')) {
        const name = Array.from(row.querySelectorAll('a')).filter(link => link.pathname.startsWith(taskPath))[1];
        if (name)
            colorByDifficulty(name, name.pathname.slice(taskPath.length).replace(/\/$/, ''));
    }
})();
