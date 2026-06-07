export const BIST_STOCKS = [
  { symbol: 'THYAO', name: 'Türk Hava Yolları', sector: 'Ulaştırma' },
  { symbol: 'GARAN', name: 'Garanti BBVA', sector: 'Bankacılık' },
  { symbol: 'AKBNK', name: 'Akbank', sector: 'Bankacılık' },
  { symbol: 'EREGL', name: 'Erdemir', sector: 'Metal' },
  { symbol: 'ASELS', name: 'Aselsan', sector: 'Savunma' },
  { symbol: 'KCHOL', name: 'Koç Holding', sector: 'Holding' },
  { symbol: 'SISE', name: 'Şişecam', sector: 'Cam' },
  { symbol: 'BIMAS', name: 'BIM', sector: 'Perakende' },
  { symbol: 'TUPRS', name: 'Tüpraş', sector: 'Enerji' },
  { symbol: 'SAHOL', name: 'Sabancı Holding', sector: 'Holding' },
  { symbol: 'PGSUS', name: 'Pegasus', sector: 'Ulaştırma' },
  { symbol: 'TCELL', name: 'Turkcell', sector: 'Telekom' },
  { symbol: 'YKBNK', name: 'Yapı Kredi', sector: 'Bankacılık' },
  { symbol: 'FROTO', name: 'Ford Otosan', sector: 'Otomotiv' },
  { symbol: 'TOASO', name: 'Tofaş', sector: 'Otomotiv' },
  { symbol: 'KOZAL', name: 'Koza Altın', sector: 'Madencilik' },
  { symbol: 'KOZAA', name: 'Koza Anadolu Metal', sector: 'Madencilik' },
  { symbol: 'PETKM', name: 'Petkim', sector: 'Kimya' },
  { symbol: 'SASA', name: 'Sasa Polyester', sector: 'Kimya' },
  { symbol: 'KRDMD', name: 'Kardemir', sector: 'Metal' },
  { symbol: 'MGROS', name: 'Migros', sector: 'Perakende' },
  { symbol: 'TTKOM', name: 'Türk Telekom', sector: 'Telekom' },
  { symbol: 'ENKAI', name: 'Enka İnşaat', sector: 'İnşaat' },
  { symbol: 'ARCLK', name: 'Arçelik', sector: 'Dayanıklı Tüketim' },
  { symbol: 'ISCTR', name: 'İş Bankası', sector: 'Bankacılık' },
  { symbol: 'HALKB', name: 'Halkbank', sector: 'Bankacılık' },
  { symbol: 'VAKBN', name: 'Vakıfbank', sector: 'Bankacılık' },
  { symbol: 'EKGYO', name: 'Emlak Konut GYO', sector: 'GYO' },
  { symbol: 'OYAKC', name: 'Oyak Çimento', sector: 'İnşaat Malzemeleri' },
  { symbol: 'DOHOL', name: 'Doğan Holding', sector: 'Holding' },
];

export const US_STOCKS = [
  { symbol: 'AAPL', name: 'Apple Inc.', sector: 'Teknoloji' },
  { symbol: 'MSFT', name: 'Microsoft Corporation', sector: 'Teknoloji' },
  { symbol: 'GOOGL', name: 'Alphabet Inc.', sector: 'Teknoloji' },
  { symbol: 'AMZN', name: 'Amazon.com Inc.', sector: 'Tüketim' },
  { symbol: 'NVDA', name: 'NVIDIA Corporation', sector: 'Teknoloji' },
  { symbol: 'META', name: 'Meta Platforms Inc.', sector: 'Teknoloji' },
  { symbol: 'TSLA', name: 'Tesla Inc.', sector: 'Otomotiv' },
  { symbol: 'JPM', name: 'JPMorgan Chase', sector: 'Finans' },
  { symbol: 'V', name: 'Visa Inc.', sector: 'Finans' },
  { symbol: 'JNJ', name: 'Johnson & Johnson', sector: 'Sağlık' },
  { symbol: 'WMT', name: 'Walmart Inc.', sector: 'Perakende' },
  { symbol: 'PG', name: 'Procter & Gamble', sector: 'Tüketim' },
  { symbol: 'UNH', name: 'UnitedHealth Group', sector: 'Sağlık' },
  { symbol: 'HD', name: 'Home Depot', sector: 'Perakende' },
  { symbol: 'MA', name: 'Mastercard Inc.', sector: 'Finans' },
  { symbol: 'DJT', name: 'Trump Media & Technology', sector: 'Medya' },
];

export function findStock(symbol, market) {
  const list = market === 'bist' ? BIST_STOCKS : US_STOCKS;
  const s = symbol.toUpperCase().replace(/\.IS$/i, '');
  return list.find((item) => item.symbol.toUpperCase() === s);
}

export function searchStocks(query, market) {
  const list = market === 'bist' ? BIST_STOCKS : US_STOCKS;
  const q = query.toLowerCase().trim();
  if (!q) return list;
  return list.filter(
    (s) =>
      s.symbol.toLowerCase().includes(q) ||
      s.name.toLowerCase().includes(q) ||
      (s.sector && s.sector.toLowerCase().includes(q))
  );
}

export async function searchStocksExtended(query, market) {
  const { searchYahoo } = await import('../services/stockPrices.js');
  const local = searchStocks(query, market);
  const q = query.trim();

  if (q.length < 2) return local;

  const yahoo = await searchYahoo(q, market);
  const seen = new Set(local.map((s) => s.symbol));
  const merged = [...local];

  for (const item of yahoo) {
    if (!seen.has(item.symbol)) {
      merged.push(item);
      seen.add(item.symbol);
    }
  }

  return merged;
}
