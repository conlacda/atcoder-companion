import { Page, Route } from '@playwright/test';

const USER = 'tester';

/**
 * A logged-in user's virtual participation in a contest, without an account: AtCoder's real task
 * list with a user name, and the participation's start on the /virtual page.
 */
export class VirtualContestMock {
    /** Undefined: not registered. Negative: it starts later. */
    minutesAgo: number | undefined;
    /** AtCoder refuses this number of requests first. */
    refused = 0;
    /** AtCoder answers after it. */
    ready = Promise.resolve();
    /** The requests for the /virtual page. */
    requests = 0;
    /** The task list's page. */
    html = '';

    constructor(
        private page: Page,
        private contest: string,
    ) {}

    async start() {
        const response = await this.page.request.get(`https://atcoder.jp/contests/${this.contest}/tasks`);
        this.html = (await response.text()).replace(/var userScreenName = "[^"]*"/, `var userScreenName = "${USER}"`);
        const answer = (html: () => string) => (route: Route) =>
            route.fulfill({ contentType: 'text/html; charset=utf-8', body: html() });
        await this.page.route(
            `https://atcoder.jp/contests/${this.contest}/tasks`,
            answer(() => this.html),
        );
        await this.page.route(`https://atcoder.jp/contests/${this.contest}/virtual*`, async (route) => {
            this.requests++;
            await this.ready;
            if (this.refused-- > 0) return route.fulfill({ status: 429 });
            return answer(() =>
                this.html.replace('<h2>Tasks</h2>', `<h2>Virtual Participation</h2>${this.startTag()}`),
            )(route);
        });
    }

    async stop() {
        await this.forget();
        await this.page.unroute(`https://atcoder.jp/contests/${this.contest}/tasks`);
        await this.page.unroute(`https://atcoder.jp/contests/${this.contest}/virtual*`);
    }

    /** Remove the participation saved by the extension. The page must be on AtCoder. */
    async forget() {
        if (!this.page.url().startsWith('https://atcoder.jp/')) await this.page.goto('https://atcoder.jp/contests/');
        await this.page.evaluate((key) => localStorage.removeItem(key), `virtual-contest:${USER}:${this.contest}`);
    }

    private startTag() {
        if (this.minutesAgo === undefined) return '';
        const inJapan = new Date(Date.now() - this.minutesAgo * 60_000 + 9 * 3600_000).toISOString();
        return `<a><time class="fixtime fixtime-second">${inJapan.slice(0, 19).replace('T', ' ')}+0900</time></a>`;
    }
}
