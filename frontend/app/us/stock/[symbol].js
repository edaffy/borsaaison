import React, { useState, useEffect } from 'react';
import {
  View,
  ScrollView,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../src/theme/ThemeContext';
import { api } from '../../../src/services/api';
import { useFavorites } from '../../../src/hooks/useFavorites';
import { PriceChart } from '../../../src/components/PriceChart';
import { NewsItem } from '../../../src/components/NewsItem';
import { LegalFooter } from '../../../src/components/LegalFooter';

function formatEmployees(n) {
  if (!n) return '-';
  return n.toLocaleString('tr-TR');
}

export default function USStockDetail() {
  const { symbol } = useLocalSearchParams();
  const { colors } = useTheme();
  const { isFavorite, toggleFavorite } = useFavorites();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.us.stock(symbol).then(setData).finally(() => setLoading(false));
  }, [symbol]);

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.accent} />
        <Text style={{ color: colors.textSecondary, marginTop: 12 }}>Yükleniyor...</Text>
      </View>
    );
  }

  if (!data) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.text }}>Veri yüklenemedi</Text>
      </View>
    );
  }

  const fav = isFavorite(symbol, 'us');
  const change = data.quote?.changePercent ?? 0;
  const isUp = change >= 0;
  const f = data.fundamentals || {};

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.scroll}
    >
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.symbol, { color: colors.text }]}>{data.symbol}</Text>
          <Text style={{ color: colors.textSecondary }}>{data.name}</Text>
        </View>
        <TouchableOpacity onPress={() => toggleFavorite(symbol, 'us', data.name)}>
          <Ionicons
            name={fav ? 'star' : 'star-outline'}
            size={28}
            color={colors.accent}
          />
        </TouchableOpacity>
      </View>

      <View style={styles.priceRow}>
        <View>
          <Text style={[styles.price, { color: colors.text }]}>
            ${data.quote?.price?.toFixed(2)} {data.quote?.currency || 'USD'}
          </Text>
          {data.quote?.volume ? (
            <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 4 }}>
              Hacim: {Number(data.quote.volume).toLocaleString('tr-TR')}
            </Text>
          ) : null}
        </View>
        <Text style={{ color: isUp ? colors.positive : colors.negative, fontWeight: '600' }}>
          {isUp ? '+' : ''}{change.toFixed(2)}%
        </Text>
      </View>

      <PriceChart data={data.chart} />

      <Text style={[styles.section, { color: colors.text }]}>Şirket Profili</Text>
      <View style={[styles.descCard, { backgroundColor: colors.card }]}>
        <Text style={[styles.descText, { color: colors.textSecondary }]}>
          {data.profile?.description || `${data.name} (${data.symbol}) ABD borsalarında işlem gören bir şirkettir.`}
        </Text>
      </View>

      {data.recommendation?.analysis ? (
        <>
          <Text style={[styles.section, { color: colors.text }]}>Günün Analizi</Text>
          <View style={[styles.recCard, { backgroundColor: colors.card, borderColor: colors.accent }]}>
            <Text style={[styles.recRank, { color: colors.accent }]}>
              #{data.recommendation.rank} Önerilen Hisse
            </Text>
            <Text style={[styles.descText, { color: colors.textSecondary }]}>
              {data.recommendation.analysis}
            </Text>
          </View>
        </>
      ) : null}

      <Text style={[styles.section, { color: colors.text }]}>Temel Bilgiler</Text>
      <View style={[styles.infoCard, { backgroundColor: colors.card }]}>
        <InfoRow label="Sektör" value={f.sector} colors={colors} />
        <InfoRow label="Endüstri" value={f.industry} colors={colors} />
        <InfoRow label="Borsa" value={f.market} colors={colors} />
        <InfoRow label="Ülke" value={f.country} colors={colors} />
        <InfoRow label="Çalışan Sayısı" value={formatEmployees(f.employees)} colors={colors} />
        <InfoRow label="Kuruluş Yılı" value={f.foundedYear} colors={colors} />
        <InfoRow label="Piyasa Değeri" value={f.marketCap} colors={colors} />
        <InfoRow label="F/K Oranı" value={f.peRatio} colors={colors} />
        <InfoRow label="Temettü Verimi" value={f.dividendYield} colors={colors} />
        <InfoRow label="Hisse Başına Kazanç" value={f.eps} colors={colors} />
        <InfoRow label="Beta" value={f.beta} colors={colors} />
        <InfoRow label="52 Hafta En Yüksek" value={f.fiftyTwoWeekHigh ? `$${f.fiftyTwoWeekHigh}` : null} colors={colors} />
        <InfoRow label="52 Hafta En Düşük" value={f.fiftyTwoWeekLow ? `$${f.fiftyTwoWeekLow}` : null} colors={colors} />
        <InfoRow label="Para Birimi" value={f.currency || data.quote?.currency} colors={colors} />
      </View>

      <Text style={[styles.section, { color: colors.text }]}>İlgili Haberler</Text>
      {(data.news || []).length === 0 ? (
        <Text style={{ color: colors.textSecondary, marginBottom: 16 }}>
          Bu hisse için haber bulunamadı.
        </Text>
      ) : (
        (data.news || []).map((n, i) => (
          <NewsItem key={i} item={n} />
        ))
      )}

      <LegalFooter />
    </ScrollView>
  );
}

function InfoRow({ label, value, colors }) {
  return (
    <View style={styles.infoRow}>
      <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: colors.text }]} numberOfLines={2}>
        {value || '-'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scroll: { padding: 20, paddingBottom: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  symbol: { fontSize: 28, fontWeight: '700' },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 },
  price: { fontSize: 22, fontWeight: '600' },
  section: { fontSize: 18, fontWeight: '700', marginBottom: 12, marginTop: 8 },
  descCard: { borderRadius: 12, padding: 14, marginBottom: 16 },
  descText: { fontSize: 14, lineHeight: 22 },
  recCard: { borderRadius: 12, padding: 14, marginBottom: 16, borderLeftWidth: 3 },
  recRank: { fontSize: 13, fontWeight: '700', marginBottom: 6 },
  infoCard: { borderRadius: 12, padding: 14, marginBottom: 20 },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    gap: 12,
  },
  infoLabel: { flex: 1, fontSize: 14 },
  infoValue: { flex: 1, fontWeight: '600', textAlign: 'right', fontSize: 14 },
});
