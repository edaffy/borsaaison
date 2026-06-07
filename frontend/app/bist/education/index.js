import React, { useState, useEffect } from 'react';
import { FlatList, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../src/theme/ThemeContext';
import { api } from '../../../src/services/api';

export default function EducationList() {
  const { colors } = useTheme();
  const router = useRouter();
  const [topics, setTopics] = useState([]);

  useEffect(() => {
    api.bist.education().then((d) => setTopics(d.topics || []));
  }, []);

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ padding: 16 }}
      data={topics}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <TouchableOpacity
          style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
          onPress={() => router.push(`/bist/education/${item.id}`)}
        >
          <Text style={[styles.title, { color: colors.text }]}>{item.title}</Text>
          <Ionicons name="chevron-forward" size={20} color={colors.accent} />
        </TouchableOpacity>
      )}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 12,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
  },
  title: { fontSize: 16, fontWeight: '600', flex: 1 },
});
