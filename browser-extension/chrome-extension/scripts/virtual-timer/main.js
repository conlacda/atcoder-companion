/**
 * During a virtual participation, AtCoder's clock (bottom right) shows the remaining time, like in a
 * contest. AtCoder does it on the virtual standings only. A small line tells it from a real contest.
 */
(async () => {
    const virtualContest = await getVirtualContest().catch(() => null);
    const clock = document.querySelector('#fixed-server-timer');
    if (!virtualContest || !clock)
        return;

    // The clock (AtCoder's base.js) reads them every second. It has room for two lines and a small one.
    startTime = virtualContest.start;
    endTime = virtualContest.end;
    const label = `<span style="display: block; margin-top: -8px; font-size: 11px; line-height: 13px">${i18n('virtualContest')}</span>`;
    remainingText = label + remainingText;
    countDownText = label + countDownText;
    // A click changes what it shows: remaining time, date, almost hidden. It is on the date, as the
    // contest is over.
    clock.click();
    clock.click();
})();
