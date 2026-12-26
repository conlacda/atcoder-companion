const BADGE = {
    'AC': `<span class="label label-success" title="${i18n('AC')}">AC</span>`,
    'WA': `<span class="label label-warning" title="${i18n('WA')}">WA</span>`,
    'TLE': `<span class="label label-warning" title="${i18n('TLE')}">TLE</span>`,
    'MLE': `<span class="label label-warning" title="${i18n('MLE')}">MLE</span>`,
    'RE': `<span class="label label-warning" title="${i18n('RE')}">RE</span>`,
    'OLE': `<span class="label label-warning" title="${i18n('OLE')}">OLE</span>`,
    'IE': `<span class="label label-warning" title="${i18n('IE')}">IE</span>`,
    'CE': `<span class="label label-warning" title="${i18n('CE')}">CE</span>`,
    'WJ': `<span class="label label-default" title="${i18n('WJ')}">WJ</span>`,
    'JD': `<span class="label label-default" title="${i18n('JD')}">_STATUS_</span>`
}

// https://atcoder.jp/contests/abc293/glossary
// https://atcoder.jp/contests/cn2016summer-practice/

const PRIORITY_LEVEL = {
    'AC': 2,
    'WA': 0,
    'TLE': 0,
    'MLE': 0,
    'RE': 0,
    'OLE': 0,
    'IE': 0,
    'CE': 0,
    'WJ': 1,
    'JD': 1
}
