import type { Currency } from './currency/types.js';

export type Exchange =
  | 'nasdaq'
  | 'nyse'
  | 'amex'
  | 'us-all'
  | 'moex'
  | 'lse'
  | 'bist'
  | 'hkex';
export type ChartType = 'treemap' | 'histogram';
export type DataType = 'marketcap' | 'value' | 'trades' | 'nestedItems';
export type Language = 'en' | 'ru' | 'tr' | 'cn';

const EXCHANGES: ReadonlySet<string> = new Set([
  'nasdaq', 'nyse', 'amex', 'us-all', 'moex', 'lse', 'bist', 'hkex',
]);
const CHART_TYPES: ReadonlySet<string> = new Set(['treemap', 'histogram']);
const DATA_TYPES: ReadonlySet<string> = new Set(['marketcap', 'value', 'trades', 'nestedItems']);
const LANGUAGES: ReadonlySet<string> = new Set(['en', 'ru', 'tr', 'cn']);
const CURRENCIES: ReadonlySet<string> = new Set(['USD', 'RUB', 'EUR', 'GBP', 'TRY', 'HKD']);

export function isExchange(value: unknown): value is Exchange {
  return typeof value === 'string' && EXCHANGES.has(value);
}

export function isChartType(value: unknown): value is ChartType {
  return typeof value === 'string' && CHART_TYPES.has(value);
}

export function isDataType(value: unknown): value is DataType {
  return typeof value === 'string' && DATA_TYPES.has(value);
}

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && LANGUAGES.has(value);
}

export function isCurrency(value: unknown): value is Currency {
  return typeof value === 'string' && CURRENCIES.has(value);
}

export interface AppConfig {
  exchange: Exchange;
  chartType: ChartType;
  dataType: DataType;
  date: string;
  currency: Currency;
  currencyExchangeRate: number;
  language: Language;
}

export interface ChartRenderer<TData = unknown> {
  render(data: TData[], container: HTMLElement): void;
  destroy(): void;
}

export interface SearchableChart<TData = unknown> extends ChartRenderer<TData> {
  searchAndHighlight(query: string): void;
}

export function isSearchableChart<TData>(
  renderer: ChartRenderer<TData> | null,
): renderer is SearchableChart<TData> {
  return (
    renderer !== null &&
    'searchAndHighlight' in renderer &&
    typeof renderer.searchAndHighlight === 'function'
  );
}
