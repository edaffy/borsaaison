import React, { useState, useCallback, useMemo } from 'react';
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
import { useDeviceId } from '../../src/hooks/useDeviceId';
import { WatchlistItem } from '../../src/components/WatchlistItem';
import { ScreenHeader } from '../../src/components/ScreenHeader';

const TABS = [
  { id: 'bist', label: 'BIST' },
  { id: 'us', label: 'ABD' },
];

export default function WatchlistScreen() {
  const { colors } = useTheme();
  const deviceId = useDeviceId();
  const [activeTab, setActiveTab] = useState('bist');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!deviceId) return;
    try {
      const { items: data } = await api.watchlist.get(deviceId);
      setItems(data || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [deviceId]);

  React.useEffect(() => {
    if (deviceId) load();
  }, [deviceId, load]);

  const filteredItems = useMemo(
    () => items.filter((item) => item.market === activeTab),
    [items, activeTab]
  );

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
        <ScreenHeader
          title="Takip Listesi"
          subtitle="Favori hisselerinizi piyasa bazında görüntüleyin"
        />

        <View style={[styles.tabRow, { backgroundColor: colors.card }]}>
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[
                  styles.tabBtn,
                  active && { backgroundColor: colors.accent },
                ]}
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
        ) : filteredItems.length === 0 ? (
          <View style={[styles.empty, { backgroundColor: colors.card }]}>
            <Text style={{ color: colors.textSecondary, textAlign: 'center' }}>
              {activeTab === 'bist'
                ? 'BIST takip listeniz boş.\nSinyaller sekmesinden yıldız ikonuna basarak ekleyin.'
                : 'ABD takip listeniz boş.\nABD sekmesinden yıldız ikonuna basarak ekleyin.'}
            </Text>
          </View>
        ) : (
          filteredItems.map((item) => (
            <WatchlistItem key={`${item.market}-${item.symbol}`} item={item} />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 20 },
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
