/** Your AtCoder login for the tests, saved by "npm run login". It is not in the repository. */
const fs = require('fs');
const os = require('os');
const path = require('path');

const SESSION_FILE = path.join(os.homedir(), '.config/atcoder-companion/session.json');

const saveSession = (cookies) => {
    fs.mkdirSync(path.dirname(SESSION_FILE), { recursive: true, mode: 0o700 });
    fs.writeFileSync(SESSION_FILE, JSON.stringify(cookies), { mode: 0o600 });
};

const readSession = () => (fs.existsSync(SESSION_FILE) ? JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8')) : []);

const isLoggedIn = async (cookies) => {
    const cookie = cookies.map(({ name, value }) => `${name}=${value}`).join('; ');
    const response = await fetch('https://atcoder.jp/home', { headers: { cookie } });
    return /var userScreenName = "[^"]+"/.test(await response.text());
};

module.exports = { saveSession, readSession, isLoggedIn };
