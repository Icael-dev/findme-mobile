import { Platform } from 'react-native';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { api } from '@/services/api';

let cachedNotifications: typeof import('expo-notifications') | null | undefined = undefined;

/**
 * Safely loads expo-notifications only when supported (avoids Expo Go Android SDK 53+ runtime crash).
 */
export function getNotificationsModule(): typeof import('expo-notifications') | null {
  if (cachedNotifications !== undefined) {
    return cachedNotifications;
  }

  if (Platform.OS === 'web') {
    cachedNotifications = null;
    return null;
  }

  // Expo Go on Android removed remote push support in SDK 53+ and can throw EventEmitter errors
  const isExpoGo = Constants.appOwnership === 'expo';
  if (Platform.OS === 'android' && isExpoGo) {
    cachedNotifications = null;
    return null;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-notifications') as typeof import('expo-notifications');
    mod.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });
    cachedNotifications = mod;
    return mod;
  } catch {
    cachedNotifications = null;
    return null;
  }
}

export async function registerForPushNotificationsAsync(): Promise<string | null> {
  const Notifications = getNotificationsModule();
  if (!Notifications || !Device.isDevice) {
    return null;
  }

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Notifications FindMe',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#018ABE',
      });
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      return null;
    }

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      (Constants as any).easConfig?.projectId;

    const tokenResponse = projectId
      ? await Notifications.getExpoPushTokenAsync({ projectId })
      : await Notifications.getExpoPushTokenAsync();

    const token = tokenResponse.data;
    if (token) {
      await api.user.registerPushToken(token).catch(() => {});
    }
    return token;
  } catch {
    return null;
  }
}

export async function unregisterPushNotificationsAsync(): Promise<void> {
  try {
    await api.user.removePushToken();
  } catch {
    // ignore if offline or already logged out
  }
}
