# AtCoder Companion
> A browser extension that enhances your AtCoder experience

[![Playwright Tests](https://github.com/conlacda/useful-atcoder/actions/workflows/playwright.yml/badge.svg)](https://github.com/conlacda/useful-atcoder/actions/workflows/playwright.yml) 

[![Atcoder companion in Chrome Web Store](/images/available_chome_webstore.png 'Available in the Chrome Web Store')](https://chromewebstore.google.com/detail/atcoder-companion/bflhekmjlbpdlibcmojpikplaldgceec) [![Atcoder companion in Firefox add-ons](/images/available_firefox_webstore.png 'Available in the Firefox add-ons')](https://addons.mozilla.org/en-US/firefox/addon/atcoder-companion/)


## Features

The extension is in English and Japanese: it follows the language you chose on AtCoder.

In the popup, "?" shows what a setting does. "Explanations" opens a page that shows AtCoder with each setting OFF and ON.

### Rating prediction
Accurately predicts your rating during an ongoing contest.

![](images/estimate-rating.png)

### Practice solves in standings
See what you and your favorites solved after a contest, in grey with a `*`. Turn it on in the popup.

![practice-solves.png](images/practice-solves.png)

### Task difficulty
Color the task names of past contests by their estimated difficulty. Turn it on in the popup.

The colors are hidden during a virtual contest, so they do not spoil the difficulty. To see them there too, turn off "Hide in virtual contests" in the popup.

### Virtual contest timer
During a virtual contest, AtCoder's clock shows the remaining time, like in a contest, with a small "Virtual contest" above it.

### Print page
The print page (`/tasks_print`) has a bar of links to each task. It stays at the top while you scroll, so you can go from any task to any other.

Each task can also end with a link to submit, in a new tab: the page stays open. Turn it on in the popup.

### Solved problem status
![mark-solved-problems.png](images/mark-solved-problems.png)

### Test cases (for some older contests)
Add more test cases to the problem statement and download all test cases with one click.

![add-test-cases.png](images/add-test-cases.png)

![](images/download-testcases.png)

You can also copy or download individual test cases and use them to debug your code.

![copy-download-debug.png](images/copy-download-debug.png)

### Debug with a custom test
> This feature is available if test cases exist for the contest.

Click one of the ![](images/bug.svg) buttons shown above to open a custom test page. Your submitted code and the test case input and output will be filled in automatically.

![custom-page-source-code.png](images/custom-page-source-code.png)
![custom-page-in-out.png](images/custom-page-in-out.png)

## Reference
* Some of the source code is based on [atcoder-rating-estimator](https://github.com/koba-e964/atcoder-rating-estimator).

## Development
### Package the extensions

Run from the repository root with Python 3.

```sh
python3 browser-extension/package-extension.py
```

The script creates `atcoder-companion-chrome.zip` and `atcoder-companion-firefox.zip` in `browser-extension/dist/`. Each archive contains the browser's own `manifest.json` at its root.

### Settings
All the settings are in `browser-extension/chrome-extension/scripts/settings/settings.js`. To take the screenshots of the settings page again, run this in `browser-extension/chrome-extension-test` (needs Python's Pillow):

```sh
xvfb-run -a node tools/settings_screenshots.cjs
```

### Tests
Run these commands in `browser-extension/chrome-extension-test` for the same signed-out tests as GitHub Actions. They run mocked tests and check public AtCoder pages in Chromium and Firefox.

```sh
npm ci
npx playwright install chromium firefox
npm test
```

For the full Chromium suite, open your test Chrome with remote debugging on `127.0.0.1:9222` and sign in to AtCoder there. Load the unpacked `browser-extension/chrome-extension` folder in `chrome://extensions` once. Run the following command from `browser-extension/chrome-extension-test`.

```sh
npm run test:cdp
```

Playwright opens a temporary window in the same Chrome profile, reloads the unpacked extension, and uses your existing login. Keep the test window visible while the suite runs. If you need to create a test Chrome profile, launch Chrome with `--remote-debugging-port=9222` and `--user-data-dir` set to its own directory. Chrome keeps your login in that profile. Run the attached-browser suite from a checkout you've reviewed.

The local pre-push hook queues the login-required tests in the background when you push your checked-out branch to `origin`. The push prints the path to the results log. Keep the test Chrome open for those runs. To enable the hook in another clone with no existing pre-push hook, run this from the repository root.

```sh
ln -s ../../browser-extension/chrome-extension-test/tools/pre-push .git/hooks/pre-push
```

### Format the code
Install [Bun](https://bun.com), then run `bun fmt`. Its options are in `bunfig.toml`.
