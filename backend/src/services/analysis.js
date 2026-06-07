import { getSupabase } from '../lib/supabase.js';
import { todayStrForMarket } from '../lib/marketDate.js';
import { analyzeMarket } from './openai.js';
import { getQuotesBatch } from './stockPrices.js';
import { getCachedMarketNews } from './marketNews.js';
import { getCachedStockNews, prefetchTopStockNews } from './stockNews.js';
import { purgeOldAnalysisRecords } from './analysisHistory.js';

export async function getTodayAnalysis(market) {
  const supabase = getSupabase();
  if (!supabase) return null;

  const date = todayStrForMarket(market);
  const { data, error } = await supabase
    .from('daily_analysis')
    .select('*')
    .eq('market', market)
    .eq('analysis_date', date)
    .maybeSingle();

  if (error) {
    console.warn(`[analysis] ${market} bugün sorgu hatası:`, error.message);
    return null;
  }
  return data ? formatAnalysis(data, market) : null;
}

export async function getDailyAnalysis(market) {
  const today = await getTodayAnalysis(market);
  if (today) return today;

  const supabase = getSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('daily_analysis')
    .select('*')
    .eq('market', market)
    .order('analysis_date', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) return null;

  const expectedDate = todayStrForMarket(market);
  return {
    ...formatAnalysis(data, market),
    isStale: data.analysis_date !== expectedDate,
    staleDate: data.analysis_date,
  };
}

function attachQuotes(stocks, quoteMap) {
  return stocks.map((stock) => ({
    ...stock,
    price: quoteMap[stock.symbol]?.price,
    changePercent: quoteMap[stock.symbol]?.changePercent,
    volume: quoteMap[stock.symbol]?.volume,
    currency: quoteMap[stock.symbol]?.currency,
  }));
}

export async function runDailyAnalysis(market) {
  const result = await analyzeMarket(market);
  const cautionStocks = result.cautionStocks || [];
  const allSymbols = [
    ...new Set([
      ...result.topStocks.map((s) => s.symbol),
      ...cautionStocks.map((s) => s.symbol),
    ]),
  ];

  const [quotes, marketNews] = await Promise.all([
    getQuotesBatch(allSymbols, market),
    getCachedMarketNews(market, { forceRefresh: true }).catch(() => []),
  ]);
  const quoteMap = Object.fromEntries(quotes.map((q) => [q.symbol, q]));

  let enrichedStocks = attachQuotes(result.topStocks, quoteMap);
  let enrichedCaution = attachQuotes(cautionStocks, quoteMap);

  enrichedStocks = await prefetchTopStockNews(enrichedStocks, market);

  const payload = {
    market,
    analysis_date: todayStrForMarket(market),
    pulse_score: result.pulseScore,
    pulse_label: result.pulseLabel,
    summary: result.summary,
    top_stocks: enrichedStocks,
    caution_stocks: enrichedCaution,
    pulse_meta: result.pulseMeta || null,
    market_news: marketNews,
  };

  const supabase = getSupabase();
  if (supabase) {
    let { error } = await supabase.from('daily_analysis').upsert(payload, {
      onConflict: 'market,analysis_date',
    });
    if (
      error?.message?.includes('pulse_meta') ||
      error?.message?.includes('market_news') ||
      error?.message?.includes('caution_stocks')
    ) {
      const { pulse_meta, market_news, caution_stocks, ...legacy } = payload;
      ({ error } = await supabase.from('daily_analysis').upsert(legacy, {
        onConflict: 'market,analysis_date',
      }));
    }
    if (error) {
      console.error('[analysis] DB kayıt hatası:', error.message);
    } else {
      console.log(`[analysis] ${market} kaydedildi (${payload.analysis_date}), ${enrichedStocks.length} hisse`);
      await purgeOldAnalysisRecords();
    }
  } else {
    console.warn('[analysis] Supabase bağlantısı yok, analiz sadece bellekte');
  }

  return formatAnalysis(payload, market);
}

function formatAnalysis(row, market = row.market) {
  const topStocks = row.top_stocks || [];
  const cautionStocks = row.caution_stocks || [];

  return {
    date: row.analysis_date,
    pulseScore: row.pulse_score,
    pulseLabel: row.pulse_label,
    summary: row.summary,
    topStocks:
      market === 'bist'
        ? topStocks.filter((s) => s.sentiment === 'positive')
        : topStocks,
    cautionStocks:
      market === 'bist'
        ? cautionStocks.filter((s) => s.sentiment === 'negative')
        : cautionStocks,
    pulseMeta: row.pulse_meta || null,
    marketNews: row.market_news || [],
    available: true,
  };
}

export function emptyAnalysisResponse(market) {
  return {
    available: false,
    date: todayStrForMarket(market),
    pulseScore: null,
    pulseLabel: null,
    summary: null,
    topStocks: [],
    cautionStocks: [],
    pulseMeta: null,
    marketNews: [],
    message: 'Bugünkü analiz henüz hazır değil. Hafta içi sabah 09:00\'da otomatik yayınlanır.',
  };
}

export async function getStockDetail(symbol, market) {
  const { getQuote, getTimeSeries } = await import('./stockPrices.js');
  const { getCompanyProfile } = await import('./companyProfile.js');
  const { findStock } = await import('../data/stocks.js');

  const sym = symbol.toUpperCase().replace(/\.IS$/i, '');
  const info = findStock(sym, market);

  const dailyAnalysis = await getDailyAnalysis(market);
  const todayPick = dailyAnalysis?.topStocks?.find(
    (s) => s.symbol?.toUpperCase() === sym
  );

  const [quote, seriesResult, profile, news] = await Promise.all([
    getQuote(sym, market),
    getTimeSeries(sym, market).catch(() => []),
    getCompanyProfile(sym, market),
    getCachedStockNews(sym, market),
  ]);

  const displayName = profile?.nameTr || info?.name || sym;
  const displaySector = profile?.sectorTr || info?.sector || '-';
  const description =
    profile?.descriptionTr ||
    profile?.description ||
    `${displayName} (${sym}), ${market === 'bist' ? "Borsa İstanbul'da" : 'ABD borsalarında'} işlem gören bir şirkettir.`;

  return {
    symbol: sym,
    name: displayName,
    sector: displaySector,
    market,
    quote,
    chart: seriesResult,
    recommendation: todayPick
      ? {
          rank: todayPick.rank,
          sentiment: todayPick.sentiment,
          analysis: todayPick.analysis,
          date: dailyAnalysis.date,
        }
      : null,
    fundamentals: {
      sector: displaySector,
      industry: profile?.industryTr || null,
      market: market === 'bist' ? 'BIST' : (profile?.exchange || 'NYSE/NASDAQ'),
      currency: quote?.currency,
      country: profile?.country || (market === 'bist' ? 'Türkiye' : 'ABD'),
      employees: profile?.employees || null,
      marketCap: profile?.marketCap || null,
      peRatio: profile?.peRatio || null,
      dividendYield: profile?.dividendYield || null,
      eps: profile?.eps || null,
      beta: profile?.beta || null,
      fiftyTwoWeekHigh: profile?.fiftyTwoWeekHigh || null,
      fiftyTwoWeekLow: profile?.fiftyTwoWeekLow || null,
      foundedYear: profile?.foundedYear || null,
    },
    profile: {
      description,
      name: displayName,
    },
    news,
  };
}
