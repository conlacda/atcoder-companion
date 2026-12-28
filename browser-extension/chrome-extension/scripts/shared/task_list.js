/**
 * AtCoder's task list (/contests/<contest>/tasks).
 * @param {Document} page
 * @returns {{letter: string, id: string, name: HTMLAnchorElement, submit: HTMLAnchorElement|undefined}[]}
 * submit: only when the user can submit.
 */
const readTaskList = (page) => {
    const contestPath = `/contests/${location.pathname.split('/')[2]}`;
    const taskPath = `${contestPath}/tasks/`;
    return Array.from(page.querySelectorAll('#main-container table tbody tr'), (row) => {
        const links = Array.from(row.querySelectorAll('a'));
        // Each row links to its task twice: the letter, then the name.
        const [letter, name] = links.filter((link) => link.pathname.startsWith(taskPath));
        return (
            name && {
                letter: letter.textContent.trim(),
                id: name.pathname.slice(taskPath.length).replace(/\/$/, ''),
                name,
                submit: links.find((link) => link.pathname === `${contestPath}/submit`),
            }
        );
    }).filter(Boolean);
};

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
