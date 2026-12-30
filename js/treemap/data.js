import { parseMarketData, isMarketDataResponse } from './types.js';
import { getConfig, EXCHANGE_INFO } from '../config.js';
import { convertCurrencyValues } from '../currency/data.js';
import { DataService, HttpError, isAbortError, toError } from '../services/api.js';
export function buildHierarchy(data) {
    const securitiesMap = new Map();
    const sectors = new Map();
    let rootSector = null;
    for (const item of data) {
        if (item.type === 'sector') {
            if (item.sector === '') {
                rootSector = item;
            }
            else {
                sectors.set(item.ticker, item);
            }
        }
        else {
            const existing = securitiesMap.get(item.sector) ?? [];
            existing.push(item);
            securitiesMap.set(item.sector, existing);
        }
    }
    if (!rootSector) {
        rootSector = {
            exchange: null,
            country: '',
            type: 'sector',
            sector: '',
            industry: '',
            currencyId: '',
            ticker: 'MARKET',
            nameEng: 'Market',
            nameEngShort: 'Market',
            nameOriginal: 'Market',
            nameOriginalShort: 'Market',
            priceOpen: 0,
            priceLastSale: 0,
            priceChangePct: 0,
            volume: 0,
            value: 0,
            numTrades: 0,
            marketCap: 0,
            listedFrom: '',
            listedTill: '',
            wikiPageIdEng: '',
            wikiPageIdOriginal: '',
            nestedItemsCount: 0,
        };
    }
    const children = Array.from(sectors.entries()).map(([sectorTicker, sectorData]) => ({
        data: sectorData,
        children: (securitiesMap.get(sectorTicker) ?? []).map(security => ({
            data: security,
        })),
    }));
    const hierarchyData = { data: rootSector, children };
    return d3
        .hierarchy(hierarchyData)
        .sum(datum => (datum.children ? 0 : getValueForDataType(datum.data)))
        .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
}
export function getValueForDataType(item) {
    const config = getConfig();
    if (item.positionValue !== undefined) {
        return item.positionValue;
    }
    switch (config.dataType) {
        case 'marketcap':
            return item.marketCap;
        case 'value':
            return item.value;
        case 'trades':
            return item.numTrades;
        case 'nestedItems':
            return item.nestedItemsCount;
        default: {
            const exhaustiveCheck = config.dataType;
            return exhaustiveCheck;
        }
    }
}
export async function fetchMarketData(signal) {
    const config = getConfig();
    const exchangeInfo = EXCHANGE_INFO[config.exchange];
    const url = `https://raw.githubusercontent.com/finmap-org/${exchangeInfo.dataRepo}/refs/heads/main/marketdata/${config.date}/${config.exchange}.json`;
    try {
        const response = await DataService.fetchJson(url, signal);
        if (!isMarketDataResponse(response)) {
            throw new TypeError('Invalid market-data response');
        }
        let marketData = parseMarketData(response);
        if (config.currency !== exchangeInfo.nativeCurrency) {
            marketData = await convertCurrencyValues(marketData, exchangeInfo.nativeCurrency, config.currency, config.date);
        }
        return marketData;
    }
    catch (error) {
        if (isAbortError(error) || error instanceof HttpError) {
            throw error;
        }
        throw new Error(`Failed to fetch market data: ${toError(error).message}`, { cause: error });
    }
}
//# sourceMappingURL=data.js.map