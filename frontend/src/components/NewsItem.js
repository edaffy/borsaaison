import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';

function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleString('tr-TR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function NewsItem({ item }) {
  const { colors } = useTheme();

  return (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
      onPress={() => item.url && Linking.openURL(item.url)}
    >
      <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
        {item.title}
      </Text>
      <View style={styles.meta}>
        <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
          {item.source}
        </Text>
        <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
          {formatDate(item.publishedAt)}
        </Text>
      </View>
      <View style={styles.link}>
        <Text style={{ color: colors.accent, fontSize: 13 }}>Habere Git</Text>
        <Ionicons name="open-outline" size={14} color={colors.accent} />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
  },
  title: { fontSize: 15, fontWeight: '600', marginBottom: 8 },
  meta: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
