import '../global.css';

import { DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { View } from 'react-native';
import * as ExpoSplashScreen from 'expo-splash-screen';
import 'react-native-reanimated';
import { useEffect, useState } from 'react';

import { AuthProvider, useAuth } from '@/contexts/auth-context';
import { SettingsProvider } from '@/contexts/settings-context';
import { PermissionsProvider } from '@/contexts/permissions-context';
import { initNotifications } from '@/lib/notifications';
import { AppSplashScreen } from '@/components/app-splash-screen';
import { NotificationManager } from '@/components/notification-manager';

// Keep the native splash visible until our custom one takes over
ExpoSplashScreen.preventAutoHideAsync().catch(() => {});

function RootLayoutNav() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const segments = useSegments();
  const [splashDone, setSplashDone] = useState(false);

  // Auth-based navigation
  useEffect(() => {
    if (loading || !splashDone) return;
    const inAuthGroup = segments[0] === '(auth)';
    if (!user && !inAuthGroup) {
      router.replace('/(auth)/');
    } else if (user && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [user, loading, splashDone]);

  // Init notifications once auth settles
  useEffect(() => {
    if (!user || loading) return;
    void initNotifications().catch(() => {});
  }, [user?.uid, loading]);

  return (
    <View style={{ flex: 1 }}>
      {/* Main navigation — always mounted so screens can load under the splash */}
      <ThemeProvider value={DefaultTheme}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="project/[id]" />
          <Stack.Screen name="user/[id]" />
          <Stack.Screen name="member/new" />
          <Stack.Screen name="member/list" />
          <Stack.Screen name="member/directory" />
          <Stack.Screen name="finance" />
          <Stack.Screen name="calendar" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="rbac" />
        </Stack>
        <StatusBar style="dark" backgroundColor="#ffffff" />
      </ThemeProvider>

      {/* Notification manager: club dues, birthdays, community comments */}
      {user && <NotificationManager />}

      {/* Custom splash — sits on top until splashDone */}
      {!splashDone && (
        <AppSplashScreen
          isReady={!loading}
          onDone={() => setSplashDone(true)}
        />
      )}
    </View>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <SettingsProvider>
          <PermissionsProvider>
            <RootLayoutNav />
          </PermissionsProvider>
        </SettingsProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
