import 'react-native-gesture-handler';
import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ThemeProvider, useTheme } from '../src/theme/ThemeContext';
import { useDeviceId } from '../src/hooks/useDeviceId';
import { registerForPushNotifications } from '../src/services/notifications';

function RootLayoutNav() {
  const { isDark, colors } = useTheme();
  const deviceId = useDeviceId();

  useEffect(() => {
    if (deviceId) registerForPushNotifications(deviceId);
  }, [deviceId]);

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: '600' },
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="bist/stock/[symbol]" options={{ title: 'Hisse Detay' }} />
        <Stack.Screen name="us/stock/[symbol]" options={{ title: 'Hisse Detay' }} />
        <Stack.Screen name="bist/search" options={{ title: 'Hisse Ara' }} />
        <Stack.Screen name="bist/education/index" options={{ title: 'Borsa Eğitimi' }} />
        <Stack.Screen name="bist/education/[id]" options={{ title: 'Konu' }} />
        <Stack.Screen name="us/search" options={{ title: 'Hisse Ara' }} />
        <Stack.Screen name="history/index" options={{ title: 'Analiz Geçmişi' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <RootLayoutNav />
    </ThemeProvider>
  );
}
