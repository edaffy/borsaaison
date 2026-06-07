import React from 'react';
import {
  View,
  ScrollView,
  Text,
  TouchableOpacity,
  StyleSheet,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/theme/ThemeContext';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { LegalFooter } from '../../src/components/LegalFooter';

export default function ProfileScreen() {
  const { colors, isDark, toggleTheme } = useTheme();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <ScreenHeader title="Profil" subtitle="Uygulama ayarları" />

        <View style={[styles.card, { backgroundColor: colors.card }]}>
          <View style={styles.row}>
            <Ionicons name="moon" size={22} color={colors.accent} />
            <Text style={[styles.label, { color: colors.text }]}>
              Koyu Mod
            </Text>
            <Switch
              value={isDark}
              onValueChange={toggleTheme}
              trackColor={{ false: colors.cardBorder, true: colors.accent }}
              thumbColor="#fff"
            />
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: colors.card }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            Hakkında
          </Text>
          <Text style={{ color: colors.textSecondary, lineHeight: 22 }}>
            BorsaAI, BIST ve ABD borsaları için yapay zeka destekli analiz,
            kongre hisse takibi ve kişisel takip listesi sunan bir mobil
            uygulamadır.
          </Text>
        </View>

        <View style={[styles.card, { backgroundColor: colors.card }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            Veri Kaynakları
          </Text>
          {['OpenAI - Haber analizi', 'Alpha Vantage - Fiyat verileri', 'House Stock Watcher - Kongre verileri'].map(
            (item) => (
              <View key={item} style={styles.sourceRow}>
                <Ionicons name="checkmark-circle" size={16} color={colors.accent} />
                <Text style={{ color: colors.textSecondary, marginLeft: 8 }}>
                  {item}
                </Text>
              </View>
            )
          )}
        </View>

        <View style={[styles.version, { borderColor: colors.cardBorder }]}>
          <Text style={{ color: colors.textSecondary }}>BorsaAI v1.0.0</Text>
          <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
            com.borsaai.bist
          </Text>
        </View>

        <LegalFooter />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 20 },
  card: { borderRadius: 16, padding: 16, marginBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  label: { flex: 1, fontSize: 16, fontWeight: '600' },
  cardTitle: { fontSize: 16, fontWeight: '700', marginBottom: 10 },
  sourceRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  version: {
    alignItems: 'center',
    paddingTop: 16,
    borderTopWidth: 1,
    marginTop: 8,
  },
});
