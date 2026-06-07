const UA = 'Mozilla/5.0 (compatible; BorsaAI/1.0)';
const YAHOO_SEARCH = 'https://query2.finance.yahoo.com/v1/finance/search';

async function fetchYahooSearchNews(query, count = 10) {
  const url = `${YAHOO_SEARCH}?q=${encodeURIComponent(query)}&quotesCount=1&newsCount=${count}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) return [];
  const json = await res.json();
  return (json?.news || []).map((n) => ({
    title: n.title,
    source: n.publisher || 'Yahoo Finance',
    url: n.link || '#',
    publishedAt: n.providerPublishTime
      ? new Date(n.providerPublishTime * 1000).toISOString()
      : new Date().toISOString(),
  }));
}

export async function getYahooNews(symbol, market) {
  const sym = symbol.toUpperCase().replace(/\.IS$/i, '');
  const ySym = market === 'bist' ? `${sym}.IS` : sym;

  if (market === 'bist') {
    const queries = [
      `${sym} BIST Türkiye hisse`,
      `${sym} borsa istanbul`,
      `BIST ${sym}`,
    ];
    const seen = new Set();
    const combined = [];
    for (const q of queries) {
      const batch = await fetchYahooSearchNews(q, 8);
      for (const item of batch) {
        const key = item.title?.toLowerCase();
        if (!key || seen.has(key)) continue;
        seen.add(key);
        combined.push(item);
      }
    }
    return combined;
  }

  return fetchYahooSearchNews(ySym, 10);
}
