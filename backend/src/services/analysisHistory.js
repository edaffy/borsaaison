import { getSupabase } from '../lib/supabase.js';
import { getQuotesBatch } from './stockPrices.js';
import { findStock } from '../data/stocks.js';

export const HISTORY_DAYS = 30;

function round2(n) {
  return Math.round(n * 100) / 100;
}

export function historyCutoffDate() {
  const cutoff = new Date();
  cutoff.setUTCDate(cutoff.getUTCDate() - HISTORY_DAYS);
  return cutoff.toISOString().split('T')[0];
}

export async function purgeOldAnalysisRecords() {
  const supabase = getSupabase();
  if (!supabase) return { deleted: 0 };

  const cutoff = historyCutoffDate();
  const { data, error } = await supabase
    .from('daily_analysis')
    .delete()
    .lt('analysis_date', cutoff)
    .select('id');

  if (error) {
    console.warn('[history] Eski kayıt silme hatası:', error.message);
    return { deleted: 0 };
  }

  const deleted = data?.length ?? 0;
  if (deleted > 0) {
    console.log(`[history] ${deleted} adet 30 günden eski analiz silindi (cutoff: ${cutoff})`);
  }
  return { deleted };
}

export async function getAnalysisHistory(market) {
  const supabase = getSupabase();
  if (!supabase) return { items: [], days: HISTORY_DAYS };

  const cutoff = historyCutoffDate();
  const { data, error } = await supabase
    .from('daily_analysis')
    .select('analysis_date, top_stocks')
    .eq('market', market)
    .gte('analysis_date', cutoff)
    .order('analysis_date', { ascending: false });

  if (error || !data?.length) return { items: [], days: HISTORY_DAYS };

  const entries = [];
  const symbolsNeeded = new Set();

  for (const row of data) {
    const stocks = (row.top_stocks || []).filter((s) => s.sentiment === 'positive' || !s.sentiment);
    for (const stock of stocks.slice(0, 3)) {
      if (!stock.symbol || stock.price == null) continue;
      symbolsNeeded.add(stock.symbol.toUpperCase());
      entries.push({
        symbol: stock.symbol.toUpperCase(),
        name: stock.name || findStock(stock.symbol, market)?.name || stock.symbol,
        analysisDate: row.analysis_date,
        priceAtPick: Number(stock.price),
        currency: stock.currency || (market === 'bist' ? 'TRY' : 'USD'),
        rank: stock.rank,
        analysis: stock.analysis || '',
      });
    }
  }

  const quotes = await getQuotesBatch([...symbolsNeeded], market);
  const quoteMap = Object.fromEntries(quotes.map((q) => [q.symbol, q]));

  const items = entries.map((entry) => {
    const current = quoteMap[entry.symbol];
    const currentPrice = current?.price ?? null;
    let changeAmount = null;
    let changePercent = null;
    let isGain = null;

    if (currentPrice != null && entry.priceAtPick > 0) {
      changeAmount = round2(currentPrice - entry.priceAtPick);
      changePercent = round2(((currentPrice - entry.priceAtPick) / entry.priceAtPick) * 100);
      isGain = changeAmount >= 0;
    }

    return {
      ...entry,
      currentPrice,
      changeAmount,
      changePercent,
      isGain,
    };
  });

  return { items, days: HISTORY_DAYS };
}
