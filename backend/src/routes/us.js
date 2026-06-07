import { Router } from 'express';
import {
  getDailyAnalysis,
  emptyAnalysisResponse,
  getStockDetail,
} from '../services/analysis.js';
import { getCachedMarketNews } from '../services/marketNews.js';
import { getCurrentSectorPicks } from '../services/sectorPicks.js';
import { getAnalysisHistory } from '../services/analysisHistory.js';
import { searchStocksExtended } from '../data/stocks.js';

const router = Router();

async function withMarketNews(analysis, market) {
  if (analysis.marketNews?.length) return analysis;
  const cached = await getCachedMarketNews(market).catch(() => []);
  return { ...analysis, marketNews: cached };
}

function toPulseResponse(analysis) {
  return {
    available: analysis.available !== false,
    score: analysis.pulseScore,
    label: analysis.pulseLabel,
    summary: analysis.summary,
    date: analysis.date,
    meta: analysis.pulseMeta || null,
    marketNews: analysis.marketNews || [],
    message: analysis.message || null,
  };
}

router.get('/pulse', async (_req, res, next) => {
  try {
    let analysis = (await getDailyAnalysis('us')) || emptyAnalysisResponse('us');
    analysis = await withMarketNews(analysis, 'us');
    res.json(toPulseResponse(analysis));
  } catch (e) {
    next(e);
  }
});

router.get('/top-stocks', async (_req, res, next) => {
  try {
    let analysis = (await getDailyAnalysis('us')) || emptyAnalysisResponse('us');
    analysis = await withMarketNews(analysis, 'us');
    res.json({
      available: analysis.available !== false,
      stocks: analysis.topStocks || [],
      date: analysis.date,
      marketNews: analysis.marketNews || [],
      message: analysis.message || null,
    });
  } catch (e) {
    next(e);
  }
});

router.post('/analyze', async (_req, res, next) => {
  try {
    let analysis = (await getDailyAnalysis('us')) || emptyAnalysisResponse('us');
    analysis = await withMarketNews(analysis, 'us');
    res.json(analysis);
  } catch (e) {
    next(e);
  }
});

router.get('/stock/:symbol', async (req, res, next) => {
  try {
    const detail = await getStockDetail(req.params.symbol.toUpperCase(), 'us');
    res.json(detail);
  } catch (e) {
    next(e);
  }
});

router.get('/search', async (req, res, next) => {
  try {
    const q = req.query.q || '';
    const results = await searchStocksExtended(q, 'us');
    res.json({ results });
  } catch (e) {
    next(e);
  }
});

router.get('/sector-picks', async (_req, res, next) => {
  try {
    const data = await getCurrentSectorPicks('us');
    res.json(data);
  } catch (e) {
    next(e);
  }
});

router.get('/history', async (_req, res, next) => {
  try {
    const data = await getAnalysisHistory('us');
    res.json(data);
  } catch (e) {
    next(e);
  }
});

export default router;
