/**
 * Match URLs like:
 * - https://atcoder.jp/contests/<contest>/tasks
 * - https://atcoder.jp/contests/<contest>/tasks/
 * - https://atcoder.jp/contests/<contest>/tasks?lang=en
 *
 * Do not match URLs like:
 * - https://atcoder.jp/contests/<contest>/tasks_print
 * - https://atcoder.jp/contests/<contest>/tasks/<task_name>
 */
const isContestTaskListPage = () => {
    return /^\/contests\/[^/]+\/tasks\/?$/.test(window.location.pathname);
}

/** https://atcoder.jp/contests/<contest>/tasks_print */
const isPrintPage = () => {
    return /^\/contests\/[^/]+\/tasks_print\/?$/.test(window.location.pathname);
}

(async () => {
    if (!isContestTaskListPage() && !isPrintPage()) {
        return;
    }

    const contest = getContest();
    try {
        const taskLinks = isPrintPage() ? await fetchTaskLinks(contest) : null;
        if (taskLinks)
            addSubmitLinksToTitles(taskLinks);

        while (true) {
            const result = await getLatestSubmissionStatus(contest);
            if (taskLinks)
                addStatusToTitles(result, taskLinks);
            else
                addStatusColumnToTable(result);
            const hasJudgingSubmission = Object.values(result).some(submission => submission.isJudging());
            if (!hasJudgingSubmission) {
                break;
            }
            await sleep(5000);
        }
    } catch (error) {
        console.error('Failed to update submission statuses:', error);
    }
})();
