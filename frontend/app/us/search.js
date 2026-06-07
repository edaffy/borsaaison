import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  TextInput,
  FlatList,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '../../src/theme/ThemeContext';
import { api } from '../../src/services/api';

export default function USSearch() {
  const { colors } = useTheme();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const search = useCallback(async (q) => {
    setLoading(true);
    setError(null);
    try {
      const { results: data } = await api.us.search(q);
      setResults(data || []);
    } catch (err) {
      setError(err.message || 'Arama başarısız');
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => search(query), query ? 350 : 0);
    return () => clearTimeout(t);
  }, [query, search]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <TextInput
        style={[styles.input, { backgroundColor: colors.input, color: colors.text, borderColor: colors.cardBorder }]}
        placeholder="Sembol veya şirket adı..."
        placeholderTextColor={colors.textSecondary}
        value={query}
        onChangeText={setQuery}
        autoFocus
        autoCapitalize="characters"
      />
      {loading ? (
        <ActivityIndicator color={colors.accent} style={{ marginTop: 24 }} />
      ) : error ? (
        <Text style={{ color: colors.negative, textAlign: 'center', marginTop: 24 }}>{error}</Text>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.symbol}
          ListEmptyComponent={
            <Text style={{ color: colors.textSecondary, textAlign: 'center', marginTop: 24 }}>
              Sonuç bulunamadı
            </Text>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.item, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
              onPress={() => router.push(`/us/stock/${item.symbol}`)}
            >
              <Text style={[styles.symbol, { color: colors.accent }]}>{item.symbol}</Text>
              <Text style={{ color: colors.text }}>{item.name}</Text>
              {item.sector ? (
                <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{item.sector}</Text>
              ) : null}
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  input: { borderRadius: 12, padding: 14, borderWidth: 1, marginBottom: 16, fontSize: 16 },
  item: { borderRadius: 12, padding: 14, marginBottom: 8, borderWidth: 1 },
  symbol: { fontSize: 17, fontWeight: '700', marginBottom: 4 },
});
