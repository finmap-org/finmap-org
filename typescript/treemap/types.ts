import type { HierarchyNode as D3HierarchyNode, HierarchyRectangularNode } from 'd3';
import { isExchange, type Exchange, type Language } from '../types.js';

export type RawSecurityValue = string | number | null;
export type RawSecurityRow = RawSecurityValue[];

export interface MarketDataResponse {
  securities: {
    columns: string[];
    data: RawSecurityRow[];
  };
}

export interface MarketData {
  exchange: Exchange | null;
  country: string;
  type: string;
  sector: string;
  industry: string;
  currencyId: string;
  ticker: string;
  nameEng: string;
  nameEngShort: string;
  nameOriginal: string;
  nameOriginalShort: string;
  priceOpen: number;
  priceLastSale: number;
  priceChangePct: number | null;
  volume: number;
  value: number;
  numTrades: number;
  marketCap: number;
  listedFrom: string;
  listedTill: string;
  wikiPageIdEng: string;
  wikiPageIdOriginal: string;
  nestedItemsCount: number;
  positionValue?: number;
  isPortfolio?: boolean;
}

export interface HierarchyDatum {
  data: MarketData;
  children?: HierarchyDatum[];
}

export type HierarchyNode = D3HierarchyNode<HierarchyDatum>;
export type TreemapNode = HierarchyRectangularNode<HierarchyDatum>;

export interface PathbarItem {
  name: string;
  node: HierarchyNode;
}

export interface DataParser {
  parseSecurityRow(columns: string[], row: RawSecurityRow): MarketData;
  validateDataIntegrity(data: unknown): data is MarketDataResponse;
}

export function isMarketDataResponse(value: unknown): value is MarketDataResponse {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;

  const securities = (value as Record<string, unknown>).securities;
  if (typeof securities !== 'object' || securities === null || Array.isArray(securities)) {
    return false;
  }

  const candidate = securities as Record<string, unknown>;
  const columns = candidate.columns;
  const rows = candidate.data;

  return (
    Array.isArray(columns) &&
    columns.every((column: unknown) => typeof column === 'string') &&
    Array.isArray(rows) &&
    rows.every(
      (row: unknown) =>
        Array.isArray(row) &&
        row.length === columns.length &&
        row.every(
          (entry: unknown) =>
            entry === null ||
            typeof entry === 'string' ||
            (typeof entry === 'number' && Number.isFinite(entry)),
        ),
    )
  );
}

export function isLeafNode(node: HierarchyNode): boolean {
  return !node.children?.length;
}

export function getNodeData(node: HierarchyNode): MarketData {
  return node.data.data;
}

export function getNodeChange(node: HierarchyNode): number {
  return getNodeData(node).priceChangePct ?? 0;
}

export const dataParser: DataParser = {
  parseSecurityRow(columns: string[], row: RawSecurityRow): MarketData {
    const data: Record<string, RawSecurityValue | undefined> = {};
    columns.forEach((column, index) => {
      data[column] = row[index] ?? null;
    });

    const str = (value: RawSecurityValue | undefined): string =>
      value !== null && value !== undefined ? String(value) : '';
    const num = (value: RawSecurityValue | undefined): number => {
      if (value === null || value === undefined) return 0;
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

  validateDataIntegrity(value: unknown): value is MarketDataResponse {
    return (
      isMarketDataResponse(value) &&
      value.securities.columns.length > 0 &&
      value.securities.data.length > 0
    );
  },
};

export function parseMarketData(response: MarketDataResponse): MarketData[] {
  if (!dataParser.validateDataIntegrity(response)) {
    return [];
  }

  return response.securities.data.map(row =>
    dataParser.parseSecurityRow(response.securities.columns, row),
  );
}

export function getDisplayName(
  data: MarketData,
  language: Language,
  exchangeLanguage: string | null,
): string {
  if (
    exchangeLanguage &&
    language !== 'en' &&
    language === exchangeLanguage &&
    data.nameOriginalShort
  ) {
    return data.nameOriginalShort;
  }
  return data.nameEng;
}
