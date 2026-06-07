import { config } from '../config/index.js';
import { getSupabase } from '../lib/supabase.js';
import { findStock } from '../data/stocks.js';
import { getClient } from './openai.js';

const AV_BASE = 'https://www.alphavantage.co/query';
const YAHOO_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const cache = new Map();
const CACHE_TTL = 7 * 24 * 60 * 60 * 1000;

let lastAvRequest = 0;
const AV_MIN_INTERVAL = 13000;

async function waitForAvSlot() {
  const elapsed = Date.now() - lastAvRequest;
  if (elapsed < AV_MIN_INTERVAL) {
    await new Promise((r) => setTimeout(r, AV_MIN_INTERVAL - elapsed));
  }
  lastAvRequest = Date.now();
}

function getCached(key) {
  const entry = cache.get(key);
  if (entry && Date.now() - entry.ts < CACHE_TTL) return entry.data;
  return null;
}

function setCache(key, data) {
  cache.set(key, { data, ts: Date.now() });
}

const SECTOR_TR = {
  Technology: 'Teknoloji',
  'Financial Services': 'Finans',
  Finance: 'Finans',
  Healthcare: 'Sağlık',
  'Consumer Cyclical': 'Döngüsel Tüketim',
  'Consumer Defensive': 'Savunmacı Tüketim',
  Consumer: 'Tüketim',
  Industrials: 'Sanayi',
  Energy: 'Enerji',
  Utilities: 'Kamu Hizmetleri',
  'Communication Services': 'İletişim Hizmetleri',
  'Real Estate': 'Gayrimenkul',
  'Basic Materials': 'Temel Malzemeler',
  Automotive: 'Otomotiv',
  Retail: 'Perakende',
  Media: 'Medya',
};

function formatMarketCap(val) {
  const n = parseFloat(val);
  if (!n || Number.isNaN(n)) return null;
  if (n >= 1e12) return `$${(n / 1e12).toFixed(2)}T`;
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  return `$${n.toFixed(0)}`;
}

function extractFoundedYear(data) {
  const desc = data.Description || data.description || '';
  const match = desc.match(/(?:founded|incorporated|established|kuruldu|kuruluş)(?:\s+in|\s*:)?\s*(\d{4})/i);
  return match ? match[1] : null;
}

function buildBistFallbackProfile(symbol, info) {
  const name = info?.name || symbol;
  const sector = info?.sector || 'genel';
  const description = `${name} (${symbol}), Borsa İstanbul'da (BIST) işlem gören ${sector} sektöründe faaliyet gösteren bir şirkettir. Güncel fiyat ve grafik verileri aşağıda sunulmaktadır.`;

  return {
    symbol,
    name,
    description,
    sector: info?.sector || '',
    industry: info?.sector || '',
    country: 'Türkiye',
    exchange: 'BIST',
    currency: 'TRY',
    employees: null,
    marketCap: null,
    peRatio: null,
    dividendYield: null,
    eps: null,
    beta: null,
    fiftyTwoWeekHigh: null,
    fiftyTwoWeekLow: null,
    foundedYear: null,
    nameTr: name,
    sectorTr: info?.sector || sector,
    industryTr: info?.sector || sector,
    descriptionTr: description,
  };
}

async function readProfileDb(symbol, market) {
  const supabase = getSupabase();
  if (!supabase) return null;

  const { data } = await supabase
    .from('stock_profiles')
    .select('profile, updated_at')
    .eq('symbol', symbol.toUpperCase())
    .eq('market', market)
    .single();

  if (!data?.profile) return null;
  const age = Date.now() - new Date(data.updated_at).getTime();
  if (age > CACHE_TTL) return null;
  return data.profile;
}

async function writeProfileDb(symbol, market, profile) {
  const supabase = getSupabase();
  if (!supabase) return;

  await supabase.from('stock_profiles').upsert(
    {
      symbol: symbol.toUpperCase(),
      market,
      profile,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'symbol,market' }
  );
}

