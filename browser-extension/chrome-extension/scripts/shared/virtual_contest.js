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

// The user registers or cancels on this page: ask again after it.
if (/^\/contests\/[^/]+\/virtual\/?$/.test(location.pathname)) {
    localStorage.removeItem(virtualCacheKey);
    addEventListener('pagehide', () => localStorage.removeItem(virtualCacheKey));
}

/** @returns {Promise<number|null>} The start in ms, null for no participation. Throws when unknown. */
const loadVirtualStart = async () => {
    for (const key of Object.keys(localStorage)) {
        if (
            key.startsWith(VIRTUAL_CACHE_PREFIX) &&
            Date.now() - JSON.parse(localStorage.getItem(key)).time >= VIRTUAL_CACHE_MS
        )
            localStorage.removeItem(key);
    }
    const saved = localStorage.getItem(virtualCacheKey);
    if (saved) return JSON.parse(saved).start;

    const response = await fetchWithRetry(`/contests/${virtualContestName}/virtual`);
    if (!response.ok && response.status !== 404)
        throw new Error(`Unknown virtual participation: HTTP ${response.status}`);
    const html = new DOMParser().parseFromString(await response.text(), 'text/html');
    // The page also shows the contest's own times. A participation starts after the contest.
    const start =
        Array.from(html.querySelectorAll('#main-container time'), (time) => moment(time.textContent.trim()))
            .find((time) => time.isAfter(originalEndTime))
            ?.valueOf() ?? null;
    try {
        localStorage.setItem(virtualCacheKey, JSON.stringify({ time: Date.now(), start }));
    } catch {
        // The storage is full: ask again next time.
    }
    return start;
};

/** One request per page, for the scripts that need it. */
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
