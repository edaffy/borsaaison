-- Opsiyonel: service_role kullanmıyorsanız backend yazma izinleri
-- service_role key RLS'i otomatik bypass eder; bu migration yalnızca yedek içindir.

DROP POLICY IF EXISTS "congress_trades_insert" ON congress_trades;
CREATE POLICY "congress_trades_insert" ON congress_trades
  FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "congress_trades_update" ON congress_trades;
CREATE POLICY "congress_trades_update" ON congress_trades
  FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "daily_analysis_insert" ON daily_analysis;
CREATE POLICY "daily_analysis_insert" ON daily_analysis
  FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "daily_analysis_update" ON daily_analysis;
CREATE POLICY "daily_analysis_update" ON daily_analysis
  FOR UPDATE USING (true) WITH CHECK (true);
