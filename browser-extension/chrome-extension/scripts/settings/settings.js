/**
 * The settings, for the popup (index.html) and the page with the big screenshots (settings.html).
 * To add one: here, its default value in shared/user_settings.js, its texts in shared/i18n.js, and its
 * screenshots with chrome-extension-test/tools/settings_screenshots.cjs.
 *
 * name, explanation: keys of I18N_MESSAGES. image: images/settings/<language>/<image>-<off|on>.webp.
 * needs: the setting that must be on. options: a list to choose from, instead of a switch.
 */
const SETTINGS = [
    {
        key: 'prediction', id: 'prediction', name: 'prediction', explanation: 'predictionExplanation', image: 'prediction',
        options: [[0, 'predictionAlways'], [1, 'predictionPast'], [2, 'predictionOff']],
    },
    { key: 'showTaskDifficulty', id: 'show-task-difficulty', name: 'taskDifficulty', explanation: 'taskDifficultyExplanation', image: 'difficulty' },
    { key: 'hideTaskDifficultyInVirtual', id: 'hide-task-difficulty-in-virtual', name: 'taskDifficultyVirtual', explanation: 'taskDifficultyVirtualExplanation', image: 'virtual', needs: 'showTaskDifficulty' },
    { key: 'showPrintPageSubmit', id: 'show-print-page-submit', name: 'printPageSubmit', explanation: 'printPageSubmitExplanation', image: 'print-submit' },
    { key: 'showPracticeSolves', id: 'show-practice-solves', name: 'practiceSolves', explanation: 'practiceSolvesExplanation', image: 'practice' },
    {
        key: 'testcaseSize', id: 'testcase-size', name: 'testCases', explanation: 'testCasesExplanation', image: 'test-cases',
        options: [[0, 'testCasesSample'], [512, 'testCasesSmall'], [100000000000000, 'testCasesAll']],
    },
    { key: 'showDownloadTestcasesButton', id: 'show-download-testcases-button', name: 'downloadButton', explanation: 'downloadButtonExplanation', image: 'download' },
];

/** @returns {HTMLElement} */
const createElement = (tag, properties = {}, ...children) => {
    const element = Object.assign(document.createElement(tag), properties);
    element.append(...children);
    return element;
};

/** The name of a setting, and its switch or its list. */
const createRow = (setting, ...children) => createElement('div', { className: setting.needs ? 'row sub-row' : 'row' },
    createElement('label', { htmlFor: setting.id, textContent: i18n(setting.name) }),
    ...children,
    setting.options
        ? createElement('select', { id: setting.id }, ...setting.options.map(([value, text]) => createElement('option', { value, textContent: i18n(text) })))
        : createElement('input', { type: 'checkbox', id: setting.id }));

const createScreenshot = (setting, state) => createElement('img', {
    src: `images/settings/${document.documentElement.lang}/${setting.image}-${state}.webp`,
    alt: `${i18n(setting.name)} (${state.toUpperCase()})`,
});

/** In the popup: "?" opens the explanation under its setting, and closes the others. */
const createPopupSetting = (setting) => {
    const explanation = createElement('div', { className: 'explanation', id: `explanation-${setting.id}`, hidden: true });
    const button = createElement('button', { type: 'button', className: 'info', textContent: '?', title: i18n('whatIsIt'), ariaLabel: `${i18n(setting.name)}: ${i18n('whatIsIt')}` });
    button.setAttribute('aria-controls', explanation.id);
    button.setAttribute('aria-expanded', 'false');
    button.addEventListener('click', () => {
        const opens = explanation.hidden;
        for (const other of document.querySelectorAll('.explanation'))
            other.hidden = true;
        for (const other of document.querySelectorAll('.info'))
            other.setAttribute('aria-expanded', 'false');
        if (!opens)
            return;
        if (!explanation.hasChildNodes())
            explanation.append(createElement('p', { textContent: i18n(setting.explanation) }), createScreenshot(setting, 'on'));
        explanation.hidden = false;
        button.setAttribute('aria-expanded', 'true');
    });
    return [createRow(setting, button), explanation];
};

/** In the page: the explanation and the two screenshots. */
const createPageSetting = (setting) => [createElement('article', {},
    createRow(setting),
    createElement('p', { textContent: i18n(setting.explanation) }),
    createElement('div', { className: 'screenshots' }, ...['off', 'on'].map(state => createElement('figure', {},
        createElement('figcaption', { className: state, textContent: state.toUpperCase() }),
        createScreenshot(setting, state)))))];

const showSettings = (userSettings) => {
    for (const setting of SETTINGS) {
        const input = document.getElementById(setting.id);
        if (setting.options)
            input.value = String(userSettings[setting.key]);
        else
            input.checked = Boolean(userSettings[setting.key]);
        input.disabled = Boolean(setting.needs) && !userSettings[setting.needs];
    }
};

(async () => {
    // The language last used on AtCoder, else the browser's.
    document.documentElement.lang = await readLocalStorage('language', navigator.language.startsWith('ja') ? 'ja' : 'en');
    for (const element of document.querySelectorAll('[data-i18n]'))
        element.textContent = i18n(element.dataset.i18n);
    document.getElementById('version').textContent = `v${chrome.runtime.getManifest().version}`;

    const settingsPageLink = document.getElementById('open-settings-page');
    const isPopup = Boolean(settingsPageLink);
    document.getElementById('settings').append(...SETTINGS.flatMap(isPopup ? createPopupSetting : createPageSetting));
    settingsPageLink?.addEventListener('click', async (event) => {
        event.preventDefault();
        await chrome.runtime.openOptionsPage();
        window.close();
    });

    let userSettings = await getUserSettings();
    showSettings(userSettings);

    // Each change is saved at once.
    document.addEventListener('change', ({ target }) => {
        const setting = SETTINGS.find(setting => setting.id === target.id);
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
