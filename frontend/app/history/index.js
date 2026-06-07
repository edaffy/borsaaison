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
import { useTheme } from '../../src/theme/ThemeContext';
import { api } from '../../src/services/api';
import { HistoryItem } from '../../src/components/HistoryItem';

const TABS = [
  { id: 'bist', label: 'BIST' },
  { id: 'us', label: 'ABD' },
];

export default function AnalysisHistoryScreen() {
  const { colors } = useTheme();
  const [activeTab, setActiveTab] = useState('bist');
  const [items, setItems] = useState([]);
  const [historyDays, setHistoryDays] = useState(30);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data =
        activeTab === 'bist' ? await api.bist.history() : await api.us.history();
      setItems(data.items || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeTab]);

  React.useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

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
        <Text style={[styles.title, { color: colors.text }]}>Analiz Geçmişi</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Son {historyDays} günlük önerilen hisseler ve performans karşılaştırması
        </Text>

        <View style={[styles.tabRow, { backgroundColor: colors.card }]}>
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[styles.tabBtn, active && { backgroundColor: colors.accent }]}
                onPress={() => setActiveTab(tab.id)}
              >
                <Text
                  style={[
                    styles.tabText,
                    { color: active ? '#0d1b2a' : colors.textSecondary },
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {loading ? (
          <ActivityIndicator color={colors.accent} style={{ marginTop: 40 }} />
        ) : items.length === 0 ? (
          <View style={[styles.empty, { backgroundColor: colors.card }]}>
            <Text style={{ color: colors.textSecondary, textAlign: 'center' }}>
              Henüz kayıtlı analiz geçmişi yok.
            </Text>
          </View>
        ) : (
          items.map((item, i) => (
            <HistoryItem
              key={`${item.analysisDate}-${item.symbol}-${i}`}
              item={item}
              market={activeTab}
            />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 20 },
  title: { fontSize: 24, fontWeight: '700', marginBottom: 6 },
  subtitle: { fontSize: 14, lineHeight: 20, marginBottom: 20 },
  tabRow: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
    marginBottom: 20,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  tabText: { fontSize: 14, fontWeight: '700' },
  empty: { borderRadius: 16, padding: 32 },
});
