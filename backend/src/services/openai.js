import OpenAI from 'openai';
import { config } from '../config/index.js';
import { BIST_STOCKS, US_STOCKS } from '../data/stocks.js';
import {
  computeMarketPulse,
  blendPulseScores,
  scoreToLabel,
} from './pulseScore.js';

let client = null;

export function getClient() {
  if (!client && config.openaiApiKey) {
    client = new OpenAI({ apiKey: config.openaiApiKey });
  }
  return client;
}

const FALLBACK_BIST = {
  pulseScore: 52,
  pulseLabel: 'Nötr',
  summary: 'Piyasa dengeli seyrediyor. Bankacılık ve savunma sektörleri görece güçlü.',
  stockPicks: [
    { symbol: 'ASELS', sentiment: 'positive', analysis: 'Savunma harcamaları ve ihracat talebi destekliyor.' },
    { symbol: 'THYAO', sentiment: 'positive', analysis: 'Yolcu trafiği artışı ve döviz gelirleri olumlu.' },
    { symbol: 'GARAN', sentiment: 'positive', analysis: 'Net faiz marjı beklentileri güçlü.' },
    { symbol: 'BIMAS', sentiment: 'positive', analysis: 'Perakende satış hacmi ve marj beklentileri güçlü.' },
    { symbol: 'PETKM', sentiment: 'negative', analysis: 'Petrokimya marjlarında baskı ve talep zayıflığı görülüyor.' },
    { symbol: 'SASA', sentiment: 'negative', analysis: 'Yüksek borçluluk ve sektörel talep kaygıları baskı yaratıyor.' },
    { symbol: 'EREGL', sentiment: 'neutral', analysis: 'Çelik fiyatlarında yatay seyir, net yön belirsiz.' },
  ],
};

const FALLBACK_US = {
  pulseScore: 55,
  pulseLabel: 'Nötr',
  summary: 'ABD piyasası karışık seyrediyor. Teknoloji hisseleri görece güçlü, Fed politikası gündemde.',
  topStocks: [
    { symbol: 'NVDA', sentiment: 'positive', analysis: 'Yapay zeka talebi gelir büyümesini destekliyor.' },
    { symbol: 'MSFT', sentiment: 'positive', analysis: 'Bulut ve kurumsal yazılım momentumu güçlü.' },
    { symbol: 'AAPL', sentiment: 'positive', analysis: 'Hizmet gelirleri ve ekosistem bağlılığı olumlu.' },
  ],
};

export async function analyzeMarket(market) {
  const openai = getClient();
  const stocks = market === 'bist' ? BIST_STOCKS : US_STOCKS;
  const stockList = stocks.slice(0, 10).map((s) => s.symbol).join(', ');

  if (!openai) {
    const fallback = market === 'bist' ? FALLBACK_BIST : FALLBACK_US;
    try {
      const marketData = await computeMarketPulse(market);
      const blendedScore = blendPulseScores(fallback.pulseScore, marketData.technicalScore);
      return enrichAnalysis(market, {
        ...fallback,
        pulseScore: blendedScore,
        pulseLabel: scoreToLabel(blendedScore, market),
        pulseMeta: marketData,
      });
    } catch {
      return enrichAnalysis(market, fallback);
    }
  }

  const isBist = market === 'bist';
  const prompt = isBist
    ? `Sen Türkiye finans piyasası uzmanısın. Bugünün Türk finans haberlerini ve BIST piyasasını analiz et.
Semboller: ${stockList}
JSON formatında yanıt ver:
{
  "pulseScore": 0-100 arası haber/sentiment skoru (yalnızca haber analizi, teknik veri backend'de ayrı hesaplanır),
  "pulseLabel": "Ayı" | "Nötr" | "Boğa" kısa etiket,
  "summary": "2-3 cümle Türkçe piyasa özeti",
  "stockPicks": [
    {"symbol": "SEMBOL", "sentiment": "positive"|"negative"|"neutral", "analysis": "1-2 cümle Türkçe analiz"}
  ]
}
Kurallar:
- En az 8 farklı hisse analiz et.
- sentiment yalnızca "positive", "negative" veya "neutral" olabilir.
- Gerçekten olumlu görünen hisselere "positive", riskli/zayıf olanlara "negative", belirsiz olanlara "neutral" ver.
- Öneri listesi backend'de yalnızca positive hisselerden oluşturulacak; negative olanlar ayrı "Dikkat Edilecekler" bölümüne gidecek.
Skoru gerçekçi ver (50=nötr, 65+=güçlü pozitif, 40-=olumsuz). Kanıt yoksa 45-60 aralığında tut. Sadece JSON döndür.`
    : `Sen ABD (S&P 500) borsa analistisin. Bugünün ABD finans haberlerini ve piyasasını analiz et.
Semboller: ${stockList}
JSON formatında yanıt ver:
{
  "pulseScore": 0-100 arası haber/sentiment skoru (50=nötr, 65+=olumlu, 40-=olumsuz; teknik veri backend'de ayrı hesaplanır),
  "pulseLabel": "Ayı" | "Nötr" | "Boğa",
  "summary": "2-3 cümle Türkçe piyasa özeti",
  "topStocks": [
    {"symbol": "SEMBOL", "sentiment": "positive"|"negative", "analysis": "1-2 cümle Türkçe analiz"}
  ]
}
Skoru gerçekçi ver; güçlü kanıt yoksa 55-65 aralığında tut. En iyi 3 hisseyi seç. Sadece JSON döndür.`;

  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'Türk finans piyasası analisti. Sadece geçerli JSON üret. Tüm metinler Türkçe olsun.',
        },
        { role: 'user', content: prompt },
      ],
      temperature: 0.7,
      response_format: { type: 'json_object' },
    });

    const raw = completion.choices[0]?.message?.content;
    const parsed = JSON.parse(raw);
    const marketData = await computeMarketPulse(market);
    const blendedScore = blendPulseScores(parsed.pulseScore, marketData.technicalScore);
    const label = scoreToLabel(blendedScore, market);

    return enrichAnalysis(market, {
      ...parsed,
      pulseScore: blendedScore,
      pulseLabel: label,
      pulseMeta: marketData,
    });
  } catch (err) {
    console.error('[openai] Analiz hatası:', err.message);
    const fallback = market === 'bist' ? FALLBACK_BIST : FALLBACK_US;
    try {
      const marketData = await computeMarketPulse(market);
      const blendedScore = blendPulseScores(fallback.pulseScore, marketData.technicalScore);
      return enrichAnalysis(market, {
        ...fallback,
        pulseScore: blendedScore,
        pulseLabel: scoreToLabel(blendedScore, market),
        pulseMeta: marketData,
      });
    } catch {
      return enrichAnalysis(market, fallback);
    }
  }
}

