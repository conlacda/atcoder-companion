/**
 * The settings, for the popup (index.html) and the page with the big screenshots (settings.html).
 * To add one: here, its default value in shared/user_settings.js, its texts in shared/i18n.js, and its
 * screenshots with chrome-extension-test/tools/settings_screenshots.cjs.
 *
 * key: in the saved settings, the id of its switch or list, its texts in I18N_MESSAGES (<key> and
 * <key>Explanation), and its screenshots (images/settings/<language>/<key>-<off|on>.webp).
 * needs: the setting that must be on. The screenshots of that one are enough: this one has none.
 * options: a list to choose from, instead of a switch.
 */
const SETTINGS = [
    {
        key: 'prediction',
        options: [
            [0, 'predictionAlways'],
            [1, 'predictionPast'],
            [2, 'predictionOff'],
        ],
    },
    { key: 'showTaskDifficulty' },
    { key: 'hideTaskDifficultyInVirtual', needs: 'showTaskDifficulty' },
    { key: 'showSubmitBtnsInTaskPrint' },
    { key: 'showPracticeSolves' },
    {
        key: 'testcaseSize',
        options: [
            [0, 'testCasesSample'],
            [512, 'testCasesSmall'],
            [100000000000000, 'testCasesAll'],
        ],
    },
    { key: 'showDownloadTestcasesButton' },
];

const hasScreenshots = (setting) => !setting.needs;

/** @returns {HTMLElement} */
const createElement = (tag, properties = {}, ...children) => {
    const element = document.createElement(tag);
    for (const [name, value] of Object.entries(properties)) element[name] = value;
    element.append(...children);
    return element;
};

/** The name of a setting, and its switch or its list. */
const createRow = (setting, ...children) =>
    createElement(
        'div',
        { className: setting.needs ? 'row sub-row' : 'row' },
        createElement('label', { htmlFor: setting.key, textContent: i18n(setting.key) }),
        ...children,
        setting.options
            ? createElement(
                  'select',
                  { id: setting.key },
                  ...setting.options.map(([value, text]) =>
                      createElement('option', { value, textContent: i18n(text) }),
                  ),
              )
            : createElement('input', { type: 'checkbox', id: setting.key }),
    );

const createScreenshot = (setting, state) =>
    createElement('img', {
        src: `images/settings/${getAtCoderLanguage()}/${setting.key}-${state}.webp`,
        alt: `${i18n(setting.key)} (${state.toUpperCase()})`,
    });

/**
 * In the popup: a click on "?" shows a picture under the settings. The popup grows with its content, to
 * 600 px high at most. Beside the settings, the picture would move them while the popup grows.
 */
const createPopupSetting = (setting) => {
    if (!hasScreenshots(setting)) return [createRow(setting)];

    const button = createElement('button', { type: 'button', className: 'info', textContent: '?' });
    button.addEventListener('click', () => togglePicture(setting, button));
    return [createRow(setting, button)];
};

/** Shows the picture of a setting, or hides it if it is already open. */
const togglePicture = (setting, button) => {
    const picture = document.getElementById('picture');
    picture.hidden = button.classList.contains('open');
    document.querySelector('.info.open')?.classList.remove('open');
    if (picture.hidden) return;

    button.classList.add('open');
    picture.replaceChildren(
        createElement('h2', { textContent: i18n(setting.key) }),
        createElement('p', { textContent: i18n(`${setting.key}Explanation`) }),
        createScreenshot(setting, 'on'),
    );
};

const createOffAndOnScreenshots = (setting) =>
    createElement(
        'div',
        { className: 'screenshots' },
        ...['off', 'on'].map((state) =>
            createElement(
                'figure',
                {},
                createElement('figcaption', { className: state, textContent: state.toUpperCase() }),
                createScreenshot(setting, state),
            ),
        ),
    );

/** In the page: the explanation and the two screenshots. */
const createPageSetting = (setting) => {
    const article = createElement(
        'article',
        {},
        createRow(setting),
        createElement('p', { textContent: i18n(`${setting.key}Explanation`) }),
    );
    if (hasScreenshots(setting)) article.append(createOffAndOnScreenshots(setting));
    return [article];
};

const showSettings = (userSettings) => {
    for (const setting of SETTINGS) {
        const input = document.getElementById(setting.key);
        if (setting.options) input.value = String(userSettings[setting.key]);
        else input.checked = Boolean(userSettings[setting.key]);
        input.disabled = Boolean(setting.needs) && !userSettings[setting.needs];
    }
};

(async () => {
    // The language last used on AtCoder, in the same tag as AtCoder's.
    document.head.append(
        createElement('meta', { httpEquiv: 'Content-Language', content: await readLocalStorage('language', 'en') }),
    );
    for (const element of document.querySelectorAll('[data-i18n]')) element.textContent = i18n(element.dataset.i18n);
    document.getElementById('version').textContent = `v${chrome.runtime.getManifest().version}`;

    const settingsPageLink = document.getElementById('open-settings-page');
    const isPopup = Boolean(settingsPageLink);
    document.getElementById('settings').append(...SETTINGS.flatMap(isPopup ? createPopupSetting : createPageSetting));
    if (isPopup) {
        // Loaded before the first click.
        for (const setting of SETTINGS.filter(hasScreenshots)) createScreenshot(setting, 'on');
    }
    settingsPageLink?.addEventListener('click', async (event) => {
        event.preventDefault();
        await chrome.runtime.openOptionsPage();
        window.close();
    });

    let userSettings = await getUserSettings();
    showSettings(userSettings);

    // Each change is saved at once.
    document.addEventListener('change', ({ target }) => {
        const setting = SETTINGS.find((setting) => setting.key === target.id);
        userSettings[setting.key] = setting.options ? Number(target.value) : Number(target.checked);
        showSettings(userSettings);
        writeLocalStorage(USER_SETTING_KEY, JSON.stringify(userSettings));
    });

    // Changed in the other one, the popup or the page.
    chrome.storage.onChanged.addListener(async (changes) => {
        if (changes[USER_SETTING_KEY] && !document.hasFocus()) {
            userSettings = await getUserSettings();
            showSettings(userSettings);
        }
    });
})();
