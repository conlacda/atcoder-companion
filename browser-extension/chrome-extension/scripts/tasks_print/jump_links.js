/**
 * Add a line of links to the tasks, "A B C D", at the top of the print page: it is one long page. The
 * browser's Back button returns to the previous place.
 */
(() => {
    const titles = document.querySelectorAll('#main-container span.h2');
    if (titles.length < 2)
        return;

    const links = document.createElement('p');
    links.className = 'col-sm-12 hidden-print ext-jump-links'; // hidden-print: not on paper.
    for (const title of titles) {
        const letter = title.textContent.split(' - ')[0].trim();
        title.id = `task-${letter}`;
        title.style.scrollMarginTop = '65px'; // Below AtCoder's fixed header.

        const link = document.createElement('a');
        link.className = 'btn btn-default btn-sm';
        link.style.marginRight = '4px';
        link.href = `#${title.id}`;
        link.title = title.textContent.trim();
        link.textContent = letter;
        links.append(link);
    }
    titles[0].parentElement.before(links);
})();
