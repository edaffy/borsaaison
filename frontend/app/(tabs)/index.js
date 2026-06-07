import React, { useState, useCallback } from 'react';
import {
  View,
  ScrollView,
  Text,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/theme/ThemeContext';
import { api } from '../../src/services/api';
import { useFavorites } from '../../src/hooks/useFavorites';
import { PulseGauge } from '../../src/components/PulseGauge';
import { StockCard } from '../../src/components/StockCard';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { LegalFooter } from '../../src/components/LegalFooter';
import { NewsItem } from '../../src/components/NewsItem';
import { SectorPickCard } from '../../src/components/SectorPickCard';

export default function SignalsScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { isFavorite, toggleFavorite } = useFavorites();
  const [pulse, setPulse] = useState(null);
  const [stocks, setStocks] = useState([]);
  const [cautionStocks, setCautionStocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [marketNews, setMarketNews] = useState([]);
  const [sectorPicks, setSectorPicks] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [p, s, sectors] = await Promise.all([
        api.bist.pulse(),
        api.bist.topStocks(),
        api.bist.sectorPicks(),
      ]);
      setPulse(p);
      setStocks(s.stocks || []);
      setCautionStocks(s.cautionStocks || []);
      setSectorPicks(sectors);
      setMarketNews(p.marketNews || s.marketNews || []);
    } catch (err) {
      console.warn(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const onShowToday = async () => {
    setAnalyzing(true);
    try {
      await load();
    } finally {
      setAnalyzing(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
            tintColor={colors.accent}
          />
        }
      >
        <ScreenHeader title="BorsaAI" subtitle="BIST Sinyalleri" />

        {pulse?.available === false && stocks.length === 0 ? (
          <Text style={[styles.emptyMsg, { color: colors.textSecondary }]}>
            {pulse.message}
          </Text>
        ) : null}

        {pulse?.isStale ? (
          <Text style={[styles.staleMsg, { color: colors.textSecondary }]}>
            Son analiz: {pulse.staleDate} (bugünkü analiz henüz yayınlanmadı)
          </Text>
        ) : null}

        {pulse?.available !== false && pulse?.score != null ? (
          <PulseGauge score={pulse.score} label={pulse.label} />
        ) : null}

        {pulse?.summary ? (
          <Text style={[styles.summary, { color: colors.textSecondary }]}>
            {pulse.summary}
          </Text>
        ) : null}

        {pulse?.meta ? (
          <View style={styles.pulseMetaBox}>
            <Text style={[styles.pulseMeta, { color: colors.textSecondary }]}>
              {pulse.meta.indexName || 'Endeks'}: {pulse.meta.indexChange > 0 ? '+' : ''}
              {pulse.meta.indexChange ?? 0}%
            </Text>
            <Text style={[styles.pulseMeta, { color: colors.textSecondary }]}>
              Yükselen {pulse.meta.bullishCount ?? 0} / Düşen {pulse.meta.bearishCount ?? 0}
              {' '}(%{Math.round((pulse.meta.breadth ?? 0) * 100)} yükselişte)
            </Text>
            <Text style={[styles.pulseMeta, { color: colors.textSecondary }]}>
              Hacim oranı: {pulse.meta.volumeRatio ?? 1}x
              {' · '}Haber %40 + Teknik %60
            </Text>
          </View>
        ) : null}

        <TouchableOpacity
          style={[styles.analyzeBtn, { backgroundColor: colors.accent }]}
          onPress={onShowToday}
          disabled={analyzing}
        >
          {analyzing ? (
            <ActivityIndicator color="#0d1b2a" />
          ) : (
            <>
              <Ionicons name="calendar-outline" size={20} color="#0d1b2a" />
              <Text style={styles.analyzeText}>Günün Analizini Gör</Text>
            </>
          )}
        </TouchableOpacity>

        <View style={styles.quickLinks}>
          <TouchableOpacity
            style={[styles.linkBtn, { backgroundColor: colors.card }]}
            onPress={() => router.push('/bist/search')}
          >
            <Ionicons name="search" size={20} color={colors.accent} />
            <Text style={{ color: colors.text }}>Hisse Ara</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.linkBtn, { backgroundColor: colors.card }]}
            onPress={() => router.push('/history')}
          >
            <Ionicons name="time-outline" size={20} color={colors.accent} />
            <Text style={{ color: colors.text }}>Analiz Geçmişi</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.linkBtn, { backgroundColor: colors.card }]}
            onPress={() => router.push('/bist/education')}
          >
            <Ionicons name="school" size={20} color={colors.accent} />
            <Text style={{ color: colors.text }}>Eğitim</Text>
          </TouchableOpacity>
        </View>

        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Günün En İyi 3 Hissesi
        </Text>

        {stocks.length === 0 ? (
          <Text style={[styles.emptyMsg, { color: colors.textSecondary }]}>
            Bugün için pozitif sinyalli önerilen hisse bulunamadı.
          </Text>
        ) : (
          stocks.map((stock, i) => (
            <StockCard
              key={stock.symbol}
              stock={stock}
              market="bist"
              rank={stock.rank || i + 1}
              isFavorite={isFavorite(stock.symbol, 'bist')}
              onToggleFavorite={toggleFavorite}
            />
          ))
        )}

        {sectorPicks?.picks?.length > 0 ? (
          <>
            <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 8 }]}>
              Sektör Önerileri
            </Text>
            <Text style={[styles.sectionHint, { color: colors.textSecondary }]}>
              Hafta: {sectorPicks.weekLabel}
            </Text>
            {sectorPicks.picks.map((pick) => (
              <SectorPickCard
                key={pick.sector}
                pick={pick}
                market="bist"
                isFavorite={isFavorite(pick.symbol, 'bist')}
                onToggleFavorite={toggleFavorite}
              />
            ))}
          </>
        ) : null}

        {cautionStocks.length > 0 ? (
          <>
            <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 8 }]}>
              Dikkat Edilecekler
            </Text>
            <Text style={[styles.sectionHint, { color: colors.textSecondary }]}>
              Olumsuz sinyal alan hisseler — öneri listesinde değil
            </Text>
            {cautionStocks.map((stock, i) => (
              <StockCard
                key={`caution-${stock.symbol}`}
                stock={stock}
                market="bist"
                rank={stock.rank || i + 1}
                isFavorite={isFavorite(stock.symbol, 'bist')}
                onToggleFavorite={toggleFavorite}
              />
            ))}
          </>
        ) : null}

        {marketNews.length > 0 ? (
          <>
            <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 8 }]}>
              Genel BIST Piyasa Haberleri
            </Text>
            {marketNews.map((n, i) => (
              <NewsItem key={i} item={n} />
            ))}
          </>
        ) : null}

        <LegalFooter />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scroll: { padding: 20 },
  emptyMsg: { fontSize: 14, lineHeight: 20, marginBottom: 16, textAlign: 'center' },
  staleMsg: { fontSize: 12, lineHeight: 18, marginBottom: 12, textAlign: 'center', fontStyle: 'italic' },
  summary: { fontSize: 14, lineHeight: 20, marginBottom: 8 },
  pulseMetaBox: { marginBottom: 16, gap: 4 },
  pulseMeta: { fontSize: 12, lineHeight: 18, fontStyle: 'italic' },
  analyzeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 16,
    borderRadius: 14,
    marginBottom: 16,
  },
  analyzeText: { color: '#0d1b2a', fontSize: 16, fontWeight: '700' },
  quickLinks: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 24 },
  linkBtn: {
    flexGrow: 1,
    flexBasis: '30%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: 12,
    borderRadius: 12,
  },
  sectionTitle: { fontSize: 18, fontWeight: '700', marginBottom: 12 },
  sectionHint: { fontSize: 12, lineHeight: 18, marginBottom: 12, marginTop: -6 },
});
