/**
 * Reload the extension in the Chrome that runs the tests: it keeps the old code until then.
 * Not with Playwright, which would attach to the extension's service worker during the reload.
 */
const { PLAYWRIGHT_CDP_URL: chromeUrl, PLAYWRIGHT_EXTENSION_ID: extensionId } = process.env;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Runs the code in a tab or a service worker. Fails without an answer in 5 seconds. */
const evaluate = (target, expression) =>
    new Promise((resolve, reject) => {
        const socket = new WebSocket(target.webSocketDebuggerUrl);
        const finish = (settle, value) => {
            clearTimeout(timer);
            socket.close();
            settle(value);
        };
        const timer = setTimeout(() => finish(reject, new Error(`No answer from ${target.url}`)), 5000);
        socket.onerror = () => finish(reject, new Error(`Cannot connect to ${target.url}`));
        socket.onopen = () =>
            socket.send(
                JSON.stringify({
                    id: 1,
                    method: 'Runtime.evaluate',
                    params: { expression, awaitPromise: true, returnByValue: true },
                }),
            );
        socket.onmessage = ({ data }) => {
            const { id, result, error } = JSON.parse(data);
            if (id !== 1) return; // An event, not the answer.
            if (error || result.exceptionDetails) finish(reject, new Error(data));
            else finish(resolve, result.result.value);
        };
    });

(async () => {
    const tab = await (await fetch(`${chromeUrl}/json/new?chrome://extensions`, { method: 'PUT' })).json();
    try {
        await wait(1500); // The page loads.
        const error = await evaluate(
            tab,
            `new Promise(resolve => chrome.developerPrivate.reload('${extensionId}', { failQuietly: true },
                () => resolve(chrome.runtime.lastError?.message)))`,
        );
        if (error) throw new Error(error);
        await wait(1500); // The service worker starts.
    } finally {
        await fetch(`${chromeUrl}/json/close/${tab.id}`);
    }

    // A dead service worker of an earlier load blocks the tests that intercept requests.
    const targets = await (await fetch(`${chromeUrl}/json/list`)).json();
    for (const target of targets) {
        if (target.type === 'service_worker' && target.url.includes(extensionId))
            await evaluate(target, '1').catch(() => {
                throw new Error('A service worker of the extension is stuck: restart Chrome.');
            });
    }
    console.log('The extension is reloaded.');
})().catch((error) => {
    console.error(error.message);
    process.exit(1);
});
