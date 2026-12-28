import { Page, Route } from '@playwright/test';

const USER_NAME = 'tester';

/**
 * A logged-in user's virtual participation in a contest, without an account: AtCoder's real task
 * list with a user name, and the participation's start on the /virtual page.
 */
export class VirtualContestMock {
    minutesSinceVirtualStart: number | undefined;
    numberOfRequestsToRefuse = 0;
    waitBeforeAnswering = Promise.resolve();
    virtualPageRequestCount = 0;
    taskListHtml = '';

    constructor(
        private page: Page,
        private contestName: string,
    ) {}

    async start() {
        const taskListResponse = await this.page.request.get(`https://atcoder.jp/contests/${this.contestName}/tasks`);
        this.taskListHtml = (await taskListResponse.text()).replace(
            /var userScreenName = "[^"]*"/,
            `var userScreenName = "${USER_NAME}"`,
        );
        const respondWithHtml = (getHtml: () => string) => (route: Route) =>
            route.fulfill({ contentType: 'text/html; charset=utf-8', body: getHtml() });
        await this.page.route(
            `https://atcoder.jp/contests/${this.contestName}/tasks`,
            respondWithHtml(() => this.taskListHtml),
        );
        await this.page.route(`https://atcoder.jp/contests/${this.contestName}/virtual*`, async (route) => {
            this.virtualPageRequestCount++;
            const startTagAtRequest = this.startTag();
            await this.waitBeforeAnswering;
            if (this.numberOfRequestsToRefuse-- > 0) return route.fulfill({ status: 429 });
            return respondWithHtml(() =>
                this.taskListHtml.replace('<h2>Tasks</h2>', `<h2>Virtual Participation</h2>${startTagAtRequest}`),
            )(route);
        });
    }

    async stop() {
        await this.removeSavedParticipation();
        await this.page.unroute(`https://atcoder.jp/contests/${this.contestName}/tasks`);
        await this.page.unroute(`https://atcoder.jp/contests/${this.contestName}/virtual*`);
    }

    async removeSavedParticipation() {
        if (!this.page.url().startsWith('https://atcoder.jp/')) await this.page.goto('https://atcoder.jp/contests/');
        await this.page.evaluate(
            (key) => localStorage.removeItem(key),
            `virtual-contest:${USER_NAME}:${this.contestName}`,
        );
    }

    private startTag() {
        if (this.minutesSinceVirtualStart === undefined) return '';
        const startInJapan = new Date(Date.now() - this.minutesSinceVirtualStart * 60_000 + 9 * 3600_000).toISOString();
        return `<a><time class="fixtime fixtime-second">${startInJapan.slice(0, 19).replace('T', ' ')}+0900</time></a>`;
    }
}
