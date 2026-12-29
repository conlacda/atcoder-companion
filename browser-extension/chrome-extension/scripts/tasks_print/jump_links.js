// See: images/print-page-links.png
(() => {
    const taskNames = document.querySelectorAll('#main-container span.h2');
    if (taskNames.length < 2) return;

    const taskLinkBar = document.createElement('div');
    taskLinkBar.className = 'ext-jump-links hidden-print';
    let fragmentTarget;
    for (const taskName of taskNames) {
        const letter = taskName.textContent.split(' - ')[0].trim();
        taskName.id = `task-${letter}`;

        const link = document.createElement('a');
        link.className = 'btn btn-default btn-sm';
        link.href = `#${taskName.id}`;
        link.title = taskName.textContent.trim();
        link.textContent = letter;
        taskLinkBar.append(link);
        if (link.hash === location.hash) fragmentTarget = taskName;
    }
    taskNames[0].parentElement.before(taskLinkBar);

    // The browser may have looked for the fragment before the task IDs existed.
    if (window.scrollY === 0) fragmentTarget?.scrollIntoView();
})();
