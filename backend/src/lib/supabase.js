import { createClient } from '@supabase/supabase-js';
import { config } from '../config/index.js';

let client = null;

export function getSupabase() {
  if (!client && config.supabaseUrl) {
    const key = config.supabaseServiceRoleKey || config.supabaseAnonKey;
    if (!key) return null;

    if (!config.supabaseServiceRoleKey) {
      console.warn(
        '[supabase] SUPABASE_SERVICE_ROLE_KEY tanımlı değil; RLS yazma hataları oluşabilir'
      );
    }

    client = createClient(config.supabaseUrl, key, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }
  return client;
}