async function fetchYahooQuoteSummary(ySym) {
  const hosts = ['query2.finance.yahoo.com', 'query1.finance.yahoo.com'];
  for (const host of hosts) {
    try {
      const url = `https://${host}/v10/finance/quoteSummary/${encodeURIComponent(ySym)}?modules=assetProfile,summaryProfile`;
      const res = await fetch(url, {
        headers: {
          'User-Agent': YAHOO_UA,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) continue;

      const json = await res.json();
      const result = json?.quoteSummary?.result?.[0];
      if (!result) continue;

      const asset = result.assetProfile || {};
      const summary = result.summaryProfile || {};
      return { ...summary, ...asset };
    } catch {
      continue;
    }
  }
  return null;
}

async function fetchYahooQuoteMeta(ySym) {
  try {
    const url = `https://query2.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(ySym)}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': YAHOO_UA, Accept: 'application/json' },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.quoteResponse?.result?.[0] || null;
  } catch {
    return null;
  }
}

async function fetchYahooBistProfile(symbol) {
  const sym = symbol.replace(/\.IS$/i, '').toUpperCase();
  const cacheKey = `yahoo-bist:${sym}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const ySym = `${sym}.IS`;
  const merged = await fetchYahooQuoteSummary(ySym);
  const quoteMeta = merged ? null : await fetchYahooQuoteMeta(ySym);

  const profile = {
    symbol: sym,
    name:
      merged?.longName ||
      merged?.shortName ||
      quoteMeta?.longName ||
      quoteMeta?.shortName ||
      sym,
    description: merged?.longBusinessSummary || '',
    sector: merged?.sector || merged?.sectorDisp || quoteMeta?.sector || '',
    industry: merged?.industry || merged?.industryDisp || '',
    country: merged?.country || 'Türkiye',
    exchange: merged?.exchange || quoteMeta?.fullExchangeName || 'BIST',
    currency: 'TRY',
    employees: merged?.fullTimeEmployees ? parseInt(merged.fullTimeEmployees, 10) : null,
    marketCap: null,
    peRatio: null,
    dividendYield: null,
    eps: null,
    beta: null,
    fiftyTwoWeekHigh: quoteMeta?.fiftyTwoWeekHigh || null,
    fiftyTwoWeekLow: quoteMeta?.fiftyTwoWeekLow || null,
    foundedYear:
      merged?.founded ||
      extractFoundedYear({ description: merged?.longBusinessSummary || '' }),
  };

  setCache(cacheKey, profile);
  return profile;
}

async function fetchOverview(symbol) {
  const cacheKey = `overview:${symbol}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  if (!config.alphaVantageApiKey) throw new Error('Alpha Vantage key yok');

  await waitForAvSlot();
  const url = new URL(AV_BASE);
  url.searchParams.set('function', 'OVERVIEW');
  url.searchParams.set('symbol', symbol.toUpperCase());
  url.searchParams.set('apikey', config.alphaVantageApiKey);

  const res = await fetch(url.toString(), { signal: AbortSignal.timeout(15000) });
  const data = await res.json();

  if (data.Note || data.Information) throw new Error(data.Note || data.Information);
  if (!data.Symbol) throw new Error('OVERVIEW boş');

  const profile = {
    symbol: data.Symbol,
    name: data.Name,
    description: data.Description || '',
    sector: data.Sector || '',
    industry: data.Industry || '',
    country: data.Country || 'ABD',
    exchange: data.Exchange || 'NYSE/NASDAQ',
    currency: data.Currency || 'USD',
    employees: data.FullTimeEmployees ? parseInt(data.FullTimeEmployees, 10) : null,
    marketCap: formatMarketCap(data.MarketCapitalization),
    peRatio: data.PERatio && data.PERatio !== 'None' ? data.PERatio : null,
    dividendYield:
      data.DividendYield && data.DividendYield !== 'None'
        ? `${(parseFloat(data.DividendYield) * 100).toFixed(2)}%`
        : null,
    eps: data.EPS && data.EPS !== 'None' ? data.EPS : null,
    beta: data.Beta && data.Beta !== 'None' ? data.Beta : null,
    fiftyTwoWeekHigh:
      data['52WeekHigh'] && data['52WeekHigh'] !== 'None' ? data['52WeekHigh'] : null,
    fiftyTwoWeekLow:
      data['52WeekLow'] && data['52WeekLow'] !== 'None' ? data['52WeekLow'] : null,
    foundedYear: extractFoundedYear(data),
  };

  setCache(cacheKey, profile);
  return profile;
}

async function translateProfile(profile) {
  const cacheKey = `profile-tr:${profile.symbol}:${profile.market || 'us'}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const sectorTr = SECTOR_TR[profile.sector] || profile.sector;
  const openai = getClient();

  if (!openai || !profile.description) {
    const fallbackDesc =
      profile.market === 'bist'
        ? buildBistFallbackProfile(profile.symbol, findStock(profile.symbol, 'bist')).descriptionTr
        : profile.description || `${profile.name} hakkında detaylı açıklama mevcut değil.`;
    const basic = {
      ...profile,
      nameTr: profile.name,
      sectorTr,
      industryTr: profile.industry,
      descriptionTr: profile.description || fallbackDesc,
    };
    setCache(cacheKey, basic);
    return basic;
  }

  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'Finansal metinleri Türkçeye çeviren uzman. Sadece JSON döndür.',
        },
        {
          role: 'user',
          content: `Aşağıdaki şirket bilgilerini Türkçeye çevir. JSON formatı:
{
  "nameTr": "şirket adı",
  "sectorTr": "sektör",
  "industryTr": "alt sektör",
  "descriptionTr": "açıklama (2-4 cümle)"
}
Kaynak:
name: ${profile.name}
sector: ${profile.sector}
industry: ${profile.industry}
description: ${profile.description.slice(0, 1200)}`,
        },
      ],
      temperature: 0.3,
      response_format: { type: 'json_object' },
    });

    const parsed = JSON.parse(completion.choices[0]?.message?.content || '{}');
    const translated = {
      ...profile,
      nameTr: parsed.nameTr || profile.name,
      sectorTr: parsed.sectorTr || sectorTr,
      industryTr: parsed.industryTr || profile.industry,
      descriptionTr: parsed.descriptionTr || profile.description,
    };
    setCache(cacheKey, translated);
    return translated;
  } catch (err) {
    console.warn('[profile] Çeviri hatası:', err.message);
    const fallback = {
      ...profile,
      nameTr: profile.name,
      sectorTr,
      industryTr: profile.industry,
      descriptionTr: profile.description,
    };
    setCache(cacheKey, fallback);
    return fallback;
  }
}

