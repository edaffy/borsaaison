import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '../theme/ThemeContext';

export function StockCard({
  stock,
  market,
  rank,
  isFavorite,
  onToggleFavorite,
}) {
  const { colors } = useTheme();
  const router = useRouter();
  const isPositive = stock.sentiment === 'positive';

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
      <View style={styles.header}>
        <View style={styles.rankBadge}>
          <Text style={[styles.rankText, { color: colors.accent }]}>#{rank}</Text>
        </View>
        <View style={styles.info}>
          <Text style={[styles.symbol, { color: colors.text }]}>{stock.symbol}</Text>
          <Text style={[styles.name, { color: colors.textSecondary }]} numberOfLines={1}>
            {stock.name}
          </Text>
        </View>
        <TouchableOpacity onPress={() => onToggleFavorite(stock.symbol, market, stock.name)}>
          <Ionicons
            name={isFavorite ? 'star' : 'star-outline'}
            size={24}
            color={isFavorite ? colors.accent : colors.textSecondary}
          />
        </TouchableOpacity>
      </View>

      <View
        style={[
          styles.badge,
          { backgroundColor: isPositive ? colors.positive + '22' : colors.negative + '22' },
        ]}
      >
        <Text style={{ color: isPositive ? colors.positive : colors.negative, fontWeight: '600' }}>
          {isPositive ? 'Olumlu' : 'Olumsuz'}
        </Text>
      </View>

      <Text style={[styles.analysis, { color: colors.textSecondary }]}>
        {stock.analysis}
      </Text>

      <TouchableOpacity
        style={[styles.detailBtn, { borderColor: colors.accent }]}
        onPress={() =>
          router.push(`/${market === 'bist' ? 'bist' : 'us'}/stock/${stock.symbol}`)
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
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  rankBadge: { marginRight: 12 },
  rankText: { fontSize: 20, fontWeight: '700' },
  info: { flex: 1 },
  symbol: { fontSize: 18, fontWeight: '700' },
  name: { fontSize: 13 },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginBottom: 8,
  },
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
