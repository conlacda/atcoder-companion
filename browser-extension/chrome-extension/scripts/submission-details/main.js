(async () => {
    const testcaseList = await fetchTestCasesList(getContestName(), getProblemID());
    if (testcaseList.length > 0) {
        const resultTable = Array.from(document.querySelectorAll('.table')).at(-1);
        if (/case name|ケース名/i.test(resultTable.textContent)) {
            addInputColumnToResultTable(resultTable);
            addOutputColumnToResultTable(resultTable);
            addDebugColumnToResultTable(resultTable);
        }
    }
})();
