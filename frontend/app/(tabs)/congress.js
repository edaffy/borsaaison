import React, { useState, useCallback } from 'react';
import {
  View,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../src/theme/ThemeContext';
import { api } from '../../src/services/api';
import { CongressTradeCard } from '../../src/components/CongressTradeCard';
import { ScreenHeader } from '../../src/components/ScreenHeader';

const TABS = [
  { id: 'members', label: 'Kongre Üyeleri' },
  { id: 'trump', label: 'Trump' },
  { id: 'recent', label: 'Son İşlemler' },
];

export default function CongressScreen() {
  const { colors } = useTheme();
  const [activeTab, setActiveTab] = useState('members');
  const [trades, setTrades] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [member, setMember] = useState('');
  const [symbol, setSymbol] = useState('');
  const [party, setParty] = useState('');
  const [dataSource, setDataSource] = useState(null);
  const [isMock, setIsMock] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.congress.trades({
        tab: activeTab,
        member: activeTab === 'members' ? member || undefined : undefined,
        symbol: activeTab === 'members' ? symbol || undefined : undefined,
        party: activeTab === 'members' ? party || undefined : undefined,
      });
      setTrades(res.trades || []);
      setDataSource(res.source || null);
      setIsMock(Boolean(res.isMock));
    } catch {
      setTrades([]);
      setDataSource('error');
      setIsMock(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeTab, member, symbol, party]);

  React.useEffect(() => {
    setLoading(true);
    const t = setTimeout(load, activeTab === 'members' ? 400 : 0);
    return () => clearTimeout(t);
  }, [load, activeTab]);

  const inputStyle = [
    styles.input,
    { backgroundColor: colors.input, color: colors.text, borderColor: colors.cardBorder },
  ];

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
          title="Kongre Takibi"
          subtitle="ABD Kongre üyelerinin hisse işlemleri"
        />

        <View style={styles.tabRow}>
          {TABS.map((tab) => (
            <TouchableOpacity
              key={tab.id}
              style={[
                styles.tab,
                {
                  backgroundColor: activeTab === tab.id ? colors.accent : colors.card,
                  borderColor: colors.cardBorder,
                },
              ]}
              onPress={() => setActiveTab(tab.id)}
            >
              <Text
                style={{
                  color: activeTab === tab.id ? '#0d1b2a' : colors.text,
                  fontWeight: '600',
                  fontSize: 12,
                }}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {isMock ? (
          <View style={[styles.banner, { backgroundColor: colors.card, borderColor: colors.accent }]}>
            <Text style={{ color: colors.textSecondary, fontSize: 12, textAlign: 'center' }}>
              Canlı veri alınamadı. Örnek (mock) veriler gösteriliyor.
            </Text>
          </View>
        ) : dataSource ? (
          <View style={[styles.banner, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <Text style={{ color: colors.textSecondary, fontSize: 12, textAlign: 'center' }}>
              Kaynak: {dataSource === 'house' ? 'House Clerk (resmi)' : dataSource}
            </Text>
          </View>
        ) : null}

        {activeTab === 'members' && (
          <>
            <TextInput
              style={inputStyle}
              placeholder="Üye adı (örn. Pelosi)"
              placeholderTextColor={colors.textSecondary}
              value={member}
              onChangeText={setMember}
            />
            <TextInput
              style={inputStyle}
              placeholder="Hisse sembolü (örn. AAPL)"
              placeholderTextColor={colors.textSecondary}
              value={symbol}
              onChangeText={setSymbol}
              autoCapitalize="characters"
            />
            <TextInput
              style={inputStyle}
              placeholder="Parti / Eyalet"
              placeholderTextColor={colors.textSecondary}
              value={party}
              onChangeText={setParty}
            />
          </>
        )}

        {activeTab === 'trump' && (
          <Text style={[styles.tabHint, { color: colors.textSecondary }]}>
            Donald Trump ve ailesine ait STOCK Act disclosure kayıtları
          </Text>
        )}

        {activeTab === 'recent' && (
          <Text style={[styles.tabHint, { color: colors.textSecondary }]}>
            Kongre üyelerinin en son gerçekleştirdiği alım/satım işlemleri
          </Text>
        )}

        {loading ? (
          <ActivityIndicator color={colors.accent} style={{ marginTop: 40 }} />
        ) : trades.length === 0 ? (
          <View style={[styles.empty, { backgroundColor: colors.card }]}>
            <Text style={{ color: colors.textSecondary, textAlign: 'center' }}>
              İşlem bulunamadı. Filtreleri temizleyip tekrar deneyin.
            </Text>
          </View>
        ) : (
          trades.map((t, i) => (
            <CongressTradeCard key={t.id || t.externalId || i} trade={t} showMember={activeTab === 'recent'} />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 20 },
  tabRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  tab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
  },
  tabHint: { fontSize: 13, marginBottom: 12, lineHeight: 18 },
  input: {
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    fontSize: 15,
  },
  empty: { borderRadius: 16, padding: 32, marginTop: 20 },
  banner: {
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
    borderWidth: 1,
  },
});
