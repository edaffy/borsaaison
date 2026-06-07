import { getSupabase } from '../lib/supabase.js';

export async function registerPushToken(deviceId, expoPushToken) {
  const supabase = getSupabase();
  if (!supabase) return { ok: false };

  const { error } = await supabase.from('push_tokens').upsert(
    {
      device_id: deviceId,
      expo_push_token: expoPushToken,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'device_id' }
  );

  return { ok: !error, error: error?.message };
}

const MARKET_MESSAGES = {
  bist: {
    title: 'BorsaAI — BIST',
    body: 'Günlük BIST analizi hazır! Günün en iyi 3 hissesini inceleyin.',
    screen: 'signals',
  },
  us: {
    title: 'BorsaAI — ABD',
    body: 'Günlük ABD piyasa analizi hazır! Günün en iyi 3 hissesini inceleyin.',
    screen: 'us',
  },
};

export async function sendDailyAnalysisNotifications(market = 'bist') {
  const supabase = getSupabase();
  if (!supabase) return;

  const { data: tokens } = await supabase.from('push_tokens').select('expo_push_token');

  if (!tokens?.length) return;

  const msg = MARKET_MESSAGES[market] || MARKET_MESSAGES.bist;

  const messages = tokens.map((t) => ({
    to: t.expo_push_token,
    sound: 'default',
    title: msg.title,
    body: msg.body,
    data: { screen: msg.screen },
  }));

  const chunks = [];
  for (let i = 0; i < messages.length; i += 100) {
    chunks.push(messages.slice(i, i + 100));
  }

  for (const chunk of chunks) {
    try {
      await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(chunk),
      });
    } catch (err) {
      console.error('[notifications] Push hatası:', err.message);
    }
  }
}
