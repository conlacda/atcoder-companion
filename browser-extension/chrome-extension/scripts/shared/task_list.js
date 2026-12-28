/** Reads AtCoder's task list (/contests/<contest>/tasks). submit: only when the user can submit. */
const readTaskList = (page) =>
    Array.from(page.querySelectorAll('tbody tr'), (row) => {
        // Each row links to its task twice.
        const [letter, name] = row.querySelectorAll('a[href*="/tasks/"]');
        return {
            row,
            letter: letter.textContent,
            id: letter.getAttribute('href').split('/').at(-1),
            name,
            submit: row.querySelector('a[href*="/submit"]'),
        };
    });

const fetchTasksByLetter = async () => {
    const response = await fetchWithRetry(`/contests/${location.pathname.split('/')[2]}/tasks`);
    const page = new DOMParser().parseFromString(await response.text(), 'text/html');
    return new Map(readTaskList(page).map((task) => [task.letter, task]));
};

/**
 * For the print page: it has the letters only, and old contests share tasks (ABC042's C is arc058_a).
 * One request per page, for the scripts that need it.
 */
let tasksByLetterRequest = null;
const getTasksByLetter = async () => {
    if (tasksByLetterRequest === null) {
        tasksByLetterRequest = fetchTasksByLetter();
    }
    return tasksByLetterRequest;
};
