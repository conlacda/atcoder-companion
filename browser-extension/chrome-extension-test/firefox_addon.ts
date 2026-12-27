/**
 * Playwright cannot load an extension in Firefox: Firefox's own debugger does it, like "web-ext run".
 * Its messages are "<length>:<JSON>", see
 * https://firefox-source-docs.mozilla.org/devtools/backend/protocol.html
 */
import * as fs from 'fs';
import * as net from 'net';
import * as os from 'os';
import * as path from 'path';

/** A copy of the extension with Firefox's manifest, and the socket of the debugger. */
export const prepareAddon = () => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'atcoder-companion-'));
    const addon = path.join(folder, 'addon');
    fs.cpSync(path.join(__dirname, '../chrome-extension'), addon, { recursive: true });
    fs.renameSync(path.join(addon, 'firefox_manifest.json'), path.join(addon, 'manifest.json'));
    return { folder, addon, socket: path.join(folder, 'debugger.sock') };
};

export const installAddon = (socket: string, addon: string) => new Promise<void>((resolve, reject) => {
    const connection = net.connect(socket);
    const send = (message: object) => {
        const json = JSON.stringify(message);
        connection.write(`${Buffer.byteLength(json)}:${json}`);
    };
    const receive = (message: any) => {
        if (message.error) {
            reject(new Error(`Firefox did not install the extension: ${message.message ?? message.error}`));
            connection.end();
        } else if (message.applicationType) { // Firefox's first message
            send({ to: 'root', type: 'getRoot' });
        } else if (message.addonsActor) {
            send({ to: message.addonsActor, type: 'installTemporaryAddon', addonPath: addon });
        } else if (message.addon) {
            resolve();
            connection.end();
        }
    };

    let received = Buffer.alloc(0);
    connection.on('error', reject);
    connection.on('data', data => {
        received = Buffer.concat([received, data]);
        while (true) {
            const colon = received.indexOf(':');
            const end = colon + 1 + Number(received.subarray(0, colon));
            if (colon === -1 || received.length < end)
                return;
            const message = JSON.parse(received.subarray(colon + 1, end).toString());
            received = received.subarray(end);
            receive(message);
        }
    });
});
