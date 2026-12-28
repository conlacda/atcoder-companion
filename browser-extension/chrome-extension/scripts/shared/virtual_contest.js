/**
 * The user's virtual participation in this contest. AtCoder's pages do not tell that one is
 * running: only /contests/<contest>/virtual, where the user registers, shows its start.
 * Uses AtCoder's globals: startTime, endTime, getServerTime, userScreenName, moment.
 */

// The contest's own times: virtual-timer/main.js changes AtCoder's. Error pages have none.
const originalStartTime = moment(window.startTime);
const originalEndTime = moment(window.endTime);
const hasContestTimes = Boolean(window.startTime && window.endTime);

const isContestOver = () => hasContestTimes && getServerTime().isAfter(originalEndTime);

const VIRTUAL_CACHE_MS = 10 * 60 * 1000;
const VIRTUAL_CACHE_PREFIX = 'virtual-contest:';
const virtualContestName = location.pathname.split('/')[2];
const virtualCacheKey = `${VIRTUAL_CACHE_PREFIX}${userScreenName}:${virtualContestName}`;

const writeVirtualCache = (entry) => {
    try {
        localStorage.setItem(virtualCacheKey, JSON.stringify(entry));
    } catch {
        // The storage is full: ask again next time.
        localStorage.removeItem(virtualCacheKey);
    }
};

// The user registers or cancels on this page: ask again after it. An entry without a start also
// tells the other tabs that the answers they still wait for are outdated.
if (/^\/contests\/[^/]+\/virtual\/?$/.test(location.pathname)) {
    const askAgain = () => writeVirtualCache({ time: Date.now() });
    askAgain();
    addEventListener('pagehide', askAgain);
}

/** @returns {Promise<number|null>} The start in ms, null for no participation. Throws when unknown. */
const loadVirtualStart = async () => {
    for (const key of Object.keys(localStorage)) {
        if (
            key.startsWith(VIRTUAL_CACHE_PREFIX) &&
            Date.now() - JSON.parse(localStorage.getItem(key))?.time >= VIRTUAL_CACHE_MS
        )
            localStorage.removeItem(key);
    }
    const savedEntry = localStorage.getItem(virtualCacheKey);
    const savedStart = JSON.parse(savedEntry)?.start;
    if (savedStart !== undefined) return savedStart;

    const response = await fetchWithRetry(`/contests/${virtualContestName}/virtual`);
    if (!response.ok && response.status !== 404)
        throw new Error(`Unknown virtual participation: HTTP ${response.status}`);
    const responseText = await response.text();
    // Recheck if another tab changed the cached participation during the request.
    if (localStorage.getItem(virtualCacheKey) !== savedEntry) return loadVirtualStart();

    const html = new DOMParser().parseFromString(responseText, 'text/html');
    // The page also shows the contest's own times. A participation starts after the contest.
    const start =
        Array.from(html.querySelectorAll('#main-container time'), (time) => moment(time.textContent.trim()))
            .find((time) => time.isAfter(originalEndTime))
            ?.valueOf() ?? null;
    writeVirtualCache({ time: Date.now(), start });
    return start;
};

// Share the lookup across callers on this page.
let virtualStartRequest = null;

/**
 * @returns {Promise<{start: moment.Moment, end: moment.Moment}|null>} The participation that is
 * running or not started yet, or null. Throws when AtCoder does not answer.
 */
const getVirtualContest = async () => {
    if (!userScreenName || !isContestOver()) return null;
    if (virtualStartRequest === null) {
        virtualStartRequest = loadVirtualStart();
    }
    const start = await virtualStartRequest;
    if (start === null) return null;
    const end = moment(start).add(originalEndTime.diff(originalStartTime));
    return getServerTime().isBefore(end) ? { start: moment(start), end } : null;
};
