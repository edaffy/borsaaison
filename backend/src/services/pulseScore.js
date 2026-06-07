import YahooFinance from 'yahoo-finance2';
import { getQuotesBatch } from './stockPrices.js';

const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

const INDEX_SYMBOL = {
  bist: 'XU100.IS',
  us: '^GSPC',
};

const BIST_BENCHMARK = [
  'THYAO', 'GARAN', 'AKBNK', 'ASELS', 'EREGL', 'BIMAS', 'TUPRS', 'KCHOL', 'SISE', 'SAHOL',
];

const US_BENCHMARK = [
  'AAPL', 'MSFT', 'GOOGL', 'AMZN', 'NVDA', 'META', 'TSLA', 'JPM', 'V', 'UNH',
];

const PULSE_CACHE_TTL = 3 * 60 * 1000;
const pulseCache = new Map();

export function scoreToLabel(score, market = 'bist') {
  if (score >= 65) return 'Boğa';
  if (score <= 40) return 'Ayı';
  return 'Nötr';
}

function clampScore(value) {
  return Math.round(Math.min(100, Math.max(0, value)));
}

function changeToScore(changePercent, multiplier = 8) {
  return clampScore(50 + changePercent * multiplier);
}

function breadthToScore(breadth) {
  return clampScore(50 + (breadth - 0.5) * 80);
}

function volumeRatioToScore(ratio) {
  if (!ratio || Number.isNaN(ratio) || ratio <= 0) return 50;
  return clampScore(50 + (ratio - 1) * 40);
}

async function fetchIndexVolumeRatio(symbol) {
  const period1 = new Date(Date.now() - 12 * 24 * 60 * 60 * 1000);
  const chart = await yahooFinance.chart(symbol, { period1, interval: '1d' });
  const quotes = (chart.quotes || []).filter((q) => q.volume > 0);
  if (quotes.length < 2) return 1;

  const todayVol = quotes[quotes.length - 1].volume;
  const prev = quotes.slice(0, -1).map((q) => q.volume);
  const avg = prev.reduce((sum, vol) => sum + vol, 0) / prev.length;
  return avg > 0 ? todayVol / avg : 1;
}

async function fetchIndexMetrics(market) {
  const symbol = INDEX_SYMBOL[market];
  const quote = await yahooFinance.quote(symbol);

  const indexChange = quote.regularMarketChangePercent ?? 0;
  let volumeRatio = 1;

  if (quote.regularMarketVolume && quote.averageDailyVolume3Month) {
    volumeRatio = quote.regularMarketVolume / quote.averageDailyVolume3Month;
  } else {
    volumeRatio = await fetchIndexVolumeRatio(symbol);
  }

  return {
    indexChange,
    volumeRatio,
    indexName: market === 'bist' ? 'BIST 100' : 'S&P 500',
    indexSymbol: symbol,
  };
}

async function fetchBenchmarkVolumeRatio(symbols, market) {
  const quotes = await getQuotesBatch(symbols.slice(0, 5), market);
  const valid = quotes.filter((q) => q.volume > 0 && !q.error);
  if (!valid.length) return 1;

  const total = valid.reduce((sum, q) => sum + q.volume, 0);
  const avg = total / valid.length;
  const baseline = market === 'bist' ? 8_000_000 : 15_000_000;
  return avg / baseline;
}

export async function computeMarketPulse(market) {
  const cacheKey = `pulse:${market}`;
  const cached = pulseCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < PULSE_CACHE_TTL) {
    return cached.data;
  }

  const symbols = market === 'bist' ? BIST_BENCHMARK : US_BENCHMARK;

  let indexMetrics = {
    indexChange: 0,
    volumeRatio: 1,
    indexName: market === 'bist' ? 'BIST 100' : 'S&P 500',
    indexSymbol: INDEX_SYMBOL[market],
  };

  try {
    indexMetrics = await fetchIndexMetrics(market);
  } catch (err) {
    console.warn(`[pulse] ${market} endeks verisi alınamadı:`, err.message);
  }

  const stockQuotes = await getQuotesBatch(symbols, market);
  const valid = stockQuotes.filter((q) => q.changePercent != null && !q.error);

  const avgChange = valid.length
    ? valid.reduce((sum, q) => sum + q.changePercent, 0) / valid.length
    : 0;
  const bullishCount = valid.filter((q) => q.changePercent > 0).length;
  const bearishCount = valid.filter((q) => q.changePercent < 0).length;
  const flatCount = valid.length - bullishCount - bearishCount;
  const breadth = valid.length ? bullishCount / valid.length : 0.5;

  let volumeRatio = indexMetrics.volumeRatio;
  if (!volumeRatio || volumeRatio <= 0 || volumeRatio === 1) {
    try {
      volumeRatio = await fetchBenchmarkVolumeRatio(symbols, market);
    } catch {
      volumeRatio = 1;
    }
  }

  const indexScore = changeToScore(indexMetrics.indexChange);
  const breadthScore = breadthToScore(breadth);
  const volumeScore = volumeRatioToScore(volumeRatio);

  const technicalScore = clampScore(
    indexScore * 0.4 + breadthScore * 0.35 + volumeScore * 0.25
  );

  const result = {
    technicalScore,
    newsWeight: 0.4,
    technicalWeight: 0.6,
    indexScore,
    breadthScore,
    volumeScore,
    indexChange: Math.round(indexMetrics.indexChange * 100) / 100,
    indexName: indexMetrics.indexName,
    avgChange: Math.round(avgChange * 100) / 100,
    breadth: Math.round(breadth * 100) / 100,
    bullishCount,
    bearishCount,
    flatCount,
    total: valid.length,
    volumeRatio: Math.round(volumeRatio * 100) / 100,
    dataScore: technicalScore,
  };

  pulseCache.set(cacheKey, { data: result, ts: Date.now() });
  return result;
}

export function blendPulseScores(newsScore, technicalScore) {
  const news = Math.min(100, Math.max(0, newsScore ?? 50));
  const technical = Math.min(100, Math.max(0, technicalScore ?? 50));

  const blended = 0.4 * news + 0.6 * technical;
  return clampScore(blended);
}
