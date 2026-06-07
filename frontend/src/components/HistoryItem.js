import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

function formatDate(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(`${dateStr}T12:00:00Z`);
  return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function HistoryItem({ item, market }) {
  const { colors } = useTheme();
  const currency = item.currency || (market === 'bist' ? 'TRY' : 'USD');
  const symbol = market === 'bist' ? '₺' : '$';
  const isGain = item.isGain;
  const hasChange = item.changeAmount != null && item.currentPrice != null;

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.symbol, { color: colors.text }]}>
            {item.symbol}
            {item.rank ? `  #${item.rank}` : ''}
          </Text>
          <Text style={{ color: colors.textSecondary }}>{item.name}</Text>
        </View>
        <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
          {formatDate(item.analysisDate)}
        </Text>
      </View>

      <View style={styles.row}>
        <Text style={{ color: colors.textSecondary }}>Öneri fiyatı</Text>
        <Text style={{ color: colors.text, fontWeight: '600' }}>
          {symbol}{item.priceAtPick?.toFixed(2)} {currency}
        </Text>
      </View>

      <View style={styles.row}>
        <Text style={{ color: colors.textSecondary }}>Güncel fiyat</Text>
        <Text style={{ color: colors.text, fontWeight: '600' }}>
          {item.currentPrice != null
            ? `${symbol}${item.currentPrice.toFixed(2)} ${currency}`
            : '—'}
        </Text>
      </View>

      {hasChange ? (
        <View
          style={[
            styles.changeBox,
            {
              backgroundColor: isGain ? colors.positive + '18' : colors.negative + '18',
            },
          ]}
        >
          <Text
            style={{
              color: isGain ? colors.positive : colors.negative,
              fontWeight: '700',
              fontSize: 15,
            }}
          >
            {isGain ? '▲ Kazanç' : '▼ Kayıp'}: {isGain ? '+' : ''}
            {item.changePercent?.toFixed(2)}% ({isGain ? '+' : ''}
            {item.changeAmount?.toFixed(2)} {currency})
          </Text>
        </View>
      ) : (
        <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 8 }}>
          Güncel fiyat hesaplanamadı
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 8,
  },
  symbol: { fontSize: 17, fontWeight: '700' },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  changeBox: {
    marginTop: 10,
    padding: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
});
