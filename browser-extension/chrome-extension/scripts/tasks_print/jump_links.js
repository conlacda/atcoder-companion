/**
 * Add a bar of links to the tasks, "A B C D", to the print page: it is one long page. The bar stays
 * below AtCoder's fixed header, so that users can go from any task to any other. Its style is in
 * styles/tasks_print.css.
 */
(() => {
    const titles = document.querySelectorAll('#main-container span.h2');
    const header = document.querySelector('.navbar-fixed-top');
    if (titles.length < 2 || !header)
        return;

    const bar = document.createElement('div');
    bar.className = 'ext-jump-links hidden-print'; // hidden-print: not on paper.
    for (const title of titles) {
        const letter = title.textContent.split(' - ')[0].trim();
        title.id = `task-${letter}`;

        const link = document.createElement('a');
        link.className = 'btn btn-default btn-sm';
        link.href = `#${title.id}`;
        link.title = title.textContent.trim();
        link.textContent = letter;
        bar.append(link);
    }
    titles[0].parentElement.before(bar);

    // In a narrow window, the links take more lines: the tasks must still stop below the bar.
    new ResizeObserver(() => {
        bar.style.top = `${header.offsetHeight}px`;
        document.documentElement.style.scrollPaddingTop = `${header.offsetHeight + bar.offsetHeight + 10}px`;
    }).observe(bar);
})();
