import { getSupabase } from '../lib/supabase.js';
import { filterBistMarketNews, filterUsMarketNews } from './newsFilters.js';
import { fetchBistMarketNews } from './turkishNews.js';
import { getYahooNews } from './yahooNews.js';

const UA = 'Mozilla/5.0 (compatible; BorsaAI/1.0)';
const YAHOO_SEARCH = 'https://query2.finance.yahoo.com/v1/finance/search';
const MEMORY_TTL = 24 * 60 * 60 * 1000;
const memoryCache = new Map();

const MARKET_QUERIES = {
  bist: ['BIST 100 Türkiye borsa', 'Borsa İstanbul piyasa', 'BIST hisse haberleri'],
  us: ['S&P 500 US stock market', 'Wall Street stocks', 'NASDAQ market news'],
};

function marketCacheKey(market) {
  return `_MARKET_${market}`;
}

function getMemory(market) {
  const entry = memoryCache.get(market);
  if (entry && Date.now() - entry.ts < MEMORY_TTL) return entry.data;
  return null;
}

function setMemory(market, data) {
  memoryCache.set(market, { data, ts: Date.now() });
}

async function readDbCache(market) {
  const supabase = getSupabase();
  if (!supabase) return null;

  const cutoff = new Date(Date.now() - MEMORY_TTL).toISOString();
  const { data } = await supabase
    .from('stock_news')
    .select('title, source, url, published_at, created_at')
    .eq('symbol', marketCacheKey(market))
    .eq('market', market)
    .gte('created_at', cutoff)
    .order('published_at', { ascending: false })
    .limit(8);

  if (!data?.length) return null;
  return data.map((row) => ({
    title: row.title,
    source: row.source,
    url: row.url,
    publishedAt: row.published_at,
  }));
}

async function writeDbCache(market, items) {
  const supabase = getSupabase();
  if (!supabase || !items.length) return;

  const sym = marketCacheKey(market);
  await supabase.from('stock_news').delete().eq('symbol', sym).eq('market', market);

  const rows = items.map((n) => ({
    symbol: sym,
    market,
    title: n.title,
    source: n.source,
    url: n.url,
    published_at: n.publishedAt,
  }));

  await supabase.from('stock_news').insert(rows);
}

async function fetchYahooMarketNews(market) {
  const queries = MARKET_QUERIES[market] || MARKET_QUERIES.us;
  const seen = new Set();
  const combined = [];

  for (const query of queries) {
    try {
      const url = `${YAHOO_SEARCH}?q=${encodeURIComponent(query)}&quotesCount=1&newsCount=8`;
      const res = await fetch(url, {
        headers: { 'User-Agent': UA },
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) continue;
      const json = await res.json();
      for (const n of json?.news || []) {
        const item = {
          title: n.title,
          source: n.publisher || 'Yahoo Finance',
          url: n.link || '#',
          publishedAt: n.providerPublishTime
            ? new Date(n.providerPublishTime * 1000).toISOString()
            : new Date().toISOString(),
        };
        const key = item.title?.toLowerCase();
        if (!key || seen.has(key)) continue;
        seen.add(key);
        combined.push(item);
      }
    } catch {
      continue;
    }
  }

  if (market === 'bist') {
    const googleTr = await fetchBistMarketNews();
    if (googleTr.length) return googleTr;
    return filterBistMarketNews(combined);
  }

  if (!combined.length) {
    const fallback = await getYahooNews('SPY', market);
    combined.push(...fallback);
  }

  return filterUsMarketNews(combined);
}

export async function getMarketNews(market) {
  return fetchYahooMarketNews(market);
}

export async function getCachedMarketNews(market, { forceRefresh = false } = {}) {
  if (!forceRefresh) {
    const mem = getMemory(market);
    if (mem?.length) return mem;

    const db = await readDbCache(market);
    if (db?.length) {
      setMemory(market, db);
      return db;
    }
  }

  const fresh = await fetchYahooMarketNews(market);
  if (fresh.length) {
    setMemory(market, fresh);
    await writeDbCache(market, fresh);
  }
  return fresh;
}
