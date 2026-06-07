-- BorsaAI Supabase Schema
-- favorites / push_tokens önceki kısmi çalıştırmalarda bozulmuş olabilir; temiz oluşturulur.

-- Günlük piyasa analizi (BIST / US)
CREATE TABLE IF NOT EXISTS daily_analysis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  market TEXT NOT NULL CHECK (market IN ('bist', 'us')),
  analysis_date DATE NOT NULL,
  pulse_score INTEGER CHECK (pulse_score >= 0 AND pulse_score <= 100),
  pulse_label TEXT,
  summary TEXT,
  top_stocks JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE daily_analysis DROP CONSTRAINT IF EXISTS daily_analysis_market_analysis_date_key;
ALTER TABLE daily_analysis
  ADD CONSTRAINT daily_analysis_market_analysis_date_key UNIQUE (market, analysis_date);

-- Hisse haber önbelleği
CREATE TABLE IF NOT EXISTS stock_news (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  symbol TEXT NOT NULL,
  market TEXT NOT NULL CHECK (market IN ('bist', 'us')),
  title TEXT NOT NULL,
  source TEXT,
  url TEXT,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stock_news_symbol ON stock_news (symbol, market);

-- Kongre işlemleri önbelleği
CREATE TABLE IF NOT EXISTS congress_trades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id TEXT,
  representative TEXT NOT NULL,
  party TEXT,
  symbol TEXT NOT NULL,
  transaction_type TEXT NOT NULL,
  amount TEXT,
  trade_date DATE,
  disclosure_date DATE,
  raw_data JSONB,
  synced_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE congress_trades DROP CONSTRAINT IF EXISTS congress_trades_external_id_key;
ALTER TABLE congress_trades
  ADD CONSTRAINT congress_trades_external_id_key UNIQUE (external_id);

CREATE INDEX IF NOT EXISTS idx_congress_symbol ON congress_trades (symbol);
CREATE INDEX IF NOT EXISTS idx_congress_rep ON congress_trades (representative);
CREATE INDEX IF NOT EXISTS idx_congress_party ON congress_trades (party);

-- Favoriler (cihaz bazlı) — tüm kolonlar CREATE TABLE içinde
DROP TABLE IF EXISTS favorites CASCADE;

CREATE TABLE favorites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id TEXT NOT NULL,
  symbol TEXT NOT NULL,
  market TEXT NOT NULL CHECK (market IN ('bist', 'us')),
  company_name TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE favorites
  ADD CONSTRAINT favorites_device_id_symbol_market_key UNIQUE (device_id, symbol, market);

CREATE INDEX idx_favorites_device ON favorites (device_id);

-- Push bildirim tokenları — tüm kolonlar CREATE TABLE içinde
DROP TABLE IF EXISTS push_tokens CASCADE;

CREATE TABLE push_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id TEXT NOT NULL,
  expo_push_token TEXT NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE push_tokens
  ADD CONSTRAINT push_tokens_device_id_key UNIQUE (device_id);

-- RLS
ALTER TABLE daily_analysis ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_news ENABLE ROW LEVEL SECURITY;
ALTER TABLE congress_trades ENABLE ROW LEVEL SECURITY;
ALTER TABLE favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "daily_analysis_read" ON daily_analysis;
CREATE POLICY "daily_analysis_read" ON daily_analysis FOR SELECT USING (true);

DROP POLICY IF EXISTS "stock_news_read" ON stock_news;
CREATE POLICY "stock_news_read" ON stock_news FOR SELECT USING (true);

DROP POLICY IF EXISTS "congress_trades_read" ON congress_trades;
CREATE POLICY "congress_trades_read" ON congress_trades FOR SELECT USING (true);

DROP POLICY IF EXISTS "favorites_all" ON favorites;
CREATE POLICY "favorites_all" ON favorites FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "push_tokens_all" ON push_tokens;
CREATE POLICY "push_tokens_all" ON push_tokens FOR ALL USING (true) WITH CHECK (true);
