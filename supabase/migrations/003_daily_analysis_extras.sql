ALTER TABLE daily_analysis ADD COLUMN IF NOT EXISTS pulse_meta JSONB;
ALTER TABLE daily_analysis ADD COLUMN IF NOT EXISTS market_news JSONB DEFAULT '[]';
