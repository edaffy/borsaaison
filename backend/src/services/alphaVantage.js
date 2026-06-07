import { config } from '../config/index.js';

const BASE = 'https://www.alphavantage.co/query';
const cache = new Map();
const CACHE_TTL = 5 * 60 * 1000;

async function fetchAV(params) {
  const url = new URL(BASE);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  url.searchParams.set('apikey', config.alphaVantageApiKey);

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`Alpha Vantage HTTP ${res.status}`);
  const data = await res.json();

  if (data.Note || data.Information) {
    throw new Error(data.Note || data.Information);
  }
  return data;
}

function getCached(key) {
  const entry = cache.get(key);
  if (entry && Date.now() - entry.ts < CACHE_TTL) return entry.data;
  return null;
}

function setCache(key, data) {
  cache.set(key, { data, ts: Date.now() });
}

export async function getQuote(symbol, market = 'us') {
  const cacheKey = `quote:${market}:${symbol}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  try {
    if (market === 'bist') {
      const data = await fetchAV({
        function: 'GLOBAL_QUOTE',
        symbol: `${symbol}.IS`,
      });
      const q = data['Global Quote'];
      if (!q || !q['05. price']) {
        return mockQuote(symbol, market);
      }
      const result = {
        symbol,
        price: parseFloat(q['05. price']),
        change: parseFloat(q['09. change'] || 0),
        changePercent: parseFloat((q['10. change percent'] || '0').replace('%', '')),
        currency: 'TRY',
      };
      setCache(cacheKey, result);
      return result;
    }

    const data = await fetchAV({ function: 'GLOBAL_QUOTE', symbol });
    const q = data['Global Quote'];
    if (!q || !q['05. price']) {
      return mockQuote(symbol, market);
    }
    const result = {
      symbol,
      price: parseFloat(q['05. price']),
      change: parseFloat(q['09. change'] || 0),
      changePercent: parseFloat((q['10. change percent'] || '0').replace('%', '')),
      currency: 'USD',
    };
    setCache(cacheKey, result);
    return result;
  } catch {
    return mockQuote(symbol, market);
  }
}

function mockQuote(symbol, market) {
  const base = symbol.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  const price = market === 'bist' ? 50 + (base % 200) : 100 + (base % 300);
  const changePercent = ((base % 10) - 5) * 0.5;
  return {
    symbol,
    price: Math.round(price * 100) / 100,
    change: Math.round(price * changePercent / 100 * 100) / 100,
    changePercent: Math.round(changePercent * 100) / 100,
    currency: market === 'bist' ? 'TRY' : 'USD',
    mock: true,
  };
}

export async function getTimeSeries(symbol, market = 'us') {
  const cacheKey = `series:${market}:${symbol}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  try {
    const avSymbol = market === 'bist' ? `${symbol}.IS` : symbol;
    const data = await fetchAV({
      function: 'TIME_SERIES_DAILY',
      symbol: avSymbol,
      outputsize: 'compact',
    });

    const series = data['Time Series (Daily)'];
    if (!series) return generateMockSeries(symbol, market);

    const points = Object.entries(series)
      .slice(0, 30)
      .map(([date, v]) => ({
        date,
        open: parseFloat(v['1. open']),
        high: parseFloat(v['2. high']),
        low: parseFloat(v['3. low']),
        close: parseFloat(v['4. close']),
        volume: parseInt(v['5. volume'], 10),
      }))
      .reverse();

    setCache(cacheKey, points);
    return points;
  } catch {
    return generateMockSeries(symbol, market);
  }
}

function generateMockSeries(symbol, market) {
  const base = symbol.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  let price = market === 'bist' ? 50 + (base % 200) : 100 + (base % 300);
  const points = [];
  const now = new Date();

  for (let i = 29; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const change = (Math.random() - 0.48) * 3;
    price = Math.max(price * (1 + change / 100), 1);
    points.push({
      date: d.toISOString().split('T')[0],
      open: price,
      high: price * 1.02,
      low: price * 0.98,
      close: price,
      volume: Math.floor(Math.random() * 1000000),
    });
  }
  return points;
}

export async function getQuotesBatch(symbols, market) {
  const results = await Promise.all(
    symbols.map(async (symbol) => {
      const quote = await getQuote(symbol, market);
      return { symbol, ...quote };
    })
  );
  return results;
}
