import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';

export function SectorPickCard({ pick, market, isFavorite, onToggleFavorite }) {
  const { colors } = useTheme();
  const router = useRouter();
  const change = pick.changePercent ?? 0;
  const isUp = change >= 0;

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
      <View style={styles.sectorRow}>
        <Text style={[styles.sector, { color: colors.accent }]}>{pick.sectorLabel}</Text>
        <TouchableOpacity onPress={() => onToggleFavorite(pick.symbol, market, pick.name)}>
          <Ionicons
            name={isFavorite ? 'star' : 'star-outline'}
            size={22}
            color={isFavorite ? colors.accent : colors.textSecondary}
          />
        </TouchableOpacity>
      </View>

      <Text style={[styles.symbol, { color: colors.text }]}>{pick.symbol}</Text>
      <Text style={{ color: colors.textSecondary, marginBottom: 8 }}>{pick.name}</Text>

      {pick.price != null ? (
        <View style={styles.priceRow}>
          <Text style={[styles.price, { color: colors.text }]}>
            {pick.price?.toFixed(2)} {pick.currency}
          </Text>
          <Text style={{ color: isUp ? colors.positive : colors.negative, fontWeight: '600' }}>
            {isUp ? '+' : ''}{change.toFixed(2)}%
          </Text>
        </View>
      ) : null}

      <Text style={[styles.analysis, { color: colors.textSecondary }]}>{pick.analysis}</Text>

      <TouchableOpacity
        style={[styles.detailBtn, { borderColor: colors.accent }]}
        onPress={() =>
          router.push(`/${market === 'bist' ? 'bist' : 'us'}/stock/${pick.symbol}`)
        }
      >
        <Text style={{ color: colors.accent, fontWeight: '600' }}>Detay</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.accent} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
  },
  sectorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sector: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  symbol: { fontSize: 18, fontWeight: '700' },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  price: { fontSize: 16, fontWeight: '600' },
  analysis: { fontSize: 14, lineHeight: 20, marginBottom: 12 },
  detailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
});
