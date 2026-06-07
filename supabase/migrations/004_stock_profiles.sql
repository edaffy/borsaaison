CREATE TABLE IF NOT EXISTS stock_profiles (
  symbol TEXT NOT NULL,
  market TEXT NOT NULL CHECK (market IN ('bist', 'us')),
  profile JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (symbol, market)
);

CREATE INDEX IF NOT EXISTS idx_stock_news_fresh ON stock_news (symbol, market, created_at DESC);
