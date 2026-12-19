import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { UpdateBanner } from '@/components/update-banner';
import { AuthProvider, useAuth } from '@/lib/auth';
import { CompanyProvider } from '@/lib/company';
import { StoreProvider } from '@/lib/store';
import { ThemePrefProvider } from '@/lib/theme-pref';
import { useColors } from '@/theme';

export default function RootLayout() {
  const c = useColors();
  const base = c.dark ? DarkTheme : DefaultTheme;
  const navTheme = { ...base, colors: { ...base.colors, background: c.bg, card: c.bg, primary: c.primary, text: c.text, border: c.border } };
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.bg }}>
      <SafeAreaProvider>
        <ThemeProvider value={navTheme}>
          <ThemePrefProvider>
          <AuthProvider>
            <CompanyProvider>
            <StoreProvider>
              <HideSplashWhenReady />
              <StatusBar style={c.dark ? 'light' : 'dark'} />
              <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: 'slide_from_right' }}>
                <Stack.Screen name="login" options={{ animation: 'fade' }} />
                <Stack.Screen name="scan" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
                <Stack.Screen name="assistant" options={{ animation: 'slide_from_bottom' }} />
              </Stack>
              <UpdateBanner />
            </StoreProvider>
            </CompanyProvider>
          </AuthProvider>
          </ThemePrefProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

// Keep the splash screen up until the saved login has been read, so a signed-in person never sees the login page flash.
function HideSplashWhenReady() {
  const { ready } = useAuth();
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);
  return null;
}
