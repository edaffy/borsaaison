import { PDFParse } from 'pdf-parse';
import { getSupabase } from '../lib/supabase.js';
import { config } from '../config/index.js';
import { MOCK_CONGRESS_TRADES } from '../data/congressMock.js';

const UA = 'Mozilla/5.0 (compatible; BorsaAI/1.0; +https://github.com/borsaai)';
const HOUSE_XML_BASE = 'https://disclosures-clerk.house.gov/public_disc/financial-pdfs';
const HOUSE_PDF_BASE = 'https://disclosures-clerk.house.gov/public_disc/ptr-pdfs';
const SENATE_BASE = 'https://efdsearch.senate.gov';
const QUIVER_URL = 'https://api.quiverquant.com/beta/live/congresstrading';
const HSW_URL = 'https://house-stock-watcher-data.s3-us-west-2.amazonaws.com/data/all_transactions.json';
const TRUMP_HISTORY_DAYS = 365;

const MAX_PDF_PARSE = 25;
const PDF_CONCURRENCY = 3;

let lastFetchMeta = { source: 'cache', isMock: false };

export function getCongressFetchMeta() {
  return lastFetchMeta;
}

function extractTag(block, tag) {
  const m = block.match(new RegExp(`<${tag}>([^<]*)</${tag}>`));
  return m ? m[1].trim() : '';
}

function parseUsDate(str) {
  if (!str) return null;
  const m = str.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!m) return str;
  const [, mm, dd, yyyy] = m;
  return `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
}

function formatStateDistrict(stateDst) {
  if (!stateDst) return '';
  const m = stateDst.match(/^([A-Z]{2})(\d{2})$/);
  return m ? `${m[1]}-${m[2]}` : stateDst;
}

function normalizeTransactionType(raw) {
  const s = String(raw).toLowerCase();
  if (s === 'p' || s.includes('purchase') || s.includes('buy')) return 'buy';
  if (s === 's' || s.includes('sale') || s.includes('sell')) return 'sell';
  return 'other';
}

function normalizeSymbol(raw) {
  if (!raw) return null;
  return raw.replace(/\./g, '/').toUpperCase();
}

function buildRepresentative({ prefix, first, last }) {
  return [prefix, first, last].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
}

function parsePtrPdfText(text, member) {
  const representative = member.representative;
  const party = member.party;
  const trades = [];
  const seen = new Set();

  const rowRegex =
    /\(([\w./]+)\)\s*\[ST\]\s*(P|S)\s*\([^)]*\)\s*(\d{1,2}\/\d{1,2}\/\d{4})[\s\S]*?(\$[\d,]+ - \$[\d,]+)/gi;

  let match;
  while ((match = rowRegex.exec(text)) !== null) {
    const symbol = normalizeSymbol(match[1]);
    if (!symbol || symbol.length > 6) continue;

    const transactionType = normalizeTransactionType(match[2]);
    const tradeDate = parseUsDate(match[3]);
    const amount = match[4];
    const key = `${representative}|${symbol}|${tradeDate}|${amount}`;

    if (seen.has(key)) continue;
    seen.add(key);

    trades.push({
      externalId: `house-${member.docId}-${symbol}-${tradeDate}`,
      representative,
      party,
      symbol,
      transactionType,
      amount,
      tradeDate,
      disclosureDate: parseUsDate(member.filingDate),
      source: 'house',
      pdfUrl: member.pdfUrl,
      rawData: { docId: member.docId, chamber: 'house' },
    });
  }

  return trades;
}

async function fetchPdfText(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`PDF ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const parser = new PDFParse({ data: buf });
  try {
    const result = await parser.getText();
    return result.text || '';
  } finally {
    await parser.destroy();
  }
}

async function mapPool(items, limit, fn) {
  const results = [];
  let index = 0;

  async function worker() {
    while (index < items.length) {
      const i = index++;
      try {
        const value = await fn(items[i], i);
        if (value?.length) results.push(...value);
      } catch (err) {
        console.warn('[congress] PDF parse skip:', err.message);
      }
    }
  }

  await Promise.all(Array.from({ length: limit }, worker));
  return results;
}

function isDonaldTrumpName(name) {
  const n = String(name || '').toLowerCase();
  return n.includes('donald') && n.includes('trump');
}

function withinTrumpHistory(tradeDate) {
  if (!tradeDate) return false;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - TRUMP_HISTORY_DAYS);
  return new Date(tradeDate) >= cutoff;
}