function normalizeSentiment(raw) {
  const s = String(raw || '').toLowerCase().trim();
  if (['positive', 'olumlu', 'bullish', 'buy', 'al'].includes(s)) return 'positive';
  if (['negative', 'olumsuz', 'bearish', 'sell', 'sat'].includes(s)) return 'negative';
  return 'neutral';
}

function enrichStockItem(item, stockDb) {
  const sym = String(item.symbol || '').toUpperCase();
  const info = stockDb.find((s) => s.symbol === sym) || {
    symbol: sym,
    name: sym,
    sector: '-',
  };
  return {
    symbol: info.symbol,
    name: info.name,
    sector: info.sector,
    sentiment: normalizeSentiment(item.sentiment),
    analysis: item.analysis || '',
  };
}

function enrichAnalysis(market, data) {
  const stockDb = market === 'bist' ? BIST_STOCKS : US_STOCKS;
  const picks = (data.stockPicks || data.topStocks || []).map((item) =>
    enrichStockItem(item, stockDb)
  );

  let topStocks = [];
  let cautionStocks = [];

  if (market === 'bist') {
    const seenPositive = new Set();
    const seenNegative = new Set();

    topStocks = picks
      .filter((item) => item.sentiment === 'positive')
      .filter((item) => {
        if (seenPositive.has(item.symbol)) return false;
        seenPositive.add(item.symbol);
        return true;
      })
      .slice(0, 3)
      .map((item, index) => ({ ...item, rank: index + 1 }));

    cautionStocks = picks
      .filter((item) => item.sentiment === 'negative')
      .filter((item) => {
        if (seenNegative.has(item.symbol)) return false;
        seenNegative.add(item.symbol);
        return true;
      })
      .slice(0, 5)
      .map((item, index) => ({ ...item, rank: index + 1 }));
  } else {
    topStocks = picks.slice(0, 3).map((item, index) => ({
      ...item,
      rank: index + 1,
      sentiment: item.sentiment === 'negative' ? 'negative' : 'positive',
    }));
  }

  const score = Math.min(100, Math.max(0, data.pulseScore ?? 50));

  return {
    pulseScore: score,
    pulseLabel: data.pulseLabel || scoreToLabel(score, market),
    summary: data.summary || '',
    topStocks,
    cautionStocks,
    pulseMeta: data.pulseMeta || null,
  };
}

export async function getStockNews(symbol, market) {
  const openai = getClient();
  const isBist = market === 'bist';

  if (!openai) {
    return generateMockNews(symbol, market);
  }

  const prompt = isBist
    ? `"${symbol}" BIST hissesi için bugünün 3 güncel Türkçe finans haberini JSON dizisi olarak üret:
[{"title":"...","source":"...","url":"https://...","publishedAt":"ISO8601"}]
Gerçekçi başlıklar kullan. Sadece JSON dizisi döndür.`
    : `"${symbol}" ABD hissesi için 3 güncel finans haberini JSON dizisi olarak üret (başlıklar Türkçe):
{"news":[{"title":"...","source":"...","url":"https://...","publishedAt":"ISO8601"}]}
Gerçekçi başlıklar kullan. Sadece JSON döndür.`;

  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.8,
      response_format: { type: 'json_object' },
    });

    const raw = completion.choices[0]?.message?.content;
    const parsed = JSON.parse(raw);
    const items = Array.isArray(parsed) ? parsed : parsed.news || parsed.items || [];
    return items.slice(0, 5).map((n) => ({
      title: n.title,
      source: n.source || 'Finans',
      url: n.url || `https://www.google.com/search?q=${symbol}+hisse`,
      publishedAt: n.publishedAt || new Date().toISOString(),
    }));
  } catch {
    return generateMockNews(symbol, market);
  }
}

function generateMockNews(symbol, market) {
  const now = new Date();
  const isBist = market === 'bist';
  return [
    {
      title: isBist
        ? `${symbol} hissesinde günlük işlem hacmi yükseldi`
        : `${symbol} sees elevated trading volume`,
      source: isBist ? 'Ekonomi Haber' : 'Market Watch',
      url: `https://www.google.com/search?q=${symbol}+stock+news`,
      publishedAt: now.toISOString(),
    },
    {
      title: isBist
        ? `Analistler ${symbol} için hedef fiyat güncelledi`
        : `Analysts update price target for ${symbol}`,
      source: isBist ? 'Borsa Gündem' : 'Reuters',
      url: `https://www.google.com/search?q=${symbol}+analysis`,
      publishedAt: new Date(now - 3600000).toISOString(),
    },
  ];
}
