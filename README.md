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

- Some of the source code is based on [atcoder-rating-estimator](https://github.com/koba-e964/atcoder-rating-estimator).

## Accuracy limitations

When generating prediction data, the backend calculates performance using an integer rank. In reality, a rank can be rounded to the nearest 0.5 ([documentation, formula 2](https://www.dropbox.com/scl/fo/kwegqfivzi6poaxrzjv5c/AHjoZ-NKH5T-1h5xG__eUbc?dl=0&e=1&preview=rating.pdf&rlkey=mdcoluspeabxfouitvoqdb8cd)). This difference may cause prediction errors.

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

In `browser-extension/chrome-extension-test`, log in to AtCoder once, then run the tests. They open their own Chromium with the extension, without a window (`npm test -- --headed` shows it).

```sh
npm run login
npm test
```

The login stays on your computer, in `~/.config/atcoder-companion/`. When it expires, the tests ask you to log in again.

### Format the code

Install [Bun](https://bun.com), then run `bun fmt`. Its options are in `bunfig.toml`.

### Run GitHub Actions locally

Start the self-hosted GitHub Actions runner. It will listen for events defined in the GitHub Actions workflow file.

```shell
cd actions-runner
./run.cmd
```
