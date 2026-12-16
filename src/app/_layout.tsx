import { useState, useEffect } from 'react';
import { View } from 'react-native';
import { Stack, useSegments, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { getNotificationsModule } from '@/services/pushNotifications';
import { Colors } from '@/constants/theme';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ItemsProvider } from '@/context/ItemsContext';
import { ThemeProvider, useTheme } from '@/context/ThemeContext';
import { ModalProvider } from '@/context/ModalContext';
import { CustomSplashScreen } from '@/components/ui/SplashScreen';
import { ConsentModal } from '@/components/ui';

SplashScreen.preventAutoHideAsync().catch(() => {});

export const unstable_settings = {
  anchor: 'login',
};

function AppStatusBar() {
  const { isDark } = useTheme();
  return (
    <StatusBar
      style={isDark ? 'light' : 'dark'}
    />
  );
}

function RootNavigator({ isSplashDone }: { isSplashDone: boolean }) {
  const { isLoggedIn, isLoading } = useAuth();
  const { colors } = useTheme();
  const segments = useSegments();

  const inAuthGroup = segments[0] === 'login' || segments[0] === 'signup';

  useEffect(() => {
    if (isLoading) return;

    if (!isLoggedIn && !inAuthGroup) {
      router.replace('/login');
    } else if (isLoggedIn && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [isLoggedIn, isLoading, inAuthGroup]);

  useEffect(() => {
    const Notifications = getNotificationsModule();
    if (!Notifications) return;

    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const linkTo = response.notification.request.content.data?.link_to;
      if (typeof linkTo === 'string' && linkTo.startsWith('/')) {
        router.push(linkTo as any);
      }
    });
    return () => subscription.remove();
  }, []);

  const isRedirecting = isLoading || (!isLoggedIn && !inAuthGroup) || (isLoggedIn && inAuthGroup);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ flex: 1, opacity: isSplashDone && !isRedirecting ? 1 : 0 }}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
            animation: 'fade',
          }}
        >
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="signup" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="item/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="chat/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="messages" options={{ headerShown: false }} />
          <Stack.Screen name="notifications" options={{ headerShown: false }} />
          <Stack.Screen name="settings" options={{ headerShown: false }} />
        </Stack>
      </View>
    </View>
  );
}

export default function RootLayout() {
  const [isSplashDone, setIsSplashDone] = useState(false);

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  return (
    <SafeAreaProvider style={{ backgroundColor: Colors.light.background }}>
      <ThemeProvider>
        <ModalProvider>
          <AuthProvider>
            <ItemsProvider>
              <AppStatusBar />
              <ConsentModal />
              {!isSplashDone && (
                <CustomSplashScreen onFinish={() => setIsSplashDone(true)} />
              )}
              <RootNavigator isSplashDone={isSplashDone} />
            </ItemsProvider>
          </AuthProvider>
        </ModalProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
