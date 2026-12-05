import type { NewsItem, CompanyInfo } from './types.js';
import type { Exchange, Language } from '../types.js';
import { getConfig } from '../config.js';
import { DataService, isAbortError } from '../services/api.js';

interface TimedNewsItem extends NewsItem {
  timestamp: number;
}

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as UnknownRecord
    : null;
}

function getValueAtPath(value: unknown, ...path: string[]): unknown {
  let current = value;

  for (const key of path) {
    const record = asRecord(current);
    if (!record) return undefined;
    current = record[key];
  }

  return current;
}

function getStringAtPath(value: unknown, ...path: string[]): string {
  const result = getValueAtPath(value, ...path);
  return typeof result === 'string' ? result : '';
}

export function escapeHtml(str: string): string {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export async function fetchNews(
  ticker: string,
  companyName: string,
  date: string,
  signal?: AbortSignal,
): Promise<NewsItem[]> {
  const { language } = getConfig();
  const languageParams: Record<Language, string> = {
    en: 'hl=en-US&gl=US&ceid=US:en',
    ru: 'hl=ru&gl=RU&ceid=RU:ru',
    tr: 'hl=tr-TR&gl=TR&ceid=TR:tr',
    cn: 'hl=zh-HK&gl=HK&ceid=HK:zh-Hant',
  };

  const newsQuery = encodeURIComponent(companyName.split(' ').slice(0, 2).join(' '));
  const formattedDate = date.replace(/\//g, '-');
  const url = `https://news.finmap.org/${language}:${ticker}.xml?q=${newsQuery}+before:${formattedDate}&${languageParams[language]}&_=${new Date().toISOString().split(':')[0]}`;

  try {
    const xmlText = await DataService.fetchText(url, signal);
    const xmlDoc = new DOMParser().parseFromString(xmlText, 'application/xml');
    if (xmlDoc.querySelector('parsererror')) {
      throw new Error('XML parsing failed');
    }

    const newsItems: TimedNewsItem[] = Array.from(xmlDoc.getElementsByTagName('item'))
      .map(item => {
        const title = item.getElementsByTagName('title')[0]?.textContent?.trim() ?? '';
        const link = item.getElementsByTagName('link')[0]?.textContent?.trim() ?? '';
        const pubDate = item.getElementsByTagName('pubDate')[0]?.textContent ?? '';
        const source = item.getElementsByTagName('source')[0]?.textContent?.trim() ?? '';
        const sourceUrl =
          item.getElementsByTagName('source')[0]?.getAttribute('url')?.trim() ?? '';

        return {
          title,
          link,
          pubDate: formatNewsDate(pubDate),
          source,
          sourceUrl,
          timestamp: Date.parse(pubDate) || 0,
        };
      })
      .filter(item => item.title.length > 0 && item.link.length > 0)
      .sort((a, b) => b.timestamp - a.timestamp);

    return newsItems.map(({ timestamp: _timestamp, ...item }) => item);
  } catch (error: unknown) {
    if (isAbortError(error)) throw error;
    console.warn('Failed to fetch news:', error);
    return [];
  }
}

function formatNewsDate(pubDateStr: string): string {
  if (!pubDateStr) return '';

  const date = new Date(pubDateStr);
  if (Number.isNaN(date.getTime())) return pubDateStr;

  const options: Intl.DateTimeFormatOptions = {
    month: 'long',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  };

  return date.toLocaleDateString('en-US', options);
}

export async function fetchCompanyInfo(
  exchange: Exchange | null,
  ticker: string,
  wikiPageIdEng?: string,
  wikiPageIdOriginal?: string,
  signal?: AbortSignal,
): Promise<CompanyInfo | null> {
  const { language } = getConfig();

  try {
    switch (exchange) {
      case 'nasdaq':
      case 'nyse':
      case 'amex':
      case 'us-all':
        return await fetchUSCompanyInfo(exchange, ticker, signal);
      case 'moex':
        return await fetchWikiInfo(wikiPageIdEng, wikiPageIdOriginal, language, signal);
      case 'hkex':
        return await fetchHKCompanyInfo(ticker, language, signal);
      default:
        return null;
    }
  } catch (error: unknown) {
    if (isAbortError(error)) throw error;
    console.warn('Failed to fetch company info:', error);
    return null;
  }
}

type USExchange = Extract<Exchange, 'nasdaq' | 'nyse' | 'amex' | 'us-all'>;

async function fetchUSCompanyInfo(
  exchange: USExchange,
  ticker: string,
  signal?: AbortSignal,
): Promise<CompanyInfo | null> {
  const url = `https://raw.githubusercontent.com/finmap-org/data-us/refs/heads/main/securities/${exchange}/${ticker[0]}/${ticker}.json`;

  try {
    const response = await DataService.fetchJson(url, signal);
    const description = getStringAtPath(response, 'data', 'CompanyDescription', 'value').trim();
    const sourceLink = getStringAtPath(response, 'data', 'CompanyUrl', 'value').trim();
    if (!description && !sourceLink) return null;
    return { description, sourceLink };
  } catch (error: unknown) {
    if (isAbortError(error)) throw error;
    console.warn(`Failed to fetch US company info for ${ticker}:`, error);
    return null;
  }
}

async function fetchHKCompanyInfo(
  ticker: string,
  language: Language,
  signal?: AbortSignal,
): Promise<CompanyInfo | null> {
  const lang = language === 'cn' ? 'chi' : 'eng';
  const url = `https://raw.githubusercontent.com/finmap-org/data-hongkong/refs/heads/main/securities/hkex/${lang}/${ticker[0]}/${ticker}.json`;

  try {
    const response = await DataService.fetchJson(url, signal);
    const description = getStringAtPath(response, 'data', 'quote', 'summary').trim();
    if (!description) return null;
    return { description, sourceLink: '' };
  } catch (error: unknown) {
    if (isAbortError(error)) throw error;
    console.warn(`Failed to fetch HK company info for ${ticker}:`, error);
    return null;
  }
}

async function fetchWikiInfo(
  wikiPageIdEng: string | undefined,
  wikiPageIdOriginal: string | undefined,
  language: Language,
  signal?: AbortSignal,
): Promise<CompanyInfo | null> {
  const wikiPageId =
    language === 'ru' && wikiPageIdOriginal ? wikiPageIdOriginal : wikiPageIdEng;
  if (!wikiPageId) return null;

  const pageId = Number(wikiPageId);
  if (!Number.isSafeInteger(pageId) || pageId <= 0) return null;

  try {
    const url = `https://${language}.wikipedia.org/w/api.php?action=query&pageids=${pageId}&prop=extracts&exintro&explaintext&format=json&origin=*`;
    const response = await DataService.fetchJson(url, signal);
    const pages = asRecord(getValueAtPath(response, 'query', 'pages'));

    if (!pages) return null;
    const firstPageEntry = Object.entries(pages)[0];
    if (!firstPageEntry) return null;

    const [pageKey, page] = firstPageEntry;
    if (Number(pageKey) < 0) return null;

    const description = getStringAtPath(page, 'extract').trim();
    if (!description) return null;

    return {
      description,
      sourceLink: `https://${language}.wikipedia.org/wiki/?curid=${pageId}`,
    };
  } catch (error: unknown) {
    if (isAbortError(error)) throw error;
    console.warn(`Failed to fetch company info for page ${pageId}:`, error);
    return null;
  }
}
