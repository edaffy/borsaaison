import React from 'react';
import { Text, StyleSheet } from 'react-native';
import { LEGAL_DISCLAIMER } from '../constants/legal';
import { useTheme } from '../theme/ThemeContext';

export function LegalFooter() {
  const { colors } = useTheme();
  return (
    <Text style={[styles.text, { color: colors.textSecondary }]}>
      {LEGAL_DISCLAIMER}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: {
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
    marginTop: 24,
    marginBottom: 32,
    paddingHorizontal: 8,
  },
});
