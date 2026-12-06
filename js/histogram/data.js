import { getConfig, EXCHANGE_INFO } from '../config.js';
import { DataService, isAbortError, toError } from '../services/api.js';
export { fetchExchangeRates } from '../currency/index.js';
export async function fetchHistoricalData(signal) {
    const config = getConfig();
    const exchangeInfo = EXCHANGE_INFO[config.exchange];
    const url = `https://raw.githubusercontent.com/finmap-org/${exchangeInfo.dataRepo}/refs/heads/main/history/${config.exchange}.json`;
    try {
        const data = await DataService.fetchJson(url, signal);
        if (!isHistoricalDataResponse(data)) {
            throw new TypeError('Invalid historical-data response');
        }
        return normalizeHistoricalData(data);
    }
    catch (error) {
        if (isAbortError(error)) {
            throw error;
        }
        throw new Error(`Failed to fetch historical data: ${toError(error).message}`, { cause: error });
    }
}
export async function fetchCommodityData(signal) {
    const url = 'https://raw.githubusercontent.com/finmap-org/data-commodity/refs/heads/main/marketdata/brent.json';
    try {
        return parseCommodityData(await DataService.fetchJson(url, signal));
    }
    catch (error) {
        if (isAbortError(error)) {
            throw error;
        }
        console.warn('Failed to fetch commodity data:', error);
        return {};
    }
}
export function convertCurrency(data, exchangeRates) {
    if (Object.keys(exchangeRates).length === 0)
        return data;
    const validDates = data.dates.filter(date => exchangeRates[date]);
    const validIndexes = data.dates
        .map((date, index) => ({ date, index }))
        .filter(item => exchangeRates[item.date])
        .map(item => item.index);
    return {
        dates: validDates,
        sectors: data.sectors.map(sector => ({
            ...sector,
            marketCap: validIndexes.map(i => {
                const date = data.dates[i];
                const rate = date ? exchangeRates[date] : undefined;
                return rate && rate > 0 ? (sector.marketCap[i] || 0) / rate : 0;
            }),
            value: validIndexes.map(i => {
                const date = data.dates[i];
                const rate = date ? exchangeRates[date] : undefined;
                return rate && rate > 0 ? (sector.value[i] || 0) / rate : 0;
            }),
        })),
    };
}
export function calculateTotalValues(data, dataType) {
    return data.dates.map((_, index) => {
        return data.sectors.reduce((total, sector) => {
            if (sector.sectorName === '')
                return total;
            const value = getValueByDataType(sector, dataType, index);
            return total + value;
        }, 0);
    });
}
function getValueByDataType(sector, dataType, index) {
    switch (dataType) {
        case 'marketcap':
            return sector.marketCap[index] || 0;
        case 'value':
            return sector.value[index] || 0;
        case 'trades':
            return sector.tradesNumber[index] || 0;
        case 'nestedItems':
            return sector.itemsNumber[index] || 0;
        default: {
            const exhaustiveCheck = dataType;
            return exhaustiveCheck;
        }
    }
}
const HISTORICAL_SERIES_KEYS = [
    'itemsNumber',
    'marketCap',
    'value',
    'volume',
    'priceChangePct',
    'tradesNumber',
];
function isHistoricalDataResponse(value) {
    if (typeof value !== 'object' || value === null || Array.isArray(value))
        return false;
    const candidate = value;
    if (!Array.isArray(candidate.dates) ||
        !candidate.dates.every((date) => typeof date === 'string') ||
        !Array.isArray(candidate.sectors)) {
        return false;
    }
    const dateCount = candidate.dates.length;
    return candidate.sectors.every((sector) => {
        if (typeof sector !== 'object' || sector === null || Array.isArray(sector)) {
            return false;
        }
        const item = sector;
        return (typeof item.sectorName === 'string' &&
            HISTORICAL_SERIES_KEYS.every(key => {
                const series = item[key];
                return (Array.isArray(series) &&
                    series.length <= dateCount &&
                    series.every((entry) => typeof entry === 'number' && Number.isFinite(entry)));
            }));
    });
}
function normalizeHistoricalData(data) {
    const dateCount = data.dates.length;
    const padSeries = (series) => series.length === dateCount
        ? series
        : [...Array.from({ length: dateCount - series.length }, () => 0), ...series];
    return {
        ...data,
        sectors: data.sectors.map(sector => ({
            ...sector,
            itemsNumber: padSeries(sector.itemsNumber),
            marketCap: padSeries(sector.marketCap),
            value: padSeries(sector.value),
            volume: padSeries(sector.volume),
            priceChangePct: padSeries(sector.priceChangePct),
            tradesNumber: padSeries(sector.tradesNumber),
        })),
    };
}
function parseCommodityData(value) {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        throw new TypeError('Invalid commodity-data response');
    }
    const data = {};
    for (const [date, rawValue] of Object.entries(value)) {
        const amount = typeof rawValue === 'number'
            ? rawValue
            : typeof rawValue === 'string' && rawValue.trim() !== ''
                ? Number(rawValue)
                : Number.NaN;
        if (Number.isFinite(amount)) {
            data[date] = amount;
        }
    }
    return data;
}
//# sourceMappingURL=data.js.map