async function fetchFromHouseStockWatcher({ trumpOnly = false } = {}) {
  const res = await fetch(HSW_URL, {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(45000),
  });
  if (!res.ok) throw new Error(`HSW ${res.status}`);

  const data = await res.json();
  const items = Array.isArray(data) ? data : [];

  return items
    .filter((t) => {
      const rep = t.representative || t.Representative || '';
      if (trumpOnly && !isDonaldTrumpName(rep)) return false;
      return true;
    })
    .map((t, i) => ({
      externalId: `hsw-${t.transaction_date || t.TransactionDate}-${t.ticker || t.Ticker}-${i}`,
      representative: t.representative || t.Representative || 'Bilinmiyor',
      party: t.district || t.District || t.party || '',
      symbol: normalizeSymbol(t.ticker || t.Ticker) || 'PTR',
      transactionType: normalizeTransactionType(t.type || t.Type || t.transaction || ''),
      amount: t.amount || t.Amount || t.range || '',
      tradeDate: parseUsDate(t.transaction_date || t.TransactionDate),
      disclosureDate: parseUsDate(t.disclosure_date || t.DisclosureDate),
      source: 'hsw',
      rawData: t,
    }))
    .filter((t) => (trumpOnly ? withinTrumpHistory(t.tradeDate) : true));
}

async function fetchFromHouseClerk({ trumpOnly = false, maxPdf = MAX_PDF_PARSE } = {}) {
  const currentYear = new Date().getFullYear();
  const years = trumpOnly
    ? [currentYear, currentYear - 1]
    : [currentYear];

  const filings = [];

  for (const year of years) {
    const xmlUrl = `${HOUSE_XML_BASE}/${year}FD.xml`;
    const res = await fetch(xmlUrl, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) {
      console.warn(`[congress] House XML ${year} ${res.status}`);
      continue;
    }

    const xml = await res.text();
    const re = /<Member>([\s\S]*?)<\/Member>/g;
    let block;
    while ((block = re.exec(xml)) !== null) {
      const chunk = block[1];
      if (extractTag(chunk, 'FilingType') !== 'P') continue;

      const representative = buildRepresentative({
        prefix: extractTag(chunk, 'Prefix'),
        first: extractTag(chunk, 'First'),
        last: extractTag(chunk, 'Last'),
      });

      if (trumpOnly && !isDonaldTrumpName(representative)) continue;

      const docId = extractTag(chunk, 'DocID');
      const filingYear = extractTag(chunk, 'Year') || String(year);
      if (!docId) continue;

      filings.push({
        representative,
        party: formatStateDistrict(extractTag(chunk, 'StateDst')),
        filingDate: extractTag(chunk, 'FilingDate'),
        docId,
        year: filingYear,
        pdfUrl: `${HOUSE_PDF_BASE}/${filingYear}/${docId}.pdf`,
      });
    }
  }

  filings.sort((a, b) => new Date(parseUsDate(b.filingDate) || 0) - new Date(parseUsDate(a.filingDate) || 0));

  const toParse = filings.slice(0, maxPdf);
  const trades = await mapPool(toParse, PDF_CONCURRENCY, async (filing) => {
    const text = await fetchPdfText(filing.pdfUrl);
    return parsePtrPdfText(text, filing);
  });

  const filtered = trumpOnly
    ? trades.filter((t) => withinTrumpHistory(t.tradeDate))
    : trades;

  if (filtered.length === 0 && filings.length > 0 && !trumpOnly) {
    return filings.slice(0, 50).map((f) => ({
      externalId: `house-ptr-${f.docId}`,
      representative: f.representative,
      party: f.party,
      symbol: 'PTR',
      transactionType: 'other',
      amount: 'PDF incelemesi gerekli',
      tradeDate: parseUsDate(f.filingDate),
      disclosureDate: parseUsDate(f.filingDate),
      source: 'house',
      pdfUrl: f.pdfUrl,
      rawData: { docId: f.docId, chamber: 'house', ptrOnly: true },
    }));
  }

  return filtered.sort((a, b) => new Date(b.tradeDate || 0) - new Date(a.tradeDate || 0));
}

async function fetchTrumpTrades() {
  const combined = [];
  const tried = [];

  const sources = [
    { name: 'hsw', fn: () => fetchFromHouseStockWatcher({ trumpOnly: true }) },
    { name: 'house', fn: () => fetchFromHouseClerk({ trumpOnly: true, maxPdf: 40 }) },
    { name: 'senate', fn: fetchFromSenateEfd },
  ];

  for (const { name, fn } of sources) {
    try {
      let trades = await fn();
      if (name === 'senate') {
        trades = trades.filter((t) => isDonaldTrumpName(t.representative));
      }
      trades = trades.filter((t) => withinTrumpHistory(t.tradeDate));
      if (trades?.length) {
        combined.push(...trades);
        tried.push(name);
        console.log(`[congress] Trump/${name}: ${trades.length} kayıt`);
      }
    } catch (err) {
      console.warn(`[congress] Trump/${name} başarısız:`, err.message);
    }
  }

  if (combined.length > 0) {
    return dedupeTrades(combined);
  }

  const cached = await fetchFromSupabaseCache();
  const trumpCached = cached.filter((t) => isDonaldTrumpName(t.representative) && withinTrumpHistory(t.tradeDate));
  if (trumpCached.length > 0) return trumpCached;

  const mockTrump = MOCK_CONGRESS_TRADES.filter(
    (t) => isDonaldTrumpName(t.representative) && withinTrumpHistory(t.tradeDate)
  );
  return mockTrump.sort((a, b) => new Date(b.tradeDate || 0) - new Date(a.tradeDate || 0));
}

