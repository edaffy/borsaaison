const TR_PUBLISHERS = [
  'bloomberg ht',
  'bloomberght',
  'bigpara',
  'para',
  'ekonomim',
  'dünya',
  'dunya',
  'ntv',
  'cnn türk',
  'cnn turk',
  'sabah',
  'milliyet',
  'hürriyet',
  'hurriyet',
  'finans',
  'borsa',
  'kap',
  'foreks',
  'mynet',
  't24',
  'ekotürk',
  'ekoturk',
  'ahaber',
  'trthaber',
  'anadolu',
  'aa.com',
  'patronlar',
  'ekonomist',
  'investing.com tr',
  'bist',
  'türkiye',
  'turkiye',
  'türk',
  'turk',
];

const US_PUBLISHERS = [
  'reuters',
  'bloomberg',
  'cnbc',
  'marketwatch',
  'yahoo finance',
  'seeking alpha',
  'benzinga',
  'the motley fool',
  'fool.com',
  'wall street journal',
  'wsj',
  'barron',
  'investor',
  'nasdaq',
  'nytimes',
  'business insider',
  'fortune',
  'forbes',
];

const TR_URL_HINTS = ['.tr/', '.tr?', 'bloomberght', 'bigpara', 'ekonomim', 'para.com', 'kap.org', 'borsaistanbul'];

const US_URL_HINTS = [
  'reuters.com',
  'cnbc.com',
  'marketwatch.com',
  'finance.yahoo.com',
  'seekingalpha.com',
  'benzinga.com',
  'fool.com',
  'wsj.com',
  'barrons.com',
  'nasdaq.com',
  'businessinsider.com',
  'fortune.com',
  'forbes.com',
];

function hasTurkishChars(text) {
  return /[ğıüşöçİĞÜŞÖÇ]/.test(text || '');
}

function lower(val) {
  return String(val || '').toLowerCase();
}

export function isTurkishNews(item) {
  const title = item.title || '';
  const source = lower(item.source);
  const url = lower(item.url);

  if (TR_URL_HINTS.some((h) => url.includes(h))) return true;
  if (TR_PUBLISHERS.some((p) => source.includes(p))) return true;
  if (hasTurkishChars(title)) return true;
  if (/\bbist\b/i.test(title) || /türkiye|turkiye/i.test(title)) return true;
  return false;
}

export function isUsStockNews(item, symbol) {
  const title = lower(item.title);
  const source = lower(item.source);
  const url = lower(item.url);
  const sym = lower(symbol);

  if (isTurkishNews(item)) return false;
  if (TR_URL_HINTS.some((h) => url.includes(h))) return false;
  if (hasTurkishChars(item.title)) return false;

  if (title.includes(sym)) return true;
  if (US_PUBLISHERS.some((p) => source.includes(p))) return true;
  if (US_URL_HINTS.some((h) => url.includes(h))) return true;
  if (/stock|shares|earnings|nasdaq|nyse|s&p/i.test(title)) return true;

  return false;
}

export function filterBistNews(items) {
  return (items || []).filter(isTurkishNews).slice(0, 8);
}

export function filterUsNews(items, symbol) {
  return (items || []).filter((item) => isUsStockNews(item, symbol)).slice(0, 8);
}

export function filterBistMarketNews(items) {
  return filterBistNews(items);
}

export function filterUsMarketNews(items) {
  return (items || [])
    .filter((item) => !isTurkishNews(item))
    .filter((item) => {
      const t = lower(item.title);
      return (
        /s&p|nasdaq|dow|wall street|us market|stock market|fed |apple|nvidia|microsoft/i.test(t) ||
        US_PUBLISHERS.some((p) => lower(item.source).includes(p)) ||
        US_URL_HINTS.some((h) => lower(item.url).includes(h))
      );
    })
    .slice(0, 8);
}
