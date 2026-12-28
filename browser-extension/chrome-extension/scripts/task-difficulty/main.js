/**
 * Color the task names of past contests by their estimated difficulty, on the task list, the task
 * pages and the print page, when the setting is on.
 */
(async () => {
    const settings = await getPageUserSettings();
    if (!settings.showTaskDifficulty) return;

    const page = /^\/contests\/([a-z0-9][a-z0-9_-]*)\/tasks(_print)?(?:\/([\w-]+))?\/?$/.exec(location.pathname);
    if (!page || !isContestOver()) return;

    const [, contest, print, task] = page;
    // The other heuristic contests have no file.
    if (contest.startsWith('ahc')) return;

    const prefix = contest.slice(0, 3);
    const family = ['abc', 'arc', 'agc'].includes(prefix) ? prefix : 'other';
    const url =
        'https://raw.githubusercontent.com/conlacda/ac-perf-data/main/data/task_difficulties/' +
        family +
        '/' +
        contest +
        '.json';

    // The difficulties rarely change: only when AtCoder removes cheaters after the contest.
    const CACHE_MS = 3 * 24 * 60 * 60 * 1000;
    const cachePrefix = 'task-difficulty:';

    const loadScores = async () => {
        for (const key of Object.keys(localStorage)) {
            if (key.startsWith(cachePrefix) && Date.now() - JSON.parse(localStorage.getItem(key)).time >= CACHE_MS)
                localStorage.removeItem(key);
        }
        const saved = localStorage.getItem(cachePrefix + contest);
        if (saved) return JSON.parse(saved).scores;

        // A missing file is not saved: it may be published soon.
        const response = await fetch(url);
        if (!response.ok) return null;
        const scores = await response.json();
        if (!scores || typeof scores !== 'object' || Array.isArray(scores)) return null;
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
        if (!scores || (settings.hideTaskDifficultyInVirtual && (await getVirtualContest()))) return;
    } catch {
        return; // Also when the virtual participation is unknown.
    }

    // The file leaves out the tasks that nobody solved in the contest, and the easy A and B of a few ABCs.
    // Only the easy ones come before the first task of the file.
    const firstTaskWithDifficulty = Object.keys(scores)[0];
    const isUnsolved = (id) => !Object.hasOwn(scores, id) && id > firstTaskWithDifficulty;

    const colorByDifficulty = (element, id) => {
        if (isUnsolved(id)) {
            element.classList.add('ext-unsolved-task');
        } else if (Number.isFinite(scores[id])) {
            element.classList.add(Color.rating(Math.round(positivize(scores[id]))).className);
        }
    };

    if (task) {
        const heading = document.querySelector('#main-container span.h2');
        if (heading) colorByDifficulty(heading, task);
        return;
    }

    if (print) {
        const tasks = await getTasksByLetter();
        for (const heading of document.querySelectorAll('#main-container span.h2'))
            colorByDifficulty(heading, tasks.get(heading.textContent.split(' - ')[0].trim())?.id);
        return;
    }

    for (const { name, id } of readTaskList(document)) {
        colorByDifficulty(name, id);
    }
})();
