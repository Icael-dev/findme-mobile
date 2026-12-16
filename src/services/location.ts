import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Linking, Platform } from 'react-native';
import { showAppModal } from '@/context/ModalContext';

export const LOCATION_PREF_KEY = '@findme_location_enabled';

type LocationChangeListener = () => void;
const locationListeners = new Set<LocationChangeListener>();

export const subscribeLocationChange = (listener: LocationChangeListener): (() => void) => {
  locationListeners.add(listener);
  return () => {
    locationListeners.delete(listener);
  };
};

export const notifyLocationChanged = (): void => {
  locationListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // ignore
    }
  });
};

const isLocationPrefEnabled = async (): Promise<boolean> => {
  try {
    const val = await AsyncStorage.getItem(LOCATION_PREF_KEY);
    if (val === null) return true;
    return Boolean(JSON.parse(val));
  } catch {
    return true;
  }
};

export interface LocationCoords {
  latitude: number;
  longitude: number;
}

// Default Fallback Coordinates for France (Paris Center)
export const DEFAULT_LOCATION: LocationCoords = {
  latitude: 48.8566,
  longitude: 2.3522,
};

export const getCurrentPosition = async (): Promise<LocationCoords | null> => {
  try {
    const prefEnabled = await isLocationPrefEnabled();
    if (!prefEnabled) {
      return null;
    }

    const { status } = await Location.getForegroundPermissionsAsync();
    if (status !== 'granted') {
      return null;
    }

    const servicesEnabled = await Location.hasServicesEnabledAsync();
    if (!servicesEnabled) {
      return null;
    }

    // Fast path: return recent cached OS position immediately (<50ms) instead of waiting 5-15s for a cold GPS fix
    try {
      const lastKnown = await Location.getLastKnownPositionAsync({
        maxAge: 5 * 60 * 1000,
      });
      if (lastKnown) {
        return {
          latitude: lastKnown.coords.latitude,
          longitude: lastKnown.coords.longitude,
        };
      }
    } catch {
      // fall through to live fix
    }

    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });

    return {
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
    };
  } catch (error) {
    try {
      const lastKnown = await Location.getLastKnownPositionAsync();
      if (lastKnown) {
        return {
          latitude: lastKnown.coords.latitude,
          longitude: lastKnown.coords.longitude,
        };
      }
    } catch {
      // ignore
    }
    return null;
  }
};

export const requestLocationPermissionWithSettings = async (): Promise<LocationCoords | null> => {
  try {
    const prefEnabled = await isLocationPrefEnabled();
    if (!prefEnabled) {
      return null;
    }

    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status === 'granted') {
      const servicesEnabled = await Location.hasServicesEnabledAsync();
      if (!servicesEnabled) {
        showAppModal({
          title: 'GPS du téléphone désactivé',
          message: 'Activez la localisation dans les paramètres de votre téléphone pour géolocaliser vos annonces.',
          icon: 'location-outline',
          cancelText: 'Annuler',
          confirmText: 'Ouvrir les paramètres',
          onConfirm: () => {
            if (Platform.OS === 'ios') {
              Linking.openURL('app-settings:');
            } else {
              Linking.openSettings();
            }
          },
        });
        return null;
      }

      try {
        const location = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        return {
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
        };
      } catch {
        const lastKnown = await Location.getLastKnownPositionAsync();
        if (lastKnown) {
          return {
            latitude: lastKnown.coords.latitude,
            longitude: lastKnown.coords.longitude,
          };
        }
        return null;
      }
    }

    showAppModal({
      title: 'Permission GPS requise',
      message: "L'accès à la géolocalisation est désactivé. Souhaitez-vous ouvrir les paramètres de votre téléphone pour autoriser le GPS ?",
      icon: 'location-outline',
      cancelText: 'Annuler',
      confirmText: 'Ouvrir les paramètres',
      onConfirm: () => {
        if (Platform.OS === 'ios') {
          Linking.openURL('app-settings:');
        } else {
          Linking.openSettings();
        }
      },
    });
    return null;
  } catch (e) {
    return null;
  }
};

export const reverseGeocodeAddress = async (
  latitude: number,
  longitude: number
): Promise<string> => {
  try {
    const results = await Location.reverseGeocodeAsync({ latitude, longitude });
    if (results && results.length > 0) {
      const place = results[0];
      const city = place.city || place.subregion || place.district || place.region || place.name;
      if (city) {
        return city;
      }
    }
  } catch (e) {
    // fallback if geocoder offline
  }
  return `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`;
};

export const geocodeAddressString = async (addressText: string): Promise<LocationCoords> => {
  try {
    const results = await Location.geocodeAsync(addressText);
    if (results && results.length > 0) {
      return {
        latitude: results[0].latitude,
        longitude: results[0].longitude,
      };
    }
  } catch (e) {
    // fallback
  }
  return DEFAULT_LOCATION;
};

export const openDirectionsInMaps = (
  latitude: number,
  longitude: number,
  _label: string = 'Objet FindMe'
) => {
  const latLng = `${latitude},${longitude}`;
  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${latLng}`;

  if (Platform.OS === 'ios') {
    const appleMapsUrl = `http://maps.apple.com/?daddr=${latLng}&dirflg=d`;
    Linking.canOpenURL(appleMapsUrl).then((supported) => {
      if (supported) {
        Linking.openURL(appleMapsUrl);
      } else {
        Linking.openURL(googleMapsUrl);
      }
    });
  } else {
    Linking.openURL(googleMapsUrl);
  }
};
