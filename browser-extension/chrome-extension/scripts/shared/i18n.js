/**
 * The extension's texts, in the language chosen on AtCoder (its "日本語 / English" menu).
 * AtCoder keeps "Copy" and "Copied!" in English on its Japanese pages: so do we.
 */
const I18N_MESSAGES = {
    // Task pages
    downloadAll: { en: 'Download all test cases ({0})', ja: 'すべてのテストケースをダウンロード ({0})' },
    downloadOnce: { en: 'Just click once to download.', ja: '1回クリックするだけでダウンロードできます。' },
    loadLargeTestCases: {
        en: 'The size of all the test cases is too large ({0}). Loading all of them might make your browser crash. Still load?',
        ja: 'テストケースの合計サイズが大きすぎます ({0})。すべて読み込むとブラウザが落ちることがあります。読み込みますか？',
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
    diff: { en: 'Diff', ja: '差分' },
    colorChange: { en: 'Color change', ja: '色の変化' },
    notSure: { en: 'not sure', ja: '正確ではないかもしれません' },
    afterContest: { en: 'after contest', ja: 'コンテスト終了後' },
    didNotJoin: { en: 'Did not join the contest', ja: 'コンテスト不参加' },

    // Clock
    virtualContest: { en: 'Virtual contest', ja: 'バーチャル参加' },

    // Settings: the popup and the page
    explanations: { en: 'Explanations', ja: '説明' },
    whatIsIt: { en: 'What is it?', ja: '説明を見る' },
    settingsIntroduction: {
        en: 'Changes are saved at once. Reload the AtCoder page to see them. In most screenshots, OFF is AtCoder without the extension. The red rectangles show what changes.',
        ja: '変更はすぐに保存されます。AtCoderのページを再読み込みすると反映されます。ほとんどのスクリーンショットで、OFFは拡張機能を使っていない状態です。赤い枠は変わる部分です。',
    },

    prediction: { en: 'Rating prediction', ja: 'レーティング予測' },
    predictionAlways: { en: 'Always', ja: '常に表示' },
    predictionPast: { en: 'Past contests', ja: '終了後のみ' },
    predictionOff: { en: 'Off', ja: 'オフ' },
    predictionExplanation: {
        en: 'Adds the performance ⚡, the rating change 🔺 and the new rating 🌈 to the standings. During a contest, they are predictions.',
        ja: '順位表にパフォーマンス ⚡、差分 🔺、新Rating 🌈 を追加します。コンテスト中は予測値です。',
    },
    taskDifficulty: { en: 'Task difficulty colors', ja: '問題名を難易度で色分け' },
    taskDifficultyExplanation: {
        en: 'Colors the task names of past contests with AtCoder\'s rating colors. About half of the cyan users can solve a cyan task.',
        ja: '過去のコンテストの問題名に、AtCoderのレーティングの色を付けます。水色の問題は、水色のユーザの約半数が解ける問題です。',
    },
    taskDifficultyVirtual: { en: 'Hide in virtual contests', ja: 'バーチャル参加中は隠す' },
    taskDifficultyVirtualExplanation: {
        en: 'Hides the colors of the contest until your virtual contest ends, so they do not spoil the difficulty.',
        ja: 'バーチャル参加が終わるまで、問題名の色を隠します。難易度のネタバレを防げます。',
    },
    printPageSubmit: { en: 'Submit button on the print page', ja: '印刷用問題文に提出ボタン' },
    printPageSubmitExplanation: {
        en: 'Adds a submit button after each task of "Tasks for printing". It opens a new tab, so the page stays open.',
        ja: '「印刷用問題文」の各問題の最後に提出ボタンを追加します。提出ページは新しいタブで開くので、元のページは開いたままです。',
    },
    practiceSolves: { en: 'Practice solves in standings', ja: '終了後の正解を順位表に表示' },
    practiceSolvesExplanation: {
        en: 'Shows what you and your favorites solved after a contest, in grey with a *.',
        ja: '自分とお気に入りのユーザがコンテスト終了後に正解した問題を、灰色で * を付けて表示します。',
    },
    testCases: { en: 'Extra test cases', ja: '追加のテストケース' },
    testCasesSample: { en: 'Samples only', ja: 'サンプルのみ' },
    testCasesSmall: { en: 'Up to 512KB', ja: '512KB以下' },
    testCasesAll: { en: 'All', ja: 'すべて' },
    testCasesExplanation: {
        en: 'Adds the judge\'s test cases after the samples of a task. Only some older contests have them.',
        ja: '問題文のサンプルの後に、採点用のテストケースを追加します。使えるのは一部の古いコンテストだけです。',
    },
    downloadButton: { en: 'Test case download button', ja: 'テストケースのダウンロード' },
    downloadButtonExplanation: {
        en: 'Adds a button that downloads all the test cases of a task in a zip file. Only some older contests have them.',
        ja: '問題のテストケースをすべてZIPでダウンロードできるボタンを追加します。使えるのは一部の古いコンテストだけです。',
    },

    archive: { en: 'Test case archive', ja: 'テストケース集' },
    reportBug: { en: 'Report a bug', ja: '不具合を報告' },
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
