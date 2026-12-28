const icon = (name, style = '') =>
    `<img src="${chrome.runtime.getURL(`images/submission-details/${name}.svg`)}" style="${style}">`;
const COPY_ICON = icon('copy', 'margin-right: 1rem');
const COPIED_ICON = icon('copied', 'margin-right: 1rem');
const COPY_FAILED_ICON = icon('copy-failed', 'margin-right: 1rem');
const DOWNLOAD_ICON = icon('download');
const DEBUG_ICON = icon('debug');

const addHeadCell = (resultTable, width, text) => {
    const cell = document.createElement('th');
    cell.width = width;
    cell.textContent = text;
    resultTable.querySelector('thead tr').append(cell);
};

/**
 * Add a cell with icons at the end of a row.
 * @returns {HTMLCollection} The icons.
 */
const addIconCell = (row, ...icons) => {
    const cell = row.insertCell();
    cell.className = 'text-right';
    cell.innerHTML = icons.join('');
    return cell.children;
};

const addInOutColumnToResultTable = (resultTable, inOrOut) => {
    addHeadCell(resultTable, '15%', i18n(inOrOut === 'in' ? 'input' : 'output'));

    resultTable.querySelectorAll('tbody tr').forEach((row, index) => {
        const testCaseName = row.cells[0].textContent;
        const tcfile = testCaseName.split('.')[0];
        const [copyIcon, copiedIcon, copyFailedIcon, downloadIcon] = addIconCell(
            row,
            COPY_ICON,
            COPIED_ICON,
            COPY_FAILED_ICON,
            DOWNLOAD_ICON,
        );

        copyIcon.id = `copy-${inOrOut}-${index}`;
        copyIcon.style.cursor = 'pointer';
        copiedIcon.id = `copied-${inOrOut}-${index}`;
        copiedIcon.style.display = 'none';
        copyFailedIcon.style.display = 'none';
        copyIcon.addEventListener('click', async () => {
            const testCase = await fetchTestCase(tcfile, inOrOut);
            if (testCase !== null) await copyToClipboard(testCase);

            // Show the result for a second.
            const resultIcon = testCase === null ? copyFailedIcon : copiedIcon;
            copyIcon.style.display = 'none';
            resultIcon.style.display = '';
            setTimeout(() => {
                copyIcon.style.display = '';
                resultIcon.style.display = 'none';
            }, 1000);
        });

        downloadIcon.id = `download-${inOrOut}-${index}`;
        downloadIcon.style.cursor = 'pointer';
        downloadIcon.addEventListener('click', async () => {
            await saveToLocal(await fetchTestCase(tcfile, inOrOut), `${inOrOut}-${testCaseName}`);
        });
    });
};

const addInputColumnToResultTable = (resultTable) => {
    addInOutColumnToResultTable(resultTable, 'in');
};

const addOutputColumnToResultTable = (resultTable) => {
    addInOutColumnToResultTable(resultTable, 'out');
};

const addDebugColumnToResultTable = (resultTable) => {
    addHeadCell(resultTable, '10%', i18n('debug'));

    resultTable.querySelectorAll('tbody tr').forEach((row, index) => {
        const tcfile = row.cells[0].textContent.split('.')[0];
        const [debugIcon] = addIconCell(row, DEBUG_ICON);
        debugIcon.id = `debug-${index}`;
        debugIcon.style.cursor = 'pointer';
        debugIcon.addEventListener('click', () => {
            window.location.href = `https://atcoder.jp/contests/${getContestName()}/custom_test?submissionId=${getSubmissionId()}&testcase=${tcfile}&problem=${getProblemID()}`;
        });
    });
};
