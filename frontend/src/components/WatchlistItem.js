import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '../theme/ThemeContext';

export function WatchlistItem({ item }) {
  const { colors } = useTheme();
  const router = useRouter();
  const quote = item.quote;
  const change = quote?.changePercent ?? 0;
  const isUp = change >= 0;

  return (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
      onPress={() =>
        router.push(`/${item.market === 'bist' ? 'bist' : 'us'}/stock/${item.symbol}`)
      }
    >
      <View style={styles.left}>
        <Text style={[styles.symbol, { color: colors.text }]}>{item.symbol}</Text>
        <Text style={{ color: colors.textSecondary, fontSize: 12 }} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={{ color: colors.accent, fontSize: 11, marginTop: 2 }}>
          {item.market === 'bist' ? 'BIST' : 'ABD'}
        </Text>
      </View>
      <View style={styles.right}>
        <Text style={[styles.price, { color: colors.text }]}>
          {quote?.price?.toFixed(2) ?? '—'}{' '}
          <Text style={{ fontSize: 12, color: colors.textSecondary }}>
            {quote?.currency || ''}
          </Text>
        </Text>
        <Text style={{ color: isUp ? colors.positive : colors.negative, fontWeight: '600' }}>
          {isUp ? '+' : ''}
          {change.toFixed(2)}%
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
  },
  left: { flex: 1 },
  symbol: { fontSize: 17, fontWeight: '700' },
  right: { alignItems: 'flex-end' },
  price: { fontSize: 16, fontWeight: '600' },
});
