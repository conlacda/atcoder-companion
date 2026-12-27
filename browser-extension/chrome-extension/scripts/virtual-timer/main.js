/**
 * During a virtual participation, AtCoder's clock (bottom right) shows the remaining time, like in a
 * contest. AtCoder does it on the virtual standings only. A small line tells it from a real contest.
 */
(async () => {
    const clock = document.querySelector('#fixed-server-timer');
    if (!clock)
        return;

    // AtCoder can take time to answer: the user may already have chosen what the clock shows.
    let clickedByUser = false;
    clock.addEventListener('click', () => clickedByUser = true, { once: true });

    const virtualContest = await getVirtualContest().catch(() => null);
    if (!virtualContest)
        return;

    // The clock (AtCoder's base.js) reads them every second.
    startTime = virtualContest.start;
    endTime = virtualContest.end;

    // The clock has room for a small line above its two lines. Do not change AtCoder's texts: other
    // parts of its pages use them.
    const label = document.createElement('style');
    label.textContent = `#fixed-server-timer::before {
        content: ${JSON.stringify(i18n('virtualContest'))};
        display: block;
        margin-top: -8px;
        font-size: 11px;
        line-height: 13px;
    }`;
    document.head.append(label);
    setTimeout(() => label.remove(), virtualContest.end.diff(getServerTime()));

    // A click changes what it shows: remaining time, date, almost hidden. It is on the date, as the
    // contest is over.
    if (!clickedByUser) {
        clock.click();
        clock.click();
    }
})();
