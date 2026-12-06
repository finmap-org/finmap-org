export interface HistoricalDataResponse {
  dates: string[];
  sectors: HistoricalSector[];
}

export interface HistoricalSector {
  sectorName: string;
  itemsNumber: number[];
  marketCap: number[];
  value: number[];
  volume: number[];
  priceChangePct: number[];
  tradesNumber: number[];
}

export interface ExchangeRateData {
  [date: string]: number;
}

export interface CommodityData {
  [date: string]: number;
}

