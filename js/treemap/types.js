import { isExchange } from '../types.js';
export function isMarketDataResponse(value) {
    if (typeof value !== 'object' || value === null || Array.isArray(value))
        return false;
    const securities = value.securities;
    if (typeof securities !== 'object' || securities === null || Array.isArray(securities)) {
        return false;
    }
    const candidate = securities;
    const columns = candidate.columns;
    const rows = candidate.data;
    return (Array.isArray(columns) &&
        columns.every((column) => typeof column === 'string') &&
        Array.isArray(rows) &&
        rows.every((row) => Array.isArray(row) &&
            row.length === columns.length &&
            row.every((entry) => entry === null ||
                typeof entry === 'string' ||
                (typeof entry === 'number' && Number.isFinite(entry)))));
}
export function isLeafNode(node) {
    return !node.children?.length;
}
export function getNodeData(node) {
    return node.data.data;
}
export function getNodeChange(node) {
    return getNodeData(node).priceChangePct ?? 0;
}
export const dataParser = {
    parseSecurityRow(columns, row) {
        const data = {};
        columns.forEach((column, index) => {
            data[column] = row[index] ?? null;
        });
        const str = (value) => value !== null && value !== undefined ? String(value) : '';
        const num = (value) => {
            if (value === null || value === undefined)
                return 0;
            const parsed = Number(value);
            return Number.isFinite(parsed) ? parsed : 0;
        };
        const exchangeValue = str(data.exchange).trim().toLowerCase();
        return {
            exchange: isExchange(exchangeValue) ? exchangeValue : null,
            country: str(data.country),
            type: str(data.type),
            sector: str(data.sector),
            industry: str(data.industry),
            currencyId: str(data.currencyId),
            ticker: str(data.ticker),
            nameEng: str(data.nameEng),
            nameEngShort: str(data.nameEngShort),
            nameOriginal: str(data.nameOriginal),
            nameOriginalShort: str(data.nameOriginalShort),
            priceOpen: num(data.priceOpen),
            priceLastSale: num(data.priceLastSale),
            priceChangePct: data.priceChangePct === null ? null : num(data.priceChangePct),
            volume: num(data.volume),
            value: num(data.value),
            numTrades: num(data.numTrades),
            marketCap: num(data.marketCap),
            listedFrom: str(data.listedFrom),
            listedTill: str(data.listedTill),
            wikiPageIdEng: str(data.wikiPageIdEng),
            wikiPageIdOriginal: str(data.wikiPageIdOriginal),
            nestedItemsCount: num(data.nestedItemsCount),
        };
    },
    validateDataIntegrity(value) {
        return (isMarketDataResponse(value) &&
            value.securities.columns.length > 0 &&
            value.securities.data.length > 0);
    },
};
export function parseMarketData(response) {
    if (!dataParser.validateDataIntegrity(response)) {
        return [];
    }
    return response.securities.data.map(row => dataParser.parseSecurityRow(response.securities.columns, row));
}
export function getDisplayName(data, language, exchangeLanguage) {
    if (exchangeLanguage &&
        language !== 'en' &&
        language === exchangeLanguage &&
        data.nameOriginalShort) {
        return data.nameOriginalShort;
    }
    return data.nameEng;
}
//# sourceMappingURL=types.js.map