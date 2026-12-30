const EXCHANGES = new Set([
    'nasdaq',
    'nyse',
    'amex',
    'us-all',
    'moex',
    'lse',
    'bist',
    'hkex',
]);
const CHART_TYPES = new Set(['treemap', 'histogram']);
const DATA_TYPES = new Set(['marketcap', 'value', 'trades', 'nestedItems']);
const LANGUAGES = new Set(['en', 'ru', 'tr', 'cn']);
const CURRENCIES = new Set(['USD', 'RUB', 'EUR', 'GBP', 'TRY', 'HKD']);
export function isExchange(value) {
    return typeof value === 'string' && EXCHANGES.has(value);
}
export function isChartType(value) {
    return typeof value === 'string' && CHART_TYPES.has(value);
}
export function isDataType(value) {
    return typeof value === 'string' && DATA_TYPES.has(value);
}
export function isLanguage(value) {
    return typeof value === 'string' && LANGUAGES.has(value);
}
export function isCurrency(value) {
    return typeof value === 'string' && CURRENCIES.has(value);
}
export function isSearchableChart(renderer) {
    return (renderer !== null &&
        'searchAndHighlight' in renderer &&
        typeof renderer.searchAndHighlight === 'function');
}
//# sourceMappingURL=types.js.map