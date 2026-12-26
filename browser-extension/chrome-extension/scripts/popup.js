const readLocalStorage = async (key, defaultVal) => {
    return new Promise((resolve, reject) => {
        chrome.storage.local.get([key], function (result) {
            resolve(result[key] ?? defaultVal);
        });
    });
};

const writeLocalStorage = async (key, value) => {
    const obj = {};
    obj[key] = value;
    return chrome.storage.local.set(obj);
};

const DEFAULT_USER_SETTINGS = {
    testcaseSize: 0, // 512,
    prediction: 0,
    showDownloadTestcasesButton: 1,
    showPracticeSolves: 0,
    showTaskDifficulty: 0,
    hideTaskDifficultyInVirtual: 1,
    showPrintPageSubmit: 0
};

(async () => {
    // The language last used on AtCoder, else the browser's.
    document.documentElement.lang = await readLocalStorage('language', navigator.language.startsWith('ja') ? 'ja' : 'en');
    for (const element of document.querySelectorAll('[data-i18n]'))
        element.textContent = i18n(element.dataset.i18n);

    const USER_SETTING_KEY = "user_settings";
    let userSettings = JSON.parse(await readLocalStorage(USER_SETTING_KEY, JSON.stringify({})));
    userSettings = {...DEFAULT_USER_SETTINGS, ...userSettings};

    // The virtual contest option only matters when the colors are on.
    const updateVirtualOption = () => {
        document.getElementById('hide-task-difficulty-in-virtual').disabled = !document.getElementById('show-task-difficulty').checked;
    };

    // Each change is saved at once.
    document.addEventListener('change', () => {
        userSettings.testcaseSize = parseInt(document.querySelector('input[name="testcase-size"]:checked').value);
        userSettings.prediction = parseInt(document.querySelector('input[name="prediction"]:checked').value);
        userSettings.showDownloadTestcasesButton = document.getElementById('show-download-testcases-button').checked ? 1: 0;
        userSettings.showPracticeSolves = document.getElementById('show-practice-solves').checked ? 1 : 0;
        userSettings.showTaskDifficulty = document.getElementById('show-task-difficulty').checked ? 1 : 0;
        userSettings.hideTaskDifficultyInVirtual = document.getElementById('hide-task-difficulty-in-virtual').checked ? 1 : 0;
        updateVirtualOption();
        userSettings.showPrintPageSubmit = document.getElementById('show-print-page-submit').checked ? 1 : 0;
        writeLocalStorage(USER_SETTING_KEY, JSON.stringify(userSettings));
    });

    const sizes = [0, 512, 100000000000000];
    for (let i = 0; i < sizes.length; i++) {
        document.getElementById(`testcase-size-${sizes[i]}`).checked = (sizes[i] === userSettings.testcaseSize);
    }
    
    for (let i = 0; i < 3; i++) {
        document.getElementById(`prediction-${i}`).checked = (i == userSettings.prediction);
    }

    document.getElementById('show-download-testcases-button').checked = userSettings.showDownloadTestcasesButton;
    document.getElementById('show-practice-solves').checked = userSettings.showPracticeSolves;
    document.getElementById('show-task-difficulty').checked = userSettings.showTaskDifficulty;
    document.getElementById('hide-task-difficulty-in-virtual').checked = userSettings.hideTaskDifficultyInVirtual;
    updateVirtualOption();
    document.getElementById('show-print-page-submit').checked = userSettings.showPrintPageSubmit;
})();
