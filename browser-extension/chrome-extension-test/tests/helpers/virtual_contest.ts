import type { BrowserContext } from '@playwright/test';

/** Serve AtCoder's real clock with a simulated user and virtual start time. */
export class VirtualContestMock {
    minutesSinceVirtualStart?: number;
    readonly tasksUrl: string;
    readonly registrationUrl: string;
    private userNumber = Date.now(); // Other test files use the same browser: not the same users.
    private lookupsReady = Promise.resolve();

    constructor(
        private context: BrowserContext,
        contest: string,
    ) {
        const contestUrl = `https://atcoder.jp/contests/${contest}`;
        this.tasksUrl = `${contestUrl}/tasks`;
        this.registrationUrl = `${contestUrl}/virtual`;
    }

    async start() {
        const response = await this.context.request.get(`${this.tasksUrl}?lang=en`);
        if (!response.ok()) throw new Error(`AtCoder task list returned HTTP ${response.status()}`);
        const taskList = await response.text();
        const taskPage = () => ({
            contentType: 'text/html; charset=utf-8',
            body: taskList.replace(
                /var userScreenName = "[^"]*"/,
                `var userScreenName = "virtual_timer_${this.userNumber}"`,
            ),
        });

        await this.context.route(this.tasksUrl, (route) => route.fulfill(taskPage()));
        await this.context.route(`${this.registrationUrl}*`, async (route) => {
            if (route.request().isNavigationRequest()) return route.fulfill(taskPage());

            // A slow response still describes the participation when the request was made.
            const start = this.minutesSinceVirtualStart;
            const time =
                start === undefined ? '' : `<time>${new Date(Date.now() - start * 60_000).toISOString()}</time>`;
            await this.lookupsReady;
            await route.fulfill({ contentType: 'text/html', body: `<main id="main-container">${time}</main>` });
        });
    }

    reset() {
        // Each test gets its own user, so any cache entries belong to earlier tests.
        this.userNumber++;
        this.minutesSinceVirtualStart = undefined;
        this.lookupsReady = Promise.resolve();
    }

    pauseLookups() {
        let resume!: () => void;
        this.lookupsReady = new Promise<void>((resolve) => (resume = resolve));
        return resume;
    }

    async stop() {
        await this.context.unroute(this.tasksUrl);
        await this.context.unroute(`${this.registrationUrl}*`);
    }
}
