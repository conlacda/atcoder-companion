/**
 * Add a "Submit" button at the end of each task of the print page. It opens a new tab: users
 * keep this page open to read all the tasks, even when the connection is lost. Off by default.
 * Their links come from the task list, which has them when the user can submit.
 */
(async () => {
    if (!/\/tasks_print\/?$/.test(location.pathname)) return;

    const settings = await getPageUserSettings();
    if (!settings.showSubmitBtnsInTaskPrint) return;

    const tasks = await getTasksByLetter();
    const taskNames = document.querySelectorAll('#main-container span.h2');
    for (const taskName of taskNames) {
        const submit = tasks.get(taskName.textContent.split(' - ')[0].trim())?.submit;
        if (!submit) continue;
        const submitButton = document.createElement('a');
        submitButton.className = 'btn btn-primary hidden-print ext-submit'; // hidden-print: not on paper.
        submitButton.href = submit.getAttribute('href');
        submitButton.target = '_blank';
        submitButton.textContent = submit.textContent.trim();
        taskName.parentElement.append(submitButton);
    }
})();
