import { Router } from 'express';
import {
  getCachedTrades,
  syncCongressToDb,
  getCongressFetchMeta,
} from '../services/congress.js';

const router = Router();

router.get('/trades', async (req, res, next) => {
  try {
    const filters = {
      tab: req.query.tab,
      representative: req.query.member || req.query.representative,
      symbol: req.query.symbol,
      party: req.query.party,
    };
    const trades = await getCachedTrades(filters);
    const meta = getCongressFetchMeta();
    res.json({
      trades,
      count: trades.length,
      source: meta.source,
      isMock: meta.isMock,
    });
  } catch (e) {
    next(e);
  }
});

router.post('/sync', async (_req, res, next) => {
  try {
    const trades = await syncCongressToDb();
    res.json({ synced: trades.length });
  } catch (e) {
    next(e);
  }
});

export default router;
