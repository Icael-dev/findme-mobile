import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const HAPTICS_STORAGE_KEY = '@findme_haptics_enabled';

let hapticsEnabledState = true;

AsyncStorage.getItem(HAPTICS_STORAGE_KEY)
  .then((saved) => {
    if (saved !== null) {
      hapticsEnabledState = JSON.parse(saved);
    }
  })
  .catch(() => {});

export const setHapticsEnabledGlobal = (enabled: boolean) => {
  hapticsEnabledState = enabled;
  AsyncStorage.setItem(HAPTICS_STORAGE_KEY, JSON.stringify(enabled)).catch(() => {});
};

export const getHapticsEnabledGlobal = (): boolean => hapticsEnabledState;

export const triggerHaptic = (
  type: 'light' | 'medium' | 'heavy' | 'selection' | 'success' = 'light'
) => {
  if (Platform.OS === 'web' || !hapticsEnabledState) return;

  try {
    switch (type) {
      case 'light':
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        break;
      case 'medium':
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        break;
      case 'heavy':
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        break;
      case 'selection':
        Haptics.selectionAsync();
        break;
      case 'success':
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        break;
    }
  } catch (error) {
    // Graceful fallback
  }
};
