ALTER TABLE daily_analysis ADD COLUMN IF NOT EXISTS caution_stocks JSONB DEFAULT '[]';
