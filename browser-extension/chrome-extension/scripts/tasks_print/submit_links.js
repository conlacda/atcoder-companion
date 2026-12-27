/**
 * Add AtCoder's "Submit" link at the end of each task of the print page. It opens a new tab: users
 * keep this page open to read all the tasks, even when the connection is lost. Off by default.
 * The page shows the letters of the tasks but not their IDs, so the links come from the task list,
 * which has them when the user can submit.
 */
(async () => {
    if (!(await getUserSettings()).showSubmitBtnsInTaskPrint)
        return;

    const contest = window.location.pathname.split('/')[2];
    const response = await fetchWithRetry(`/contests/${contest}/tasks`);
    const taskList = new DOMParser().parseFromString(await response.text(), 'text/html');
    const submitLinks = new Map();
    for (const row of taskList.querySelectorAll('#main-container table tbody tr')) {
        const submit = Array.from(row.querySelectorAll('a')).find(link => link.pathname === `/contests/${contest}/submit`);
        if (submit)
            submitLinks.set(row.querySelector('a').textContent.trim(), submit);
    }

    for (const title of document.querySelectorAll('#main-container span.h2')) {
        const submit = submitLinks.get(title.textContent.split(' - ')[0].trim());
        if (!submit)
            continue;
        const link = document.createElement('a');
        link.className = 'btn btn-primary hidden-print ext-submit'; // hidden-print: not on paper.
        link.href = submit.getAttribute('href');
        link.target = '_blank';
        link.textContent = submit.textContent.trim();
        title.parentElement.append(link);
    }
})();
