/**
 * The settings, for the popup (index.html) and the page that explains them (settings.html).
 * To add one: here, its default value in shared/user_settings.js, its texts in shared/i18n.js, and its
 * screenshots with chrome-extension-test/tools/settings_screenshots.cjs.
 *
 * label, explanation: keys of I18N_MESSAGES. image: images/settings/<language>/<image>-<off|on>.webp.
 */
const SETTING_GROUPS = [
    {
        title: 'prediction',
        settings: [{
            key: 'prediction',
            id: 'prediction',
            options: [[0, 'predictionAlways'], [1, 'predictionPast'], [2, 'predictionDisabled']],
            explanation: 'predictionExplanation',
            image: 'prediction',
        }],
    },
    {
        title: 'tasks',
        settings: [
            { key: 'showTaskDifficulty', id: 'show-task-difficulty', label: 'taskDifficulty', explanation: 'taskDifficultyExplanation', image: 'difficulty' },
            { key: 'hideTaskDifficultyInVirtual', id: 'hide-task-difficulty-in-virtual', needs: 'showTaskDifficulty', label: 'taskDifficultyVirtual', explanation: 'taskDifficultyVirtualExplanation', image: 'virtual' },
            { key: 'showPrintPageSubmit', id: 'show-print-page-submit', label: 'printPageSubmit', explanation: 'printPageSubmitExplanation', image: 'print-submit' },
        ],
    },
    {
        title: 'standings',
        settings: [{ key: 'showPracticeSolves', id: 'show-practice-solves', label: 'practiceSolves', explanation: 'practiceSolvesExplanation', image: 'practice' }],
    },
    {
        title: 'testCases',
        settings: [
            {
                key: 'testcaseSize',
                id: 'testcase-size',
                options: [[0, 'testCasesSample'], [512, 'testCasesSmall'], [100000000000000, 'testCasesAll']],
                explanation: 'testCasesExplanation',
                image: 'test-cases',
            },
            { key: 'showDownloadTestcasesButton', id: 'show-download-testcases-button', label: 'downloadButton', explanation: 'downloadButtonExplanation', image: 'download' },
        ],
    },
];
const ALL_SETTINGS = SETTING_GROUPS.flatMap(group => group.settings);

/** @returns {HTMLElement} */
const createElement = (tag, properties = {}, ...children) => {
    const element = Object.assign(document.createElement(tag), properties);
    element.append(...children);
    return element;
};

const createInput = (type, setting, id, text, value) =>
    createElement('label', { className: setting.needs ? 'option sub-option' : 'option', htmlFor: id },
        createElement('input', { type, id, name: setting.id, value }),
        createElement('span', { textContent: i18n(text) }));

/** A checkbox, or one radio button per option. */
const createInputs = (setting) => setting.options
    ? setting.options.map(([value, text]) => createInput('radio', setting, `${setting.id}-${value}`, text, value))
    : [createInput('checkbox', setting, setting.id, setting.label, 1)];

const createExplanation = (setting) => {
    const screenshots = ['off', 'on'].map(state => createElement('figure', {},
        createElement('figcaption', { className: state, textContent: state.toUpperCase() }),
        createElement('img', { src: `images/settings/${document.documentElement.lang}/${setting.image}-${state}.webp`, alt: `${i18n(setting.explanation)} (${state.toUpperCase()})` })));
    return [
        createElement('p', { textContent: i18n(setting.explanation) }),
        createElement('div', { className: 'screenshots' }, ...screenshots),
    ];
};

/** In the popup: a title and its inputs. In the page: a card for each setting, with its explanation. */
const createGroup = (group, withExplanations) => createElement('section', {},
    createElement('h2', { textContent: i18n(group.title) }),
    ...group.settings.flatMap(setting => withExplanations
        ? [createElement('article', {}, ...createInputs(setting), ...createExplanation(setting))]
        : createInputs(setting)));

const showSettings = (userSettings) => {
    for (const setting of ALL_SETTINGS) {
        for (const input of document.getElementsByName(setting.id)) {
            input.checked = setting.options ? Number(input.value) === userSettings[setting.key] : Boolean(userSettings[setting.key]);
            input.disabled = Boolean(setting.needs) && !userSettings[setting.needs];
        }
    }
};

(async () => {
    // The language last used on AtCoder, else the browser's.
    document.documentElement.lang = await readLocalStorage('language', navigator.language.startsWith('ja') ? 'ja' : 'en');
    for (const element of document.querySelectorAll('[data-i18n]'))
        element.textContent = i18n(element.dataset.i18n);
    document.getElementById('version').textContent = `v${chrome.runtime.getManifest().version}`;

    // The popup shows the first group, and the others behind a button.
    const allSettings = document.getElementById('all-settings');
    SETTING_GROUPS.forEach((group, index) => {
        const section = createGroup(group, !allSettings);
        if (!allSettings)
            document.getElementById('settings').append(section);
        else if (index === 0)
            allSettings.before(section);
        else
            allSettings.append(section);
    });

    let userSettings = await getUserSettings();
    showSettings(userSettings);

    // Each change is saved at once.
    document.addEventListener('change', ({ target }) => {
        const setting = ALL_SETTINGS.find(setting => setting.id === target.name);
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

    const toggleButton = document.getElementById('toggle-settings');
    toggleButton?.addEventListener('click', () => {
        allSettings.hidden = !allSettings.hidden;
        toggleButton.ariaExpanded = String(!allSettings.hidden);
        toggleButton.textContent = i18n(allSettings.hidden ? 'showAllSettings' : 'showFewerSettings');
    });

    document.getElementById('open-settings-page')?.addEventListener('click', async () => {
        await chrome.runtime.openOptionsPage();
        window.close();
    });
})();
