CREATE TABLE IF NOT EXISTS sector_picks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  market TEXT NOT NULL CHECK (market IN ('bist', 'us')),
  week_start DATE NOT NULL,
  week_label TEXT,
  picks JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE sector_picks DROP CONSTRAINT IF EXISTS sector_picks_market_week_key;
ALTER TABLE sector_picks
  ADD CONSTRAINT sector_picks_market_week_key UNIQUE (market, week_start);

CREATE INDEX IF NOT EXISTS idx_sector_picks_market_week ON sector_picks (market, week_start DESC);

ALTER TABLE sector_picks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sector_picks_read" ON sector_picks;
CREATE POLICY "sector_picks_read" ON sector_picks FOR SELECT USING (true);
