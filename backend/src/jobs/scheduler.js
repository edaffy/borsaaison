import cron from 'node-cron';

import { getTodayAnalysis, runDailyAnalysis } from '../services/analysis.js';

import { syncCongressToDb } from '../services/congress.js';

import { sendDailyAnalysisNotifications } from '../services/notifications.js';
import { runWeeklySectorPicks, seedMissingSectorPicks } from '../services/sectorPicks.js';
import { purgeOldAnalysisRecords } from '../services/analysisHistory.js';



let bistRunning = false;

let usRunning = false;



async function runBistMorningJob() {

  if (bistRunning) return;

  bistRunning = true;



  console.log('[cron] BIST sabah analizi başlatıldı (Europe/Istanbul):', new Date().toISOString());



  try {

    await runDailyAnalysis('bist');

    await sendDailyAnalysisNotifications('bist');

    console.log('[cron] BIST analizi tamamlandı');

  } catch (err) {

    console.error('[cron] BIST hata:', err.message);

  } finally {

    bistRunning = false;

  }

}



async function runUsMorningJob() {

  if (usRunning) return;

  usRunning = true;



  console.log('[cron] ABD sabah analizi başlatıldı (America/New_York):', new Date().toISOString());



  try {

    await runDailyAnalysis('us');

    await sendDailyAnalysisNotifications('us');

    console.log('[cron] ABD analizi tamamlandı');

  } catch (err) {

    console.error('[cron] ABD hata:', err.message);

  } finally {

    usRunning = false;

  }

}



async function runCongressSync() {

  console.log('[cron] Kongre verisi senkronize ediliyor');

  try {

    await syncCongressToDb();

  } catch (err) {

    console.error('[cron] Kongre sync hatası:', err.message);

  }

}



export function startScheduler() {

  // BIST: hafta içi 09:00 Europe/Istanbul

  cron.schedule('0 9 * * 1-5', runBistMorningJob, {

    timezone: 'Europe/Istanbul',

  });



  // ABD: hafta içi 09:00 America/New_York

  cron.schedule('0 9 * * 1-5', runUsMorningJob, {

    timezone: 'America/New_York',

  });



  // Kongre verisi günlük 06:00 Istanbul

  cron.schedule('0 6 * * *', runCongressSync, {

    timezone: 'Europe/Istanbul',

  });



  cron.schedule('0 9 * * 1', () => runWeeklySectorPicks('bist'), {
    timezone: 'Europe/Istanbul',
  });

  cron.schedule('0 9 * * 1', () => runWeeklySectorPicks('us'), {
    timezone: 'America/New_York',
  });

  cron.schedule('0 3 * * *', purgeOldAnalysisRecords, {
    timezone: 'Europe/Istanbul',
  });

  runCongressSync();
  purgeOldAnalysisRecords();
  seedMissingAnalyses();
  seedMissingSectorPicks();

  console.log('[cron] Zamanlayıcı aktif (BIST: Europe/Istanbul 09:00, ABD: America/New_York 09:00)');
}

async function seedMissingAnalyses() {
  for (const market of ['bist', 'us']) {
    try {
      const existing = await getTodayAnalysis(market);
      if (existing?.topStocks?.length) continue;

      console.log(`[seed] Bugünkü ${market.toUpperCase()} analizi eksik, oluşturuluyor...`);
      await runDailyAnalysis(market);
    } catch (err) {
      console.error(`[seed] ${market} analiz hatası:`, err.message);
    }
  }
}

