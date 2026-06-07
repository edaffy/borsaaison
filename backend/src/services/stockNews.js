import { config } from '../config/index.js';
import { getSupabase } from '../lib/supabase.js';
import { filterBistNews, filterUsNews } from './newsFilters.js';
import { getCachedMarketNews } from './marketNews.js';
import { fetchBistStockNews } from './turkishNews.js';
import { getYahooNews } from './yahooNews.js';

const AV_BASE = 'https://www.alphavantage.co/query';
const MEMORY_TTL = 24 * 60 * 60 * 1000;
const memoryCache = new Map();

let lastAvRequest = 0;
const AV_MIN_INTERVAL = 13000;

async function waitForAvSlot() {
  const elapsed = Date.now() - lastAvRequest;
  if (elapsed < AV_MIN_INTERVAL) {
    await new Promise((r) => setTimeout(r, AV_MIN_INTERVAL - elapsed));
  }
  lastAvRequest = Date.now();
}

function memKey(symbol, market) {
  return `news:${market}:${symbol.toUpperCase()}`;
}

function getMemory(symbol, market) {
  const entry = memoryCache.get(memKey(symbol, market));
  if (entry && Date.now() - entry.ts < MEMORY_TTL) return entry.data;
  return null;
}

function setMemory(symbol, market, data) {
  memoryCache.set(memKey(symbol, market), { data, ts: Date.now() });
}

function normalizeNewsItem(n) {
  return {
    title: n.title || 'Haber',
    source: n.source || 'Finans',
    url: n.url || '#',
    publishedAt: n.publishedAt || n.published_at || new Date().toISOString(),
  };
}

async function readDbCache(symbol, market) {
  const supabase = getSupabase();
  if (!supabase) return null;

  const cutoff = new Date(Date.now() - MEMORY_TTL).toISOString();
  const { data } = await supabase
    .from('stock_news')
    .select('title, source, url, published_at, created_at')
    .eq('symbol', symbol.toUpperCase())
    .eq('market', market)
    .gte('created_at', cutoff)
    .order('published_at', { ascending: false })
    .limit(8);

  if (!data?.length) return null;
  return data.map((row) =>
    normalizeNewsItem({
      title: row.title,
      source: row.source,
      url: row.url,
      publishedAt: row.published_at,
    })
  );
}

async function writeDbCache(symbol, market, items) {
  const supabase = getSupabase();
  if (!supabase || !items.length) return;

  const sym = symbol.toUpperCase();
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

async function fetchAvNewsSentiment(symbol) {
  if (!config.alphaVantageApiKey) return [];

  const avKey = `av:${symbol}`;
  const avEntry = memoryCache.get(avKey);
  if (avEntry && Date.now() - avEntry.ts < MEMORY_TTL) return avEntry.data;

  await waitForAvSlot();
  const url = new URL(AV_BASE);
  url.searchParams.set('function', 'NEWS_SENTIMENT');
  url.searchParams.set('tickers', symbol.toUpperCase());
  url.searchParams.set('limit', '12');
  url.searchParams.set('apikey', config.alphaVantageApiKey);

  const res = await fetch(url.toString(), { signal: AbortSignal.timeout(20000) });
  const data = await res.json();

  if (data.Note || data.Information) {
    console.warn('[news] AV rate limit:', data.Note || data.Information);
    return [];
  }

  const feed = data?.feed || [];
  const items = feed.map((item) => ({
    title: item.title,
    source: item.source || 'Alpha Vantage',
    url: item.url || '#',
    publishedAt: item.time_published
      ? `${item.time_published.slice(0, 4)}-${item.time_published.slice(4, 6)}-${item.time_published.slice(6, 8)}T${item.time_published.slice(9, 11)}:${item.time_published.slice(11, 13)}:00Z`
      : new Date().toISOString(),
  }));

  const filtered = filterUsNews(items, symbol);
  if (filtered.length) {
    memoryCache.set(avKey, { data: filtered, ts: Date.now() });
  }
  return filtered;
}

async function getAnalysisStockNews(symbol, market) {
  const { getDailyAnalysis } = await import('./analysis.js');
  const analysis = await getDailyAnalysis(market);
  const pick = analysis?.topStocks?.find(
    (s) => s.symbol?.toUpperCase() === symbol.toUpperCase()
  );
  if (!pick?.news?.length) return null;

  const normalized = pick.news.map(normalizeNewsItem);
  return market === 'bist'
    ? filterBistNews(normalized)
    : filterUsNews(normalized, symbol);
}

async function fetchFreshBistNews(symbol) {
  const analysisNews = await getAnalysisStockNews(symbol, 'bist');
  if (analysisNews?.length) return analysisNews;

  const googleTr = await fetchBistStockNews(symbol);
  if (googleTr.length) return googleTr;

  const yahoo = await getYahooNews(symbol, 'bist');
  const filtered = filterBistNews(yahoo);
  if (filtered.length) return filtered;

  const general = await getCachedMarketNews('bist');
  return general.slice(0, 6);
}

async function fetchFreshUsNews(symbol) {
  const analysisNews = await getAnalysisStockNews(symbol, 'us');
  if (analysisNews?.length) return analysisNews;

  const avNews = await fetchAvNewsSentiment(symbol);
  if (avNews.length) return avNews;

  const yahoo = await getYahooNews(symbol, 'us');
  return filterUsNews(yahoo, symbol);
}

async function fetchFreshNews(symbol, market) {
  return market === 'bist'
    ? fetchFreshBistNews(symbol)
    : fetchFreshUsNews(symbol);
}

export async function getCachedStockNews(symbol, market, { forceRefresh = false } = {}) {
  const sym = symbol.toUpperCase().replace(/\.IS$/i, '');

  if (!forceRefresh) {
    const mem = getMemory(sym, market);
    if (mem?.length) return mem;

    const db = await readDbCache(sym, market);
    if (db?.length) {
      const filtered =
        market === 'bist' ? filterBistNews(db) : filterUsNews(db, sym);
      if (filtered.length) {
        setMemory(sym, market, filtered);
        return filtered;
      }
    }
  }

  const fresh = await fetchFreshNews(sym, market);
  const normalized = fresh.map(normalizeNewsItem).slice(0, 8);

  if (normalized.length) {
    setMemory(sym, market, normalized);
    await writeDbCache(sym, market, normalized);
  }

  return normalized;
}

export async function prefetchTopStockNews(stocks, market) {
  return Promise.all(
    stocks.map(async (stock) => {
      const news = await fetchFreshNews(stock.symbol, market)
        .then((items) => items.map(normalizeNewsItem).slice(0, 8))
        .catch(() => []);
      if (news.length) {
        setMemory(stock.symbol, market, news);
        await writeDbCache(stock.symbol, market, news);
      }
      return { ...stock, news };
    })
  );
}