export async function getCompanyProfile(symbol, market = 'us') {
  const sym = symbol.toUpperCase().replace(/\.IS$/i, '');
  const memKey = `profile:${market}:${sym}`;

  const mem = getCached(memKey);
  if (mem) return mem;

  const dbProfile = await readProfileDb(sym, market);
  if (dbProfile) {
    setCache(memKey, dbProfile);
    return dbProfile;
  }

  if (market === 'bist') {
    const info = findStock(sym, 'bist');
    try {
      const raw = await fetchYahooBistProfile(sym);
      if (!raw.description?.trim()) {
        const fallback = buildBistFallbackProfile(sym, info);
        setCache(memKey, fallback);
        await writeProfileDb(sym, market, fallback);
        return fallback;
      }
      const translated = await translateProfile({ ...raw, market: 'bist' });
      setCache(memKey, translated);
      await writeProfileDb(sym, market, translated);
      return translated;
    } catch (err) {
      console.warn('[profile] BIST:', sym, err.message);
      const fallback = buildBistFallbackProfile(sym, info);
      setCache(memKey, fallback);
      await writeProfileDb(sym, market, fallback);
      return fallback;
    }
  }

  try {
    const overview = await fetchOverview(sym);
    const translated = await translateProfile({ ...overview, market: 'us' });
    setCache(memKey, translated);
    await writeProfileDb(sym, market, translated);
    return translated;
  } catch (err) {
    console.warn('[profile] US:', sym, err.message);
    return null;
  }
}
