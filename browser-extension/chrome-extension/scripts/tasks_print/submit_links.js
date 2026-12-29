/**
 * Add AtCoder's "Submit" link at the end of each task of the print page. It opens a new tab: users
 * keep this page open to read all the tasks, even when the connection is lost. Off by default.
 * The links come from the task list, which has them when the user can submit.
 */
(async () => {
    if (!location.pathname.endsWith('/tasks_print')) return;

    const settings = await getPageUserSettings();
    if (!settings.showSubmitBtnsInTaskPrint) return;

    const tasks = await getTasksByLetter();
    for (const taskName of document.querySelectorAll('#main-container span.h2')) {
        const submit = tasks.get(taskName.textContent.split(' - ')[0].trim())?.submit;
        if (!submit) continue;
        const link = document.createElement('a');
        link.className = 'btn btn-primary hidden-print ext-submit'; // hidden-print: not on paper.
        link.href = submit.getAttribute('href');
        link.target = '_blank';
        link.textContent = submit.textContent.trim();
        taskName.parentElement.append(link);
    }
})();
