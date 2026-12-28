import { isLoggedIn, readSession } from './atcoder_session.cjs';

export default async () => {
    if (!(await isLoggedIn(readSession())))
        throw new Error('The tests are not logged in to AtCoder: run "npm run login" in chrome-extension-test.');
};
