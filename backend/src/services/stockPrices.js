import YahooFinance from 'yahoo-finance2';
import { config } from '../config/index.js';

const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

const YAHOO_SEARCH = 'https://query2.finance.yahoo.com/v1/finance/search';
const AV_BASE = 'https://www.alphavantage.co/query';
const UA = 'Mozilla/5.0 (compatible; BorsaAI/1.0)';

const cache = new Map();
const BIST_CACHE_TTL = 3 * 60 * 1000;
const US_CACHE_TTL = 10 * 60 * 1000;
const SERIES_CACHE_TTL = 15 * 60 * 1000;

let lastAvRequest = 0;
const AV_MIN_INTERVAL = 13000;

function getCached(key) {
  const entry = cache.get(key);
  if (entry && Date.now() - entry.ts < entry.ttl) return entry.data;
  return null;
}

function setCache(key, data, ttl) {
  cache.set(key, { data, ts: Date.now(), ttl });
}

function yahooSymbol(symbol, market) {
  const s = symbol.toUpperCase().replace(/\.IS$/i, '');
  return market === 'bist' ? `${s}.IS` : s;
}

function normalizeQuote(symbol, market, q) {
  const price = q.regularMarketPrice ?? q.postMarketPrice ?? q.preMarketPrice;
  const change = q.regularMarketChange ?? 0;
  const changePercent = q.regularMarketChangePercent ?? 0;
  const volume = q.regularMarketVolume ?? q.averageDailyVolume3Month ?? 0;

  return {
    symbol: symbol.toUpperCase().replace(/\.IS$/i, ''),
    price: Math.round(price * 100) / 100,
    change: Math.round(change * 100) / 100,
    changePercent: Math.round(changePercent * 100) / 100,
    volume: Number(volume) || 0,
    currency: market === 'bist' ? 'TRY' : q.currency || 'USD',
    source: 'yahoo-finance2',
  };
}

function chartQuotesToSeries(quotes) {
  return (quotes || [])
    .filter((q) => q.close != null)
    .map((q) => {
      const dt = q.date instanceof Date ? q.date : new Date(q.date);
      return {
        date: dt.toISOString().split('T')[0],
        datetime: dt.toISOString(),
        timestamp: dt.getTime(),
        open: q.open ?? q.close,
        high: q.high ?? q.close,
        low: q.low ?? q.close,
        close: q.close,
        volume: q.volume ?? 0,
      };
    })
    .slice(-30);
}

async function fetchBistQuote(sym) {
  const ySym = yahooSymbol(sym, 'bist');
  const quote = await yahooFinance.quote(ySym);
  if (!quote?.regularMarketPrice) throw new Error('Yahoo quote boş');
  return normalizeQuote(sym, 'bist', quote);
}

async function fetchBistSeries(sym) {
  const ySym = yahooSymbol(sym, 'bist');
  const period1 = new Date(Date.now() - 35 * 24 * 60 * 60 * 1000);
  const result = await yahooFinance.chart(ySym, { period1, interval: '1d' });
  const points = chartQuotesToSeries(result.quotes);
  if (!points.length) throw new Error('Yahoo chart boş');
  return points;
}

async function waitForAvSlot() {
  const elapsed = Date.now() - lastAvRequest;
  if (elapsed < AV_MIN_INTERVAL) {
    await new Promise((r) => setTimeout(r, AV_MIN_INTERVAL - elapsed));
  }
  lastAvRequest = Date.now();
}

