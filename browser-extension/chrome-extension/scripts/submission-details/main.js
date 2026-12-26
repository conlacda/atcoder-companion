(async () => {
    const testcaseList = await fetchTestCasesList(getContestName(), getProblemID());
    if (testcaseList.length > 0) {
        const resultTable = $('.table:last');
        if (/case name|ケース名/i.test(resultTable.text())) {
            addInputColumnToResultTable(resultTable);
            addOutputColumnToResultTable(resultTable);
            addDebugColumnToResultTable(resultTable);
        }
    }
})();
