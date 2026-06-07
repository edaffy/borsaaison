import { Router } from 'express';
import { getSupabase } from '../lib/supabase.js';
import { getQuotesBatch } from '../services/stockPrices.js';

const router = Router();

router.get('/:deviceId', async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const deviceId = req.params.deviceId;

    if (!supabase) {
      return res.json({ items: [] });
    }

    const { data: favorites, error } = await supabase
      .from('favorites')
      .select('*')
      .eq('device_id', deviceId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    if (!favorites?.length) return res.json({ items: [] });

    const bistSymbols = favorites.filter((f) => f.market === 'bist').map((f) => f.symbol);
    const usSymbols = favorites.filter((f) => f.market === 'us').map((f) => f.symbol);

    const [bistQuotes, usQuotes] = await Promise.all([
      bistSymbols.length ? getQuotesBatch(bistSymbols, 'bist') : [],
      usSymbols.length ? getQuotesBatch(usSymbols, 'us') : [],
    ]);

    const quoteMap = Object.fromEntries(
      [...bistQuotes, ...usQuotes].map((q) => [`${q.symbol}`, q])
    );

    const items = favorites.map((f) => ({
      id: f.id,
      symbol: f.symbol,
      name: f.company_name,
      market: f.market,
      quote: quoteMap[f.symbol] || null,
    }));

    res.json({ items });
  } catch (e) {
    next(e);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { deviceId, symbol, market, companyName } = req.body;
    const supabase = getSupabase();

    if (!supabase) {
      return res.status(503).json({ error: 'Veritabanı bağlantısı yok' });
    }

    const { data, error } = await supabase
      .from('favorites')
      .upsert(
        {
          device_id: deviceId,
          symbol: symbol.toUpperCase(),
          market,
          company_name: companyName,
        },
        { onConflict: 'device_id,symbol,market' }
      )
      .select()
      .single();

    if (error) throw error;
    res.json({ favorite: data });
  } catch (e) {
    next(e);
  }
});

router.delete('/:deviceId/:symbol/:market', async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { deviceId, symbol, market } = req.params;

    const { error } = await supabase
      .from('favorites')
      .delete()
      .eq('device_id', deviceId)
      .eq('symbol', symbol.toUpperCase())
      .eq('market', market);

    if (error) throw error;
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

export default router;
