import 'dotenv/config';

const required = ['OPENAI_API_KEY', 'ALPHA_VANTAGE_API_KEY', 'SUPABASE_URL', 'SUPABASE_ANON_KEY'];

for (const key of required) {
  if (!process.env[key]) {
    console.warn(`[config] Uyarı: ${key} tanımlı değil`);
  }
}

export const config = {
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  openaiApiKey: process.env.OPENAI_API_KEY,
  alphaVantageApiKey: process.env.ALPHA_VANTAGE_API_KEY,
  supabaseUrl: process.env.SUPABASE_URL,
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY,
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  quiverApiKey: process.env.QUIVER_API_KEY || '',
  cronTz: process.env.CRON_TZ || 'Europe/Istanbul',
};
