/**
 * During a virtual participation, AtCoder's clock (bottom right) shows the remaining time, like in a
 * contest. AtCoder does it on the virtual standings only.
 */
(async () => {
    const virtualContest = await getVirtualContest().catch(() => null);
    const clock = document.querySelector('#fixed-server-timer');
    if (!virtualContest || !clock)
        return;

    // The clock (AtCoder's base.js) reads them every second.
    startTime = virtualContest.start;
    endTime = virtualContest.end;
    // A click changes what it shows: remaining time, date, almost hidden. It is on the date, as the
    // contest is over.
    clock.click();
    clock.click();
})();
