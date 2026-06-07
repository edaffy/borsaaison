const UA = 'Mozilla/5.0 (compatible; BorsaAI/1.0)';

function parseRssItems(xml) {
  const items = [];
  const re = /<item>([\s\S]*?)<\/item>/g;
  let match;
  while ((match = re.exec(xml)) !== null) {
    const block = match[1];
    const title = block.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/)?.[1]?.trim();
    const link = block.match(/<link>([\s\S]*?)<\/link>/)?.[1]?.trim();
    const pubDate = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1]?.trim();
    const source = block.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1]?.trim();

    if (!title) continue;
    items.push({
      title: title.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'),
      source: source || 'Google Haberler',
      url: link || '#',
      publishedAt: pubDate ? new Date(pubDate).toISOString() : new Date().toISOString(),
    });
  }
  return items;
}

export async function fetchGoogleNewsTr(query, limit = 8) {
  try {
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=tr&gl=TR&ceid=TR:tr`;
    const res = await fetch(url, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    return parseRssItems(xml).slice(0, limit);
  } catch (err) {
    console.warn('[news] Google TR RSS:', err.message);
    return [];
  }
}

export async function fetchBistStockNews(symbol) {
  const sym = symbol.toUpperCase().replace(/\.IS$/i, '');
  const queries = [
    `${sym} BIST hisse`,
    `${sym} borsa istanbul`,
    `BIST ${sym}`,
  ];
  const seen = new Set();
  const combined = [];

  for (const q of queries) {
    const batch = await fetchGoogleNewsTr(q, 6);
    for (const item of batch) {
      const key = item.title.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      combined.push(item);
    }
  }
  return combined.slice(0, 8);
}

export async function fetchBistMarketNews() {
  const queries = ['BIST 100', 'Borsa İstanbul', 'BIST piyasa'];
  const seen = new Set();
  const combined = [];

  for (const q of queries) {
    const batch = await fetchGoogleNewsTr(q, 6);
    for (const item of batch) {
      const key = item.title.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      combined.push(item);
    }
  }
  return combined.slice(0, 8);
}
