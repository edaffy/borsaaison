import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

export function CongressTradeCard({ trade, showMember = false }) {
  const { colors } = useTheme();
  const isBuy = trade.transactionType === 'buy';

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
      <View style={styles.row}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
          {trade.representative}
        </Text>
        <View
          style={[
            styles.typeBadge,
            { backgroundColor: isBuy ? colors.positive + '22' : colors.negative + '22' },
          ]}
        >
          <Text style={{ color: isBuy ? colors.positive : colors.negative, fontWeight: '600', fontSize: 12 }}>
            {isBuy ? 'Alış' : trade.transactionType === 'sell' ? 'Satış' : 'Diğer'}
          </Text>
        </View>
      </View>
      <View style={styles.details}>
        <Text style={[styles.symbol, { color: colors.accent }]}>{trade.symbol}</Text>
        {trade.party ? (
          <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{trade.party}</Text>
        ) : null}
      </View>
      {showMember ? (
        <Text style={{ color: colors.textSecondary, fontSize: 12, marginBottom: 6 }}>
          İşlem tarihi: {trade.tradeDate || trade.disclosureDate || '-'}
        </Text>
      ) : null}
      <View style={styles.footer}>
        <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
          Tutar: {trade.amount || 'Belirtilmemiş'}
        </Text>
        <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
          {showMember ? (trade.disclosureDate || '-') : (trade.tradeDate || trade.disclosureDate || '-')}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  name: { fontSize: 15, fontWeight: '600', flex: 1, marginRight: 8 },
  typeBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  details: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  symbol: { fontSize: 18, fontWeight: '700' },
  footer: { flexDirection: 'row', justifyContent: 'space-between' },
});
