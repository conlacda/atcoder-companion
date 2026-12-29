// See: images/print-page-links.png
(() => {
    const taskNames = document.querySelectorAll('#main-container span.h2');
    const header = document.querySelector('.navbar-fixed-top');
    if (taskNames.length < 2 || !header) return;

    const taskLinkBar = document.createElement('div');
    taskLinkBar.className = 'ext-jump-links hidden-print';
    for (const taskName of taskNames) {
        const letter = taskName.textContent.split(' - ')[0].trim();
        taskName.id = `task-${letter}`;

        const link = document.createElement('a');
        link.className = 'btn btn-default btn-sm';
        link.href = `#${taskName.id}`;
        link.title = taskName.textContent.trim();
        link.textContent = letter;
        taskLinkBar.append(link);
    }
    taskNames[0].parentElement.before(taskLinkBar);

    // In a narrow window, the links take more lines: the tasks must still stop below the bar.
    new ResizeObserver(() => {
        taskLinkBar.style.top = `${header.offsetHeight}px`;
        document.documentElement.style.scrollPaddingTop = `${header.offsetHeight + taskLinkBar.offsetHeight + 10}px`;
    }).observe(taskLinkBar);
})();
