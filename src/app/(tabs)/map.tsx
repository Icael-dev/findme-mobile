import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  AppState,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { Colors, BorderRadius, Spacing } from '@/constants/theme';
import { useItems } from '@/context/ItemsContext';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { showAppModal } from '@/context/ModalContext';
import { Item, ItemType } from '@/types';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/Button';
import { CustomModal } from '@/components/ui/CustomModal';
import { triggerHaptic } from '@/utils/haptics';
import {
  getCurrentPosition,
  reverseGeocodeAddress,
  openDirectionsInMaps,
  subscribeLocationChange,
  LocationCoords,
  DEFAULT_LOCATION,
} from '@/services/location';
import { api } from '@/services/api';
import { RealMapView } from '@/components/ui/RealMapView';

const PRESET_METERS = [50, 100, 250, 500, 700, 900];

export default function MapTabScreen() {
  const { items } = useItems();
  const { isLoggedIn } = useAuth();
  const { colors } = useTheme();
  const mapViewRef = useRef<any>(null);
  const [userCoords, setUserCoords] = useState<LocationCoords>(DEFAULT_LOCATION);
  const [userLocationName, setUserLocationName] = useState<string>('GPS désactivé');
  const [selectedStatus, setSelectedStatus] = useState<'all' | ItemType>('all');
  const [selectedRadiusMeters, setSelectedRadiusMeters] = useState<number>(50);
  const [customKmInput, setCustomKmInput] = useState<string>('');
  const [showCustomModal, setShowCustomModal] = useState<boolean>(false);

  const [mapItems, setMapItems] = useState<Item[]>(items);
  const [activeItem, setActiveItem] = useState<Item | null>(items[0] || null);

  useFocusEffect(
    useCallback(() => {
      if (!isLoggedIn) return;
      initLocation();
    }, [isLoggedIn])
  );

  useEffect(() => {
    if (!isLoggedIn) return;
    const unsubLocation = subscribeLocationChange(() => {
      initLocation();
    });
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        initLocation();
      }
    });
    return () => {
      unsubLocation();
      appStateSub.remove();
    };
  }, [isLoggedIn]);

  useEffect(() => {
    fetchNearbyItems();
  }, [userCoords, selectedRadiusMeters, selectedStatus]);

  const initLocation = async () => {
    triggerHaptic('light');
    const coords = await getCurrentPosition();
    if (coords) {
      setUserCoords(coords);
      mapViewRef.current?.recenter(coords);
      const name = await reverseGeocodeAddress(coords.latitude, coords.longitude);
      setUserLocationName(name);
    } else {
      setUserCoords(DEFAULT_LOCATION);
      setUserLocationName('GPS désactivé');
    }
  };

  const fetchNearbyItems = async () => {
    try {
      const params: { type?: string; category?: string; lat?: string; lng?: string; radius?: string } = {
        type: selectedStatus,
        category: 'all',
      };

      if (userCoords) {
        params.lat = userCoords.latitude.toString();
        params.lng = userCoords.longitude.toString();
        params.radius = (selectedRadiusMeters / 1000).toString();
      }

      const data = await api.items.getAll(params);
      const locatedItems = data.filter((i) => i.latitude != null && i.longitude != null);
      setMapItems(locatedItems);
      if (locatedItems.length === 0) {
        setActiveItem(null);
      } else if (!activeItem || !locatedItems.find((i) => i.id === activeItem.id)) {
        setActiveItem(locatedItems[0]);
      }
    } catch (e) {
      // Local filtering fallback
      const filtered = items.filter((i) => {
        if (i.latitude == null || i.longitude == null) return false;
        if (selectedStatus === 'all') return true;
        return i.type === selectedStatus;
      });
      setMapItems(filtered);
      if (!activeItem || !filtered.find((i) => i.id === activeItem.id)) {
        setActiveItem(filtered[0] || null);
      }
    }
  };

  const handleApplyCustomKm = () => {
    const parsed = parseFloat(customKmInput.replace(',', '.'));
    if (isNaN(parsed) || parsed <= 0) {
      showAppModal({
        title: 'Valeur invalide',
        message: 'Veuillez saisir une distance valide en km (ex. 1.5, 5, 10).',
        icon: 'alert-circle-outline',
      });
      return;
    }
    triggerHaptic('success');
    const meters = Math.round(parsed * 1000);
    setSelectedRadiusMeters(meters);
    setShowCustomModal(false);
  };

  const handleZoomIn = () => {
    triggerHaptic('light');
    mapViewRef.current?.zoomIn();
  };

  const handleZoomOut = () => {
    triggerHaptic('light');
    mapViewRef.current?.zoomOut();
  };

  const isPresetSelected = (meters: number) => selectedRadiusMeters === meters;

  const displayRadiusText = () => {
    if (selectedRadiusMeters < 1000) {
      return `${selectedRadiusMeters} m`;
    }
    const km = selectedRadiusMeters / 1000;
    return `${km} km`;
  };

  const isCustomSelected = !PRESET_METERS.includes(selectedRadiusMeters);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      {/* Top Header */}
      <View style={styles.header}>
        <View style={styles.headerTitleGroup}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Carte des objets</Text>
          <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>Objets géolocalisés autour de vous</Text>
        </View>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => {
            triggerHaptic('light');
            if (userLocationName === 'GPS désactivé') {
              router.push('/settings');
            } else {
              initLocation();
            }
          }}
          style={[styles.locationBadge, { backgroundColor: colors.turquoiseSoft }]}
        >
          <Ionicons name="navigate" size={14} color={colors.primary} />
          <Text style={[styles.locationBadgeText, { color: colors.primary }]}>{userLocationName}</Text>
        </TouchableOpacity>
      </View>

      {/* Filters Area: Line 1 (Radius) & Line 2 (Status) */}
      <View style={[styles.filtersContainer, { backgroundColor: colors.background, borderBottomColor: colors.outlineVariant + '40' }]}>
        {/* Line 1: Rayon */}
        <View style={styles.filterLine}>
          <Text style={[styles.filterLabel, { color: colors.text }]}>
            {selectedRadiusMeters < 1000 ? 'Rayon (en m) :' : 'Rayon (en km) :'}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.pillsRowInline}
          >
            {PRESET_METERS.map((m) => {
              const active = isPresetSelected(m);
              return (
                <TouchableOpacity
                  key={m}
                  activeOpacity={0.8}
                  hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                  onPress={() => {
                    triggerHaptic('selection');
                    setSelectedRadiusMeters(m);
                  }}
                  style={[
                    styles.radiusPill,
                    { backgroundColor: colors.backgroundElement },
                    active && { backgroundColor: colors.primary },
                  ]}
                >
                  <Text
                    style={[
                      styles.radiusText,
                      { color: colors.textSecondary },
                      active && { color: colors.onPrimary },
                    ]}
                  >
                    {m}
                  </Text>
                </TouchableOpacity>
              );
            })}

            {/* Custom Radius Icon Button */}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                triggerHaptic('light');
                setShowCustomModal(true);
              }}
              style={[
                styles.radiusPillCustom,
                { backgroundColor: colors.turquoiseSoft },
                isCustomSelected && { backgroundColor: colors.primary },
              ]}
            >
              {isCustomSelected ? (
                <Text style={[styles.radiusTextCustom, { color: colors.onPrimary }]}>
                  {selectedRadiusMeters >= 1000
                    ? `${selectedRadiusMeters / 1000}`
                    : `${selectedRadiusMeters}`}
                </Text>
              ) : (
                <Ionicons
                  name="options-outline"
                  size={16}
                  color={colors.primary}
                />
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>

        {/* Line 2: Statut */}
        <View style={styles.filterLine}>
          <Text style={[styles.filterLabel, { color: colors.text }]}>Statut :</Text>
          <View style={styles.pillsRowInline}>
            {[
              { id: 'all', label: 'Tous' },
              { id: 'trouve', label: 'Trouvés' },
              { id: 'perdu', label: 'Perdus' },
            ].map((s) => (
              <TouchableOpacity
                key={s.id}
                activeOpacity={0.8}
                onPress={() => {
                  triggerHaptic('selection');
                  setSelectedStatus(s.id as any);
                }}
                style={[
                  styles.statusPill,
                  { backgroundColor: colors.backgroundElement },
                  selectedStatus === s.id && [styles.statusPillActive, { backgroundColor: colors.card, borderColor: colors.primary }],
                ]}
              >
                <Text
                  style={[
                    styles.statusPillText,
                    { color: colors.textSecondary },
                    selectedStatus === s.id && { color: colors.primary, fontWeight: '700' },
                  ]}
                >
                  {s.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>

      {/* Map Canvas Container */}
      <View style={styles.mapCanvas}>
        <RealMapView
          ref={mapViewRef}
          initialRegion={userCoords}
          items={mapItems}
          activeItem={activeItem}
          onSelectPin={(item: Item) => {
            triggerHaptic('light');
            setActiveItem(item);
          }}
          onPressMap={() => setActiveItem(null)}
          radiusMeters={selectedRadiusMeters}
        />

        {/* Active Item Floating Preview Sheet (Positioned at BOTTOM of Map) */}
        {activeItem && (
          <TouchableOpacity
            activeOpacity={0.95}
            onPress={() =>
              router.push({
                pathname: '/item/[id]',
                params: { id: activeItem.id },
              })
            }
            style={[styles.previewSheetBottom, { backgroundColor: colors.card }]}
          >
            {activeItem.image ? (
              <Image
                source={{ uri: activeItem.image }}
                style={styles.previewImage}
                contentFit="cover"
              />
            ) : (
              <View style={[styles.previewImage, { backgroundColor: colors.backgroundElement, justifyContent: 'center', alignItems: 'center' }]}>
                <Ionicons name="camera-outline" size={20} color={colors.textSecondary} />
              </View>
            )}
            <View style={styles.previewInfo}>
              <View style={styles.previewRow}>
                <StatusBadge type={activeItem.type} size="sm" />
                <Text style={[styles.previewDate, { color: colors.textSecondary }]}>{activeItem.date}</Text>
              </View>
              <Text numberOfLines={1} style={[styles.previewTitle, { color: colors.text }]}>
                {activeItem.title}
              </Text>
              <View style={styles.previewLocRow}>
                <Ionicons name="location-outline" size={12} color={colors.primary} />
                <Text numberOfLines={1} style={[styles.previewLocText, { color: colors.textSecondary }]}>
                  {activeItem.location} · Périmètre {displayRadiusText()}
                </Text>
              </View>
            </View>

            {activeItem.latitude != null && activeItem.longitude != null && (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={(e) => {
                  e.stopPropagation();
                  openDirectionsInMaps(
                    activeItem.latitude!,
                    activeItem.longitude!,
                    activeItem.title
                  );
                }}
                style={[styles.sheetDirectionsBtn, { backgroundColor: colors.primary }]}
              >
                <Ionicons name="navigate" size={16} color={colors.onPrimary} />
                <Text style={[styles.sheetDirectionsText, { color: colors.onPrimary }]}>Y aller</Text>
              </TouchableOpacity>
            )}
          </TouchableOpacity>
        )}

        {/* Floating Controls (+, -, Locate) Positioned at TOP LEFT below Google Maps Compass */}
        <View style={styles.mapControlsTopLeft}>
          <TouchableOpacity activeOpacity={0.8} onPress={handleZoomIn} style={[styles.mapControlBtn, { backgroundColor: colors.card }]}>
            <Ionicons name="add" size={20} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity activeOpacity={0.8} onPress={handleZoomOut} style={[styles.mapControlBtn, { backgroundColor: colors.card }]}>
            <Ionicons name="remove" size={20} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity activeOpacity={0.8} onPress={initLocation} style={[styles.mapControlBtn, { backgroundColor: colors.card }]}>
            <Ionicons name="locate" size={20} color={colors.primary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* REUSABLE CUSTOM RADIUS INPUT MODAL */}
      <CustomModal
        visible={showCustomModal}
        onClose={() => setShowCustomModal(false)}
        title="Rayon personnalisé"
        icon="navigate"
        confirmText="Appliquer le rayon"
        cancelText="Annuler"
        onConfirm={handleApplyCustomKm}
      >
        <Text style={[styles.modalSubtitle, { color: colors.textSecondary }]}>
          Saisissez la distance de recherche en kilomètres (ex. 1.5 km, 5 km, 10 km, 50 km) :
        </Text>

        <TextInput
          value={customKmInput}
          onChangeText={setCustomKmInput}
          placeholder="Ex: 5.5"
          placeholderTextColor={colors.textSecondary + '80'}
          keyboardType="numeric"
          style={[styles.modalInput, { backgroundColor: colors.backgroundElement, color: colors.text }]}
        />
      </CustomModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.pageMargin,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xs,
  },
  headerTitleGroup: {
    gap: 2,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.light.text,
  },
  headerSubtitle: {
    fontSize: 13,
    color: Colors.light.textSecondary,
  },
  locationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.light.turquoiseSoft,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: BorderRadius.default,
  },
  locationBadgeText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.light.primary,
  },
  filtersContainer: {
    paddingHorizontal: Spacing.pageMargin,
    paddingVertical: Spacing.sm + 3,
    gap: Spacing.sm + 3,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.outlineVariant + '40',
    backgroundColor: Colors.light.background,
  },
  filterLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pillsRowInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filterLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.light.text,
    marginRight: 4,
  },
  radiusPill: {
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: BorderRadius.default,
    backgroundColor: Colors.light.backgroundElement,
  },
  radiusPillActive: {
    backgroundColor: Colors.light.primary,
  },
  radiusPillCustom: {
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: BorderRadius.default,
    backgroundColor: Colors.light.turquoiseSoft,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 34,
  },
  radiusText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.light.textSecondary,
  },
  radiusTextCustom: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.light.primary,
  },
  radiusTextActive: {
    color: Colors.light.onPrimary,
  },
  statusPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: BorderRadius.default,
    backgroundColor: Colors.light.backgroundElement,
  },
  statusPillActive: {
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.primary,
  },
  statusPillText: {
    fontSize: 13,
    color: Colors.light.textSecondary,
  },
  statusPillTextActive: {
    color: Colors.light.primary,
    fontWeight: '600',
  },
  mapCanvas: {
    flex: 1,
    position: 'relative',
    backgroundColor: Colors.light.turquoiseSoft + '22',
  },
  mapControlsTopLeft: {
    position: 'absolute',
    left: Spacing.md,
    top: 62,
    gap: 10,
    zIndex: 10,
  },
  mapControlBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.light.card,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: Colors.light.text,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  previewSheetBottom: {
    position: 'absolute',
    bottom: Spacing.md,
    left: Spacing.pageMargin,
    right: Spacing.pageMargin,
    backgroundColor: Colors.light.card,
    borderRadius: BorderRadius.default,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    shadowColor: Colors.light.text,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 6,
    zIndex: 20,
  },
  previewImage: {
    width: 56,
    height: 56,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.light.backgroundElement,
  },
  previewInfo: {
    flex: 1,
    gap: 2,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  previewDate: {
    fontSize: 11,
    color: Colors.light.textSecondary,
  },
  previewTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.light.text,
  },
  previewLocRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  previewLocText: {
    fontSize: 12,
    color: Colors.light.textSecondary,
  },
  sheetDirectionsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.light.primary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.default,
  },
  sheetDirectionsText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.light.onPrimary,
  },
  modalSubtitle: {
    fontSize: 13,
    color: Colors.light.textSecondary,
    lineHeight: 18,
  },
  modalInput: {
    width: '100%',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.light.backgroundElement,
    fontSize: 15,
    color: Colors.light.text,
  },
});
