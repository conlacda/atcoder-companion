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
    const MS = 1;
    const CACHE_DURATION = 3 * 24 * 60 * 60 * 1000 * MS;
    const CACHE_KEY = 'task-difficulty';

    /** The saved difficulties of each contest, without the expired ones. */
    const readCache = () => {
        const cache = JSON.parse(localStorage.getItem(CACHE_KEY)) ?? {};
        for (const savedContest of Object.keys(cache)) {
            if (Date.now() - cache[savedContest].time >= CACHE_DURATION) {
                delete cache[savedContest];
            }
        }
        return cache;
    };

    const loadTaskDifficulties = async () => {
        const cache = readCache();
        if (cache[contest]) return cache[contest].taskDifficulties;

        // A missing file is not saved: it may be published soon.
        const response = await fetch(url);
        if (!response.ok) return null;
        const taskDifficulties = await response.json();
        if (!taskDifficulties || typeof taskDifficulties !== 'object' || Array.isArray(taskDifficulties)) return null;
        cache[contest] = { time: Date.now(), taskDifficulties };
        try {
            localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
        } catch {
            // The storage is full: load them again next time.
        }
        return taskDifficulties;
    };

    let taskDifficulties;
    try {
        taskDifficulties = await loadTaskDifficulties();
        if (!taskDifficulties) return;

        if (settings.hideTaskDifficultyInVirtual) {
            const virtualContest = await getVirtualContest();
            if (virtualContest) return;
        }
    } catch {
        return; // Also when the virtual participation is unknown.
    }

    // The file leaves out the tasks that nobody solved in the contest, and the easy A and B of a few ABCs.
    // Only the easy ones come before the first task of the file.
    const firstTaskWithDifficulty = Object.keys(taskDifficulties)[0];
    const isUnsolved = (id) => !Object.hasOwn(taskDifficulties, id) && id > firstTaskWithDifficulty;

    const colorByDifficulty = (element, id) => {
        if (isUnsolved(id)) {
            element.classList.add('ext-unsolved-task');
        } else if (Number.isFinite(taskDifficulties[id])) {
            element.classList.add(Color.rating(Math.round(positivize(taskDifficulties[id]))).className);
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
