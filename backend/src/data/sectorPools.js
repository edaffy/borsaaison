export const SECTOR_KEYS = ['banking', 'energy', 'technology', 'healthcare', 'industrials'];

export const BIST_SECTOR_POOLS = {
  banking: {
    key: 'banking',
    label: 'Bankacılık',
    symbols: ['GARAN', 'AKBNK', 'ISCTR', 'YKBNK', 'VAKBN', 'HALKB'],
  },
  energy: {
    key: 'energy',
    label: 'Enerji',
    symbols: ['TUPRS', 'PETKM', 'AYGAZ'],
  },
  technology: {
    key: 'technology',
    label: 'Teknoloji',
    symbols: ['ASELS', 'TCELL', 'TTKOM', 'LOGO'],
  },
  healthcare: {
    key: 'healthcare',
    label: 'Sağlık',
    symbols: ['ECILC', 'TRILC', 'SELEC'],
  },
  industrials: {
    key: 'industrials',
    label: 'Sanayi',
    symbols: ['EREGL', 'ARCLK', 'FROTO', 'TOASO', 'KRDMD', 'ENKAI'],
  },
};

export const US_SECTOR_POOLS = {
  banking: {
    key: 'banking',
    label: 'Bankacılık',
    symbols: ['JPM', 'V', 'MA', 'BAC', 'GS', 'WFC'],
  },
  energy: {
    key: 'energy',
    label: 'Enerji',
    symbols: ['XOM', 'CVX', 'COP', 'SLB', 'EOG'],
  },
  technology: {
    key: 'technology',
    label: 'Teknoloji',
    symbols: ['AAPL', 'MSFT', 'NVDA', 'GOOGL', 'META', 'AVGO'],
  },
  healthcare: {
    key: 'healthcare',
    label: 'Sağlık',
    symbols: ['JNJ', 'UNH', 'PFE', 'ABBV', 'LLY', 'MRK'],
  },
  industrials: {
    key: 'industrials',
    label: 'Sanayi',
    symbols: ['CAT', 'GE', 'HON', 'BA', 'UPS', 'DE'],
  },
};

export function getSectorPools(market) {
  return market === 'bist' ? BIST_SECTOR_POOLS : US_SECTOR_POOLS;
}
