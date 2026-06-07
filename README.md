# BorsaAI

Türkçe mobil borsa analiz uygulaması. BIST ve ABD piyasaları için AI destekli sinyaller, kongre hisse takibi ve favori listesi.

## Proje Yapısı

```
borsaai/
├── frontend/     # Expo React Native (com.borsaai.bist)
├── backend/      # Node.js + Express (Railway)
└── supabase/     # Veritabanı migration
```

## Kurulum

### 1. Supabase

1. [supabase.com](https://supabase.com) üzerinde proje oluşturun
2. SQL Editor'de `supabase/migrations/001_initial_schema.sql` dosyasını çalıştırın
3. URL ve anon key'i kopyalayın

### 2. Backend

```bash
cd backend
cp .env.example .env
# .env dosyasını doldurun
npm install
npm run dev
```

API: `http://localhost:3000/health`

### 3. Frontend (Expo SDK 54)

```bash
cd frontend
cp .env.example .env
# EXPO_PUBLIC_API_URL=http://YOUR_IP:3000 (fiziksel cihaz için)
npm install
npx expo start
```

Expo Go uygulamasının SDK 54 destekli sürümünü kullanın.

Android emülatör için API URL: `http://10.0.2.2:3000`

## Environment Variables

Tüm API anahtarları **yalnızca backend** `.env` dosyasında tutulur:

| Değişken | Açıklama |
|----------|----------|
| `OPENAI_API_KEY` | Haber ve piyasa analizi |
| `ALPHA_VANTAGE_API_KEY` | Hisse fiyatları |
| `SUPABASE_URL` | Veritabanı |
| `SUPABASE_ANON_KEY` | Veritabanı anahtarı |

Frontend yalnızca `EXPO_PUBLIC_API_URL` kullanır.

## Railway Deploy

1. Railway'de yeni proje → GitHub repo bağlayın
2. Root directory: `backend`
3. Environment variables ekleyin (yukarıdaki tablo)
4. Deploy sonrası URL'yi `frontend/.env` içinde `EXPO_PUBLIC_API_URL` olarak ayarlayın

`railway.json` ve `Procfile` hazır.

## Özellikler

- **Sinyaller (BIST):** BIST Nabzı, AI analiz, günün top 3 hisse, arama, eğitim
- **ABD:** S&P 500 analizi (İngilizce haberler)
- **Takip:** Favori BIST/US hisseler, canlı fiyat
- **Kongre:** House Stock Watcher API, filtreleme
- **Bildirimler:** Hafta içi 09:00 Expo push (Europe/Istanbul)
- **Tema:** Dark (varsayılan) / Light

## Cron Jobs

| Zaman | Görev |
|-------|-------|
| Pzt–Cum 09:00 | BIST + US analiz + push bildirim |
| Her gün 06:00 | Kongre verisi senkronizasyonu |

## Build (Android)

```bash
cd frontend
npx expo prebuild
npx expo run:android
```

Package: `com.borsaai.bist`

## Yasal Uyarı

Uygulama yatırım tavsiyesi vermez. Tüm analizler bilgilendirme amaçlıdır.