async function fetchFromSenateEfd() {
  const jar = {};

  const storeCookies = (res) => {
    const raw = res.headers.get('set-cookie');
    if (!raw) return;
    raw.split(/,(?=[^;]+?=)/).forEach((part) => {
      const [pair] = part.split(';');
      const eq = pair.indexOf('=');
      if (eq > 0) jar[pair.slice(0, eq).trim()] = pair.slice(eq + 1).trim();
    });
  };

  const cookies = () => Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ');

  let res = await fetch(`${SENATE_BASE}/search/home/`, {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(15000),
  });
  storeCookies(res);
  const html = await res.text();
  const csrf = html.match(/name="csrfmiddlewaretoken" value="([^"]+)"/)?.[1];
  if (!csrf) throw new Error('Senate CSRF alınamadı');

  res = await fetch(`${SENATE_BASE}/search/home/`, {
    method: 'POST',
    headers: {
      'User-Agent': UA,
      'Content-Type': 'application/x-www-form-urlencoded',
      Cookie: cookies(),
      Referer: `${SENATE_BASE}/search/home/`,
    },
    body: `csrfmiddlewaretoken=${encodeURIComponent(csrf)}&prohibition_agreement=1`,
    redirect: 'manual',
    signal: AbortSignal.timeout(15000),
  });
  storeCookies(res);
  if (res.status >= 400) throw new Error(`Senate agreement ${res.status}`);

  const dataUrl = `${SENATE_BASE}/search/report/data/?draw=1&start=0&length=100&report_types=11&filer_types=1`;
  res = await fetch(dataUrl, {
    headers: {
      'User-Agent': UA,
      Cookie: cookies(),
      'X-Requested-With': 'XMLHttpRequest',
      Referer: `${SENATE_BASE}/search/home/`,
    },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`Senate data ${res.status}`);

  const json = await res.json();
  const rows = json?.data || [];

  return rows
    .map((row, i) => {
      const representative = row?.filer || row?.first_name
        ? `${row.first_name || ''} ${row.last_name || ''}`.trim()
        : row?.filer || 'Bilinmiyor';
      const symbol = normalizeSymbol(
        (row?.ticker || row?.asset || row?.holding || '')
          .toString()
          .match(/\(([A-Z]{1,5}(?:\.[A-Z])?)\)/)?.[1]
      );

      return {
        externalId: `senate-${row?.ptr_id || row?.id || i}`,
        representative,
        party: row?.state || row?.party || '',
        symbol: symbol || 'PTR',
        transactionType: normalizeTransactionType(row?.type || row?.transaction_type || ''),
        amount: row?.amount || row?.value || '',
        tradeDate: parseUsDate(row?.transaction_date || row?.date),
        disclosureDate: parseUsDate(row?.disclosure_date || row?.report_date),
        source: 'senate',
        rawData: row,
      };
    })
    .filter((t) => t.representative);
}

