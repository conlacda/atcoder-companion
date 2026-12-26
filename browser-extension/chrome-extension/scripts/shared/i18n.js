/**
 * The extension's texts, in the language chosen on AtCoder (its "日本語 / English" menu).
 * AtCoder keeps "Copy" and "Copied!" in English on its Japanese pages: so do we.
 */
const I18N_MESSAGES = {
    // Task pages
    downloadAll: { en: 'Download all test cases ({0})', ja: 'すべてのテストケースをダウンロード ({0})' },
    downloadOnce: { en: 'Just click once to download.', ja: '1回だけクリックしてください。' },
    loadLargeTestCases: {
        en: 'The size of all the test cases is too large ({0}). Loading all of them might make your browser crash. Still load?',
        ja: 'テストケースの合計サイズが大きすぎます ({0})。すべて読み込むとブラウザがクラッシュする可能性があります。読み込みますか？',
    },
    testCaseInput: { en: '{0} Input', ja: '{0} 入力' },
    testCaseOutput: { en: '{0} Output', ja: '{0} 出力' },

    // Task list
    status: { en: 'Status', ja: '結果' },
    AC: { en: 'Accepted', ja: '正解' },
    WA: { en: 'Wrong Answer', ja: '不正解' },
    TLE: { en: 'Time Limit Exceeded', ja: '実行時間制限超過' },
    MLE: { en: 'Memory Limit Exceeded', ja: 'メモリ制限超過' },
    RE: { en: 'Runtime Error', ja: '実行時エラー' },
    OLE: { en: 'Output Limit Exceeded', ja: '出力制限超過' },
    IE: { en: 'Internal Error', ja: '内部エラー' },
    CE: { en: 'Compilation Error', ja: 'コンパイルエラー' },
    WJ: { en: 'Waiting for Judging', ja: 'ジャッジ待ち' },
    JD: { en: 'Judging', ja: 'ジャッジ中' },

    // Submission pages and custom test
    input: { en: 'Input', ja: '入力' },
    output: { en: 'Output', ja: '出力' },
    debug: { en: 'Debug', ja: 'デバッグ' },
    expectedOutput: { en: 'Expected Output', ja: '期待される出力' },
    multipleOutputs: {
        en: '* There can be multiple outputs that are accepted as correct, depending on each problem.',
        ja: '* 問題によっては、正解となる出力が複数あります。',
    },

    // Standings
    performance: { en: 'Performance', ja: 'パフォーマンス' },
    diff: { en: 'Diff', ja: 'レーティングの増減' },
    colorChange: { en: 'Color change', ja: '色の変化' },
    notSure: { en: 'not sure', ja: '不正確な可能性があります' },
    afterContest: { en: 'after contest', ja: 'コンテスト終了後' },
    didNotJoin: { en: 'Did not join the contest', ja: 'コンテスト不参加' },

    // Clock
    virtualContest: { en: 'Virtual contest', ja: 'バーチャル参加' },

    // Settings: the popup and the page
    showAllSettings: { en: 'Show all settings', ja: 'すべての設定を表示' },
    showFewerSettings: { en: 'Show fewer settings', ja: '設定を閉じる' },
    settingsPage: { en: 'Settings & explanations', ja: '設定と説明' },
    settingsIntroduction: {
        en: 'Changes are saved at once. Reload the AtCoder page to see them. In most screenshots, OFF is AtCoder without the extension.',
        ja: '変更はすぐに保存されます。AtCoderのページを再読み込みすると反映されます。スクリーンショットのOFFは、ほとんどの場合、拡張機能なしのAtCoderです。',
    },

    prediction: { en: 'Performance & rating prediction', ja: 'パフォーマンス・レーティングの予測' },
    predictionAlways: { en: 'Always show predictions', ja: '常に表示' },
    predictionPast: { en: 'Past contests only', ja: '過去のコンテストのみ' },
    predictionDisabled: { en: 'Disable this feature', ja: '表示しない' },
    predictionExplanation: {
        en: 'Adds 3 columns to the standings: the performance ⚡, the rating change 🔺 and the new rating 🌈. During a contest they are predictions. To focus on the tasks during a contest, choose "Past contests only".',
        ja: '順位表に3つの列を追加します: パフォーマンス ⚡、レーティングの増減 🔺、新しいレーティング 🌈。コンテスト中は予測値です。コンテスト中に問題に集中したい場合は「過去のコンテストのみ」を選んでください。',
    },

    tasks: { en: 'Tasks', ja: '問題' },
    taskDifficulty: {
        en: 'Color task names by estimated difficulty (past contests)',
        ja: '問題名を推定難易度で色分けする (過去のコンテスト)',
    },
    taskDifficultyExplanation: {
        en: 'Uses AtCoder\'s rating colors. For example, about half of the cyan users can solve a cyan task.',
        ja: 'AtCoderのレーティングの色を使います。例えば、水色の問題は水色のユーザの約半数が解ける問題です。',
    },
    taskDifficultyVirtual: { en: 'Hide the colors during a virtual contest', ja: 'バーチャル参加中は色を隠す' },
    taskDifficultyVirtualExplanation: {
        en: 'The colors of the contest stay hidden until your virtual contest ends, so they do not spoil the difficulty.',
        ja: '難易度のネタバレを防ぐため、バーチャル参加が終わるまでそのコンテストの色を隠します。',
    },
    printPageSubmit: {
        en: 'Show a submit button after each task on the "Tasks for printing" page',
        ja: '「印刷用問題文」ページの各問題の最後に提出ボタンを表示',
    },
    printPageSubmitExplanation: {
        en: 'This page has all the tasks of the contest. The button opens a new tab, so the page stays open.',
        ja: 'このページにはコンテストのすべての問題が載っています。提出ページは新しいタブで開くので、このページは開いたままです。',
    },

    standings: { en: 'Standings', ja: '順位表' },
    practiceSolves: {
        en: 'Show what you and your favorites solved after the contest',
        ja: '自分とお気に入りのユーザがコンテスト終了後に解いた問題を表示',
    },
    practiceSolvesExplanation: {
        en: 'On the standings of past contests, in grey with a *.',
        ja: '過去のコンテストの順位表に、灰色の * 付きで表示します。',
    },

    testCases: { en: 'Test cases', ja: 'テストケース' },
    testCasesSample: { en: 'Show sample test cases only', ja: 'サンプルのみ表示' },
    testCasesSmall: { en: 'Show small test cases (<=512KB)', ja: '小さいテストケースを表示 (512KB以下)' },
    testCasesAll: { en: 'Show all test cases', ja: 'すべてのテストケースを表示' },
    testCasesExplanation: {
        en: 'Adds the test cases of the judge after the samples of a task. Only some older contests have them.',
        ja: '問題文のサンプルの後に、ジャッジのテストケースを追加します。一部の過去のコンテストのみ対応しています。',
    },
    downloadButton: { en: 'Show download testcases button', ja: 'テストケースのダウンロードボタンを表示' },
    downloadButtonExplanation: {
        en: 'A button next to the task name downloads all its test cases in a zip file. Only some older contests have them.',
        ja: '問題名の横のボタンで、すべてのテストケースをzipファイルでダウンロードできます。一部の過去のコンテストのみ対応しています。',
    },

    // Popup
    source: { en: 'Source on GitHub', ja: 'ソースコード (GitHub)' },
    archive: { en: 'Archived test cases', ja: 'テストケースのアーカイブ' },
    foundBug: { en: 'Found a bug?', ja: '不具合を見つけた場合は' },
    reportBug: { en: 'Report it on GitHub', ja: 'GitHubで報告してください' },
};

/** @returns {string|undefined} AtCoder's language, 'en' or 'ja'; undefined on a page without it. */
const getAtCoderLanguage = () => document.querySelector('meta[http-equiv="Content-Language"]')?.content;

/**
 * Call it once the page is loaded. The popup is not an AtCoder page: it sets its own `lang`.
 * @param {string} key
 * @param {...(string|number)} values - They replace {0}, {1}...
 * @returns {string}
 */
const i18n = (key, ...values) => {
    const language = (getAtCoderLanguage() ?? document.documentElement.lang) === 'ja' ? 'ja' : 'en';
    return I18N_MESSAGES[key][language].replace(/\{(\d)\}/g, (_, index) => values[index]);
};
