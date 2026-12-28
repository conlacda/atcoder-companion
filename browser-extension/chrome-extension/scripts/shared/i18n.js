/**
 * The extension's texts, in the language chosen on AtCoder (its "日本語 / English" menu).
 * AtCoder keeps "Copy" and "Copied!" in English on its Japanese pages: so do we.
 */
const I18N_MESSAGES = {
    // Task pages
    downloadTestcases: { en: 'Download all test cases ({0})', ja: 'すべてのテストケースをダウンロード ({0})' },
    loadLargeTestCases: {
        en: 'The size of all the test cases is too large ({0}). Loading all of them might make your browser crash. Still load?',
        ja: 'テストケースの合計サイズが大きすぎます ({0})。すべて読み込むとブラウザが落ちることがあります。読み込みますか？',
    },
    testcaseInput: { en: '{0} Input', ja: '{0} 入力' },
    testcaseOutput: { en: '{0} Output', ja: '{0} 出力' },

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
    afterContest: { en: 'after contest', ja: 'コンテスト終了後' },
    didNotJoin: { en: 'Did not join the contest', ja: 'コンテスト不参加' },
};

const getAtCoderLanguage = () => document.querySelector('meta[http-equiv="Content-Language"]')?.content || 'en';

/**
 * Call it once the page is loaded.
 * @param {string} key
 * @param {...(string|number)} values - They replace {0}, {1}...
 * @returns {string}
 * @example
 * i18n('status'); // 'Status', or '結果' in Japanese
 * i18n('testcaseInput', 'sample00.txt'); // 'sample00.txt Input', or 'sample00.txt 入力'
 */
const i18n = (key, ...values) =>
    I18N_MESSAGES[key][getAtCoderLanguage()].replace(/\{(\d)\}/g, (_, index) => values[index]);
