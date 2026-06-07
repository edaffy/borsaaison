import { getSupabase } from '../lib/supabase.js';
import {
  weekStartStrForMarket,
  weekEndStrForMarket,
  formatWeekLabel,
} from '../lib/weekDate.js';

function weekEndFromStart(weekStart) {
  const [y, m, d] = weekStart.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + 6);
  return dt.toISOString().split('T')[0];
}
import { getSectorPools, SECTOR_KEYS } from '../data/sectorPools.js';
import { findStock } from '../data/stocks.js';
import { getQuotesBatch } from './stockPrices.js';
import { computeMarketPulse } from './pulseScore.js';
import { getClient } from './openai.js';

const FALLBACK_BIST = {
  banking: { symbol: 'GARAN', analysis: 'Net faiz marjı ve kârlılık beklentileri güçlü.' },
  energy: { symbol: 'TUPRS', analysis: 'Rafineri marjları ve ihracat talebi destekliyor.' },
  technology: { symbol: 'ASELS', analysis: 'Savunma ve teknoloji ihracatı momentumu yüksek.' },
  healthcare: { symbol: 'ECILC', analysis: 'Sağlık sektöründe istikrarlı operasyonel performans.' },
  industrials: { symbol: 'EREGL', analysis: 'Sanayi üretimi ve çelik talebi toparlanıyor.' },
};

const FALLBACK_US = {
  banking: { symbol: 'JPM', analysis: 'Güçlü bilanço ve faiz geliri beklentileri.' },
  energy: { symbol: 'XOM', analysis: 'Enerji fiyatları ve üretim hacmi destekliyor.' },
  technology: { symbol: 'NVDA', analysis: 'Yapay zeka talebi ve veri merkezi büyümesi güçlü.' },
  healthcare: { symbol: 'UNH', analysis: 'Sağlık hizmetleri talebi ve ölçek avantajı.' },
  industrials: { symbol: 'CAT', analysis: 'Altyapı yatırımları ve endüstriyel talep olumlu.' },
};

function formatPoolsForPrompt(pools) {
  return SECTOR_KEYS.map((key) => {
    const pool = pools[key];
    return `${pool.label}: ${pool.symbols.join(', ')}`;
  }).join('\n');
}

async function pickWithOpenAI(market, pools, marketPulse) {
  const openai = getClient();
  const isBist = market === 'bist';
  const poolText = formatPoolsForPrompt(pools);

  if (!openai) {
    const fallback = isBist ? FALLBACK_BIST : FALLBACK_US;
    return SECTOR_KEYS.map((key) => ({
      sector: key,
      sectorLabel: pools[key].label,
      symbol: fallback[key].symbol,
      analysis: fallback[key].analysis,
    }));
  }

  const prompt = isBist
    ? `Sen BIST sektör analistisin. Bu hafta için her sektörden TEK bir hisse seç.
Sektör havuzları:
${poolText}

Piyasa verisi: BIST 100 değişim ${marketPulse.indexChange}%, yükselen hisse oranı %${Math.round(marketPulse.breadth * 100)}.

JSON yanıt:
{
  "picks": [
    {"sector": "banking|energy|technology|healthcare|industrials", "symbol": "SEMBOL", "analysis": "1-2 cümle Türkçe"}
  ]
}
Her sektörden tam 1 hisse, havuzdaki sembollerden seç. Sadece JSON.`
    : `Sen ABD sektör analistisin. Bu hafta için her sektörden TEK bir hisse seç.
Sektör havuzları:
${poolText}

Piyasa verisi: S&P 500 değişim ${marketPulse.indexChange}%, yükselen hisse oranı %${Math.round(marketPulse.breadth * 100)}.

JSON yanıt:
{
  "picks": [
    {"sector": "banking|energy|technology|healthcare|industrials", "symbol": "SEMBOL", "analysis": "1-2 cümle Türkçe"}
  ]
}
Her sektörden tam 1 hisse, havuzdaki sembollerden seç. Sadece JSON.`;

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: 'Sektör bazlı hisse seçimi yapan analist. Sadece JSON.' },
      { role: 'user', content: prompt },
    ],
    temperature: 0.6,
    response_format: { type: 'json_object' },
  });

  const parsed = JSON.parse(completion.choices[0]?.message?.content || '{}');
  const rawPicks = parsed.picks || [];

  const validated = [];
  for (const key of SECTOR_KEYS) {
    const pool = pools[key];
    const match =
      rawPicks.find((p) => p.sector === key) ||
      rawPicks.find((p) => pool.symbols.includes(String(p.symbol).toUpperCase()));
    const symbol = match?.symbol?.toUpperCase();
    const validSymbol = pool.symbols.includes(symbol) ? symbol : pool.symbols[0];
    const info = findStock(validSymbol, market) || { name: validSymbol, sector: pool.label };
    validated.push({
      sector: key,
      sectorLabel: pool.label,
      symbol: validSymbol,
      name: info.name,
      analysis: match?.analysis || `${pool.label} sektöründe haftalık öne çıkan hisse.`,
    });
  }
  return validated;
}

