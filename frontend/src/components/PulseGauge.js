import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

export function PulseGauge({ score, label }) {
  const { colors } = useTheme();
  const pct = Math.min(100, Math.max(0, score || 0));
  const color =
    pct >= 60 ? colors.positive : pct <= 40 ? colors.negative : colors.accent;

  return (
    <View style={[styles.container, { backgroundColor: colors.card }]}>
      <Text style={[styles.title, { color: colors.textSecondary }]}>
        BIST Nabzı
      </Text>
      <View style={styles.gaugeRow}>
        <Text style={[styles.score, { color }]}>{pct}</Text>
        <View style={styles.labelCol}>
          <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
          <View style={[styles.barBg, { backgroundColor: colors.cardBorder }]}>
            <View
              style={[
                styles.barFill,
                { width: `${pct}%`, backgroundColor: color },
              ]}
            />
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  title: { fontSize: 14, marginBottom: 8 },
  gaugeRow: { flexDirection: 'row', alignItems: 'center' },
  score: { fontSize: 48, fontWeight: '700', width: 90 },
  labelCol: { flex: 1 },
  label: { fontSize: 18, fontWeight: '600', marginBottom: 8 },
  barBg: { height: 8, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
});
