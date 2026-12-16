import { Linking, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { showAppModal } from '@/context/ModalContext';
import { getNotificationsModule } from '@/services/pushNotifications';

const openPhoneSettings = () => {
  if (Platform.OS === 'ios') {
    Linking.openURL('app-settings:').catch(() => Linking.openSettings().catch(() => {}));
  } else {
    Linking.openSettings().catch(() => {});
  }
};

const promptOpenSettings = (
  title: string,
  message: string,
  icon: keyof typeof Ionicons.glyphMap
) => {
  showAppModal({
    title,
    message,
    icon,
    cancelText: 'Annuler',
    confirmText: 'Ouvrir les paramètres',
    onConfirm: openPhoneSettings,
  });
};

export async function ensureCameraPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return true;

  const { status } = await ImagePicker.requestCameraPermissionsAsync();
  if (status === 'granted') {
    return true;
  }

  promptOpenSettings(
    'Accès Caméra bloqué',
    "FindMe a besoin d'accéder à votre appareil photo. Ouvrez les paramètres de votre téléphone pour activer cette permission.",
    'camera-outline'
  );
  return false;
}

export async function ensureMediaLibraryPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return true;

  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status === 'granted') {
    return true;
  }

  promptOpenSettings(
    'Accès Galerie bloqué',
    "FindMe a besoin d'accéder à vos photos. Ouvrez les paramètres de votre téléphone pour activer cette permission.",
    'images-outline'
  );
  return false;
}

export async function ensureNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return true;

  const Notifications = getNotificationsModule();
  if (!Notifications) {
    return true;
  }

  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.status === 'granted') {
      return true;
    }

    const requested = await Notifications.requestPermissionsAsync();
    if (requested.status === 'granted') {
      return true;
    }

    promptOpenSettings(
      'Notifications bloquées',
      'Les notifications sont désactivées dans les réglages de votre téléphone. Ouvrez les paramètres pour les activer.',
      'notifications-off-outline'
    );
    return false;
  } catch {
    return true;
  }
}

export async function ensureLocationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return true;

  try {
    const existing = await Location.getForegroundPermissionsAsync();
    let status = existing.status;

    if (status !== 'granted') {
      const requested = await Location.requestForegroundPermissionsAsync();
      status = requested.status;
    }

    if (status !== 'granted') {
      promptOpenSettings(
        'Géolocalisation bloquée',
        "L'accès à la géolocalisation est désactivé dans les réglages de votre téléphone. Ouvrez les paramètres pour autoriser le GPS.",
        'location-outline'
      );
      return false;
    }

    const servicesEnabled = await Location.hasServicesEnabledAsync();
    if (!servicesEnabled) {
      promptOpenSettings(
        'GPS du téléphone désactivé',
        'La localisation matérielle de votre téléphone est éteinte. Ouvrez les paramètres pour activer le GPS.',
        'location-outline'
      );
      return false;
    }

    return true;
  } catch {
    promptOpenSettings(
      'Géolocalisation indisponible',
      "Impossible d'activer la géolocalisation. Vérifiez les réglages de votre téléphone.",
      'location-outline'
    );
    return false;
  }
}