function formatSectorRow(row) {
  const weekEnd = weekEndFromStart(row.week_start);
  return {
    weekStart: row.week_start,
    weekEnd,
    weekLabel: row.week_label || formatWeekLabel(row.week_start, weekEnd, row.market),
    picks: row.picks || [],
    market: row.market,
    available: (row.picks || []).length > 0,
  };
}

export async function getCurrentSectorPicks(market) {
  const weekStart = weekStartStrForMarket(market);
  const supabase = getSupabase();

  if (supabase) {
    const { data } = await supabase
      .from('sector_picks')
      .select('*')
      .eq('market', market)
      .eq('week_start', weekStart)
      .maybeSingle();

    if (data) return formatSectorRow(data);
  }

  return {
    weekStart,
    weekEnd: weekEndStrForMarket(market),
    weekLabel: formatWeekLabel(weekStart, weekEndStrForMarket(market), market),
    picks: [],
    market,
    available: false,
  };
}

export async function runWeeklySectorPicks(market, { force = false } = {}) {
  const weekStart = weekStartStrForMarket(market);
  const weekEnd = weekEndStrForMarket(market);
  const supabase = getSupabase();

  if (!force && supabase) {
    const { data } = await supabase
      .from('sector_picks')
      .select('id')
      .eq('market', market)
      .eq('week_start', weekStart)
      .maybeSingle();
    if (data) {
      const existing = await getCurrentSectorPicks(market);
      return { ...existing, available: true, skipped: true };
    }
  }

  const pools = getSectorPools(market);
  const marketPulse = await computeMarketPulse(market).catch(() => ({
    indexChange: 0,
    breadth: 0.5,
  }));

  const picks = await pickWithOpenAI(market, pools, marketPulse);
  const symbols = picks.map((p) => p.symbol);
  const quotes = await getQuotesBatch(symbols, market);
  const quoteMap = Object.fromEntries(quotes.map((q) => [q.symbol, q]));

  const enriched = picks.map((pick) => ({
    ...pick,
    price: quoteMap[pick.symbol]?.price ?? null,
    changePercent: quoteMap[pick.symbol]?.changePercent ?? 0,
    currency: quoteMap[pick.symbol]?.currency ?? (market === 'bist' ? 'TRY' : 'USD'),
    sentiment: 'positive',
  }));

  const weekLabel = formatWeekLabel(weekStart, weekEnd, market);
  const payload = {
    market,
    week_start: weekStart,
    week_label: weekLabel,
    picks: enriched,
  };

  if (supabase) {
    const { error } = await supabase.from('sector_picks').upsert(payload, {
      onConflict: 'market,week_start',
    });
    if (error) {
      console.error('[sector] DB kayıt hatası:', error.message);
    } else {
      console.log(`[sector] ${market} haftalık öneriler kaydedildi (${weekStart})`);
    }
  }

  return { ...formatSectorRow(payload), available: true };
}

export async function seedMissingSectorPicks() {
  for (const market of ['bist', 'us']) {
    try {
      const current = await getCurrentSectorPicks(market);
      if (current.picks?.length) continue;
      console.log(`[seed] ${market.toUpperCase()} sektör önerileri eksik, oluşturuluyor...`);
      await runWeeklySectorPicks(market);
    } catch (err) {
      console.error(`[seed] ${market} sektör hatası:`, err.message);
    }
  }
}