async function fetchFromQuiver() {
  if (!config.quiverApiKey) throw new Error('Quiver API key yok');

  const res = await fetch(QUIVER_URL, {
    headers: {
      Authorization: `Bearer ${config.quiverApiKey}`,
      'User-Agent': UA,
    },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`Quiver ${res.status}`);

  const data = await res.json();
  const items = Array.isArray(data) ? data : data?.data || [];

  return items.map((t, i) => ({
    externalId: `quiver-${t.TransactionDate || t.transaction_date}-${t.Ticker || t.ticker}-${i}`,
    representative: t.Representative || t.representative || t.Name || 'Bilinmiyor',
    party: t.Party || t.party || t.House || '',
    symbol: normalizeSymbol(t.Ticker || t.ticker) || 'PTR',
    transactionType: normalizeTransactionType(t.Transaction || t.transaction || t.type),
    amount: t.Range || t.range || t.amount || '',
    tradeDate: t.TransactionDate || t.transaction_date || null,
    disclosureDate: t.DisclosureDate || t.disclosure_date || null,
    source: 'quiver',
    rawData: t,
  }));
}

async function fetchFromSupabaseCache() {
  const supabase = getSupabase();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('congress_trades')
    .select('*')
    .order('trade_date', { ascending: false })
    .limit(200);

  if (error || !data?.length) return [];
  return data.map(mapDbTrade);
}

export async function fetchCongressTrades() {
  const sources = [
    { name: 'house', fn: fetchFromHouseClerk },
    { name: 'senate', fn: fetchFromSenateEfd },
    { name: 'quiver', fn: fetchFromQuiver },
  ];

  const combined = [];
  const tried = [];

  for (const { name, fn } of sources) {
    try {
      const trades = await fn();
      if (trades?.length) {
        combined.push(...trades);
        tried.push(name);
        console.log(`[congress] ${name}: ${trades.length} kayıt`);
      }
    } catch (err) {
      console.warn(`[congress] ${name} başarısız:`, err.message);
    }
  }

  if (combined.length > 0) {
    const deduped = dedupeTrades(combined);
    lastFetchMeta = {
      source: tried.join('+'),
      isMock: false,
      count: deduped.length,
    };
    return deduped;
  }

  const cached = await fetchFromSupabaseCache();
  if (cached.length > 0) {
    lastFetchMeta = { source: 'cache', isMock: false, count: cached.length };
    return cached;
  }

  console.warn('[congress] Canlı veri yok, mock data kullanılıyor');
  lastFetchMeta = { source: 'mock', isMock: true, count: MOCK_CONGRESS_TRADES.length };
  return [...MOCK_CONGRESS_TRADES];
}

function dedupeTrades(trades) {
  const map = new Map();
  for (const t of trades) {
    const key = t.externalId || `${t.representative}|${t.symbol}|${t.tradeDate}|${t.amount}`;
    if (!map.has(key)) map.set(key, t);
  }
  return [...map.values()].sort(
    (a, b) => new Date(b.tradeDate || 0) - new Date(a.tradeDate || 0)
  );
}

export async function syncCongressToDb() {
  const trades = await fetchCongressTrades();
  const supabase = getSupabase();
  if (!supabase || trades.length === 0 || lastFetchMeta.isMock) return trades;

  const batch = trades.slice(0, 500).map((t) => ({
    external_id: t.externalId,
    representative: t.representative,
    party: t.party,
    symbol: t.symbol,
    transaction_type: t.transactionType,
    amount: String(t.amount),
    trade_date: t.tradeDate,
    disclosure_date: t.disclosureDate,
    raw_data: t.rawData,
    synced_at: new Date().toISOString(),
  }));

  const { error } = await supabase
    .from('congress_trades')
    .upsert(batch, { onConflict: 'external_id' });

  if (error) console.error('[congress] DB sync:', error.message);
  return trades;
}

export async function getCachedTrades(filters = {}) {
  try {
    if (filters.tab === 'trump') {
      return applyFilters(await fetchTrumpTrades(), filters);
    }
    const trades = await fetchCongressTrades();
    return applyFilters(trades, filters);
  } catch (err) {
    console.error('[congress] getCachedTrades:', err.message);
    return applyFilters(MOCK_CONGRESS_TRADES, filters);
  }
}

function mapDbTrade(row) {
  return {
    id: row.id,
    externalId: row.external_id,
    representative: row.representative,
    party: row.party,
    symbol: row.symbol,
    transactionType: row.transaction_type,
    amount: row.amount,
    tradeDate: row.trade_date,
    disclosureDate: row.disclosure_date,
    source: 'cache',
  };
}

function isTrumpTrade(trade) {
  return isDonaldTrumpName(trade.representative);
}

function applyFilters(trades, filters) {
  let result = [...trades];

  if (filters.tab === 'trump') {
    return result
      .filter(isTrumpTrade)
      .filter((t) => withinTrumpHistory(t.tradeDate))
      .sort((a, b) => new Date(b.tradeDate || 0) - new Date(a.tradeDate || 0));
  } else if (filters.tab === 'recent') {
    result = result
      .filter((t) => t.tradeDate && t.symbol !== 'PTR')
      .sort((a, b) => new Date(b.tradeDate || 0) - new Date(a.tradeDate || 0));
    return result.slice(0, 50);
  }

  if (filters.representative) {
    const q = filters.representative.toLowerCase();
    result = result.filter((t) =>
      t.representative.toLowerCase().includes(q)
    );
  }
  if (filters.symbol) {
    const q = filters.symbol.toUpperCase();
    result = result.filter((t) => t.symbol.includes(q));
  }
  if (filters.party) {
    const q = filters.party.toLowerCase();
    result = result.filter((t) =>
      (t.party || '').toLowerCase().includes(q)
    );
  }
  return result.slice(0, 200);
}