async function fetchAlphaQuote(symbol) {
  if (!config.alphaVantageApiKey) throw new Error('AV key yok');
  await waitForAvSlot();

  const url = new URL(AV_BASE);
  url.searchParams.set('function', 'GLOBAL_QUOTE');
  url.searchParams.set('symbol', symbol);
  url.searchParams.set('apikey', config.alphaVantageApiKey);

  const res = await fetch(url.toString(), { signal: AbortSignal.timeout(15000) });
  const data = await res.json();
  if (data.Note || data.Information) throw new Error(data.Note || data.Information);

  const q = data['Global Quote'];
  if (!q?.['05. price']) throw new Error('AV quote boş');

  return {
    symbol: symbol.toUpperCase(),
    price: parseFloat(q['05. price']),
    change: parseFloat(q['09. change'] || 0),
    changePercent: parseFloat((q['10. change percent'] || '0').replace('%', '')),
    volume: parseInt(q['06. volume'] || '0', 10) || 0,
    currency: 'USD',
    source: 'alphavantage',
  };
}

async function fetchUsQuote(sym) {
  try {
    const ySym = yahooSymbol(sym, 'us');
    const quote = await yahooFinance.quote(ySym);
    if (quote?.regularMarketPrice) return normalizeQuote(sym, 'us', quote);
  } catch (err) {
    console.warn('[prices] US Yahoo:', sym, err.message);
  }
  return fetchAlphaQuote(sym);
}

async function fetchUsSeries(sym) {
  try {
    const ySym = yahooSymbol(sym, 'us');
    const period1 = new Date(Date.now() - 35 * 24 * 60 * 60 * 1000);
    const result = await yahooFinance.chart(ySym, { period1, interval: '1d' });
    const points = chartQuotesToSeries(result.quotes);
    if (points.length) return points;
  } catch (err) {
    console.warn('[prices] US chart:', sym, err.message);
  }
  throw new Error(`Grafik verisi alınamadı: ${sym}`);
}

export async function getQuote(symbol, market = 'us') {
  const sym = symbol.toUpperCase().replace(/\.IS$/i, '');
  const cacheKey = `quote:${market}:${sym}`;
  const ttl = market === 'bist' ? BIST_CACHE_TTL : US_CACHE_TTL;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const quote = market === 'bist' ? await fetchBistQuote(sym) : await fetchUsQuote(sym);
  setCache(cacheKey, quote, ttl);
  return quote;
}

export async function getTimeSeries(symbol, market = 'us') {
  const sym = symbol.toUpperCase().replace(/\.IS$/i, '');
  const cacheKey = `series:${market}:${sym}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const points = market === 'bist' ? await fetchBistSeries(sym) : await fetchUsSeries(sym);
  setCache(cacheKey, points, SERIES_CACHE_TTL);
  return points;
}

export async function getQuotesBatch(symbols, market) {
  const results = [];
  for (const symbol of symbols) {
    try {
      const quote = await getQuote(symbol, market);
      results.push({ symbol: symbol.toUpperCase(), ...quote });
    } catch {
      results.push({
        symbol: symbol.toUpperCase(),
        price: null,
        changePercent: 0,
        volume: 0,
        currency: market === 'bist' ? 'TRY' : 'USD',
        error: true,
      });
    }
    if (market === 'us') await new Promise((r) => setTimeout(r, 150));
  }
  return results;
}

export async function searchYahoo(query, market) {
  const q = query.trim();
  if (!q) return [];

  const url = `${YAHOO_SEARCH}?q=${encodeURIComponent(q)}&quotesCount=15&newsCount=0`;
  const res = await fetch(url, {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) return [];
  const json = await res.json();
  const quotes = json?.quotes || [];

  return quotes
    .filter((item) => {
      if (item.quoteType !== 'EQUITY') return false;
      if (market === 'bist') return item.symbol?.endsWith('.IS');
      const usExchanges = ['NMS', 'NYQ', 'NGM', 'NCM', 'ASE', 'PCX', 'BTS'];
      return usExchanges.includes(item.exchange) && !item.symbol?.endsWith('.IS');
    })
    .map((item) => ({
      symbol: market === 'bist' ? item.symbol.replace('.IS', '') : item.symbol,
      name: item.longname || item.shortname || item.symbol,
      sector: item.sectorDisp || item.sector || '-',
    }))
    .slice(0, 15);
}
