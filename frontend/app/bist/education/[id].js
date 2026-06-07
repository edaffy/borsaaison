import React, { useState, useEffect } from 'react';
import { ScrollView, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useTheme } from '../../../src/theme/ThemeContext';
import { api } from '../../../src/services/api';

export default function EducationTopic() {
  const { id } = useLocalSearchParams();
  const { colors } = useTheme();
  const [topic, setTopic] = useState(null);

  useEffect(() => {
    api.bist.education().then((d) => {
      const t = (d.topics || []).find((x) => x.id === id);
      setTopic(t);
    });
  }, [id]);

  if (!topic) {
    return <ActivityIndicator style={{ marginTop: 40 }} color={colors.accent} />;
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.scroll}
    >
      <Text style={[styles.title, { color: colors.text }]}>{topic.title}</Text>
      <Text style={[styles.content, { color: colors.textSecondary }]}>
        {topic.content}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 20 },
  title: { fontSize: 24, fontWeight: '700', marginBottom: 16 },
  content: { fontSize: 16, lineHeight: 26 },
});
