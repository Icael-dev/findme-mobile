import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, router, useFocusEffect } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Colors, BorderRadius, Spacing } from '@/constants/theme';
import { ItemType, ItemCategory } from '@/types';
import { Button, TextField, CustomModal } from '@/components/ui';
import { useItems } from '@/context/ItemsContext';
import { useTheme } from '@/context/ThemeContext';
import { triggerHaptic } from '@/utils/haptics';
import { ensureCameraPermission, ensureMediaLibraryPermission } from '@/services/permissions';
import { showAppModal } from '@/context/ModalContext';
import { api } from '@/services/api';
import {
  getCurrentPosition,
  reverseGeocodeAddress,
  geocodeAddressString,
  LocationCoords,
} from '@/services/location';

interface CategoryItem {
  id: string;
  label: string;
}

export default function DeclareScreen() {
  const params = useLocalSearchParams<{ type?: ItemType }>();
  const { addItem } = useItems();
  const { colors } = useTheme();
  const [type, setType] = useState<ItemType>(params.type === 'trouve' ? 'trouve' : 'perdu');
  const locationDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const locationAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (params.type === 'perdu' || params.type === 'trouve') {
      setType(params.type);
    }
  }, [params.type]);

  useEffect(() => {
    return () => {
      if (locationDebounceRef.current) clearTimeout(locationDebounceRef.current);
      locationAbortRef.current?.abort();
    };
  }, []);
  const [title, setTitle] = useState('');

  // 100% Dynamic Categories State from PostgreSQL BDD
  const [categoriesList, setCategoriesList] = useState<CategoryItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [showCategoryModal, setShowCategoryModal] = useState<boolean>(false);
  const [showNewCatInput, setShowNewCatInput] = useState<boolean>(false);
  const [newCategoryName, setNewCategoryName] = useState<string>('');

  // Publish Success Reusable Modal State
  const [showPublishSuccessModal, setShowPublishSuccessModal] = useState(false);
  const [publishedItemTitle, setPublishedItemTitle] = useState('');

  // Reusable Alert Modal State
  const [alertModal, setAlertModal] = useState<{ visible: boolean; title: string; message: string; icon?: any }>({
    visible: false,
    title: '',
    message: '',
  });

  const [location, setLocation] = useState('');
  const [userCoords, setUserCoords] = useState<LocationCoords | null>(null);
  const [selectedCoords, setSelectedCoords] = useState<LocationCoords | null>(null);
  const [description, setDescription] = useState('');
  const [secretQuestion, setSecretQuestion] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [suggestions, setSuggestions] = useState<Array<{ label: string; lat: number; lng: number }>>([]);

  useFocusEffect(
    useCallback(() => {
      getCurrentPosition().then((coords) => setUserCoords(coords)).catch(() => {});
      loadCategoriesFromBackend();
    }, [])
  );

  const loadCategoriesFromBackend = async () => {
    try {
      const remoteCats = await api.categories.getAll();
      if (remoteCats && remoteCats.length > 0) {
        const mapped = remoteCats.map((c: any) => ({
          id: c.slug || c.id.toString(),
          label: c.name,
        }));
        setCategoriesList(mapped);
        if (!selectedCategory && mapped.length > 0) {
          setSelectedCategory(mapped[0].id);
        }
      }
    } catch (e) {
      // ignore
    }
  };

  const handleChoosePhotoOption = () => {
    triggerHaptic('light');
    showAppModal({
      title: 'Ajouter une photo',
      message: 'Choisissez une option pour illustrer votre annonce :',
      icon: 'camera-outline',
      actions: [
        { text: 'Galerie Photos', variant: 'outline', icon: 'images-outline', onPress: handlePickFromGallery },
        { text: 'Prendre une Photo', variant: 'primary', icon: 'camera-outline', onPress: handleTakePhoto },
        { text: 'Annuler', variant: 'ghost' },
      ],
    });
  };

  const handlePickFromGallery = async () => {
    const granted = await ensureMediaLibraryPermission();
    if (!granted) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0].uri) {
      setImageUri(result.assets[0].uri);
    }
  };

  const handleTakePhoto = async () => {
    const granted = await ensureCameraPermission();
    if (!granted) return;

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0].uri) {
      setImageUri(result.assets[0].uri);
    }
  };

  // Debounced French Addresses & Neighborhood Suggestions API
  const handleLocationChange = (text: string) => {
    setLocation(text);
    setSelectedCoords(null);

    if (locationDebounceRef.current) {
      clearTimeout(locationDebounceRef.current);
    }
    locationAbortRef.current?.abort();

    const trimmed = text.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }

    locationDebounceRef.current = setTimeout(async () => {
      const controller = new AbortController();
      locationAbortRef.current = controller;
      try {
        let url = `https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(trimmed)}&limit=5`;
        const activeLat = userCoords?.latitude;
        const activeLng = userCoords?.longitude;
        if (activeLat && activeLng) {
          url += `&lat=${activeLat}&lon=${activeLng}`;
        }

        const res = await fetch(url, { signal: controller.signal });
        const data = await res.json();
        if (data && data.features && data.features.length > 0) {
          const fetchedSuggestions = data.features.map((f: any) => ({
            label: `${f.properties.name || f.properties.label}, ${f.properties.city || f.properties.postcode || ''}`.replace(/,\s*$/, ''),
            lat: f.geometry.coordinates[1],
            lng: f.geometry.coordinates[0],
          }));
          setSuggestions(fetchedSuggestions);
          return;
        }
        setSuggestions([]);
      } catch (e: any) {
        if (e?.name !== 'AbortError') {
          setSuggestions([]);
        }
      }
    }, 350);
  };

  const handleSelectSuggestion = (item: { label: string; lat: number; lng: number }) => {
    triggerHaptic('light');
    setLocation(item.label);
    setSelectedCoords({ latitude: item.lat, longitude: item.lng });
    setSuggestions([]);
  };

  const handleUseCurrentLocation = async () => {
    triggerHaptic('medium');
    setIsLocating(true);
    try {
      const coords = await getCurrentPosition();
      if (coords) {
        const placeName = await reverseGeocodeAddress(coords.latitude, coords.longitude);
        setLocation(placeName);
        setSelectedCoords(coords);
        setSuggestions([]);
      } else {
        showAppModal({
          title: 'GPS désactivé',
          message:
            'Activez la géolocalisation dans les paramètres pour renseigner automatiquement votre position.',
          icon: 'location-outline',
          cancelText: 'Annuler',
          confirmText: 'Paramètres',
          onConfirm: () => router.push('/settings'),
        });
      }
    } catch {
      showAppModal({
        title: 'Position indisponible',
        message:
          'Impossible de récupérer votre position GPS pour le moment. Vérifiez que la géolocalisation est bien activée dans les paramètres.',
        icon: 'location-outline',
        cancelText: 'Fermer',
        confirmText: 'Paramètres',
        onConfirm: () => router.push('/settings'),
      });
    } finally {
      setIsLocating(false);
    }
  };

  // Select category from Modal & move to 1st position on main page
  const handleSelectCategoryFromModal = (catId: string) => {
    triggerHaptic('selection');
    setSelectedCategory(catId);

    setCategoriesList((prev) => {
      const selectedObj = prev.find((c) => c.id === catId);
      if (!selectedObj) return prev;
      const remaining = prev.filter((c) => c.id !== catId);
      return [selectedObj, ...remaining];
    });

    setShowCategoryModal(false);
  };

  const handleAddNewCategory = async () => {
    if (!newCategoryName.trim()) {
      setAlertModal({
        visible: true,
        title: 'Champs requis',
        message: 'Veuillez saisir un nom pour la nouvelle catégorie.',
        icon: 'alert-circle-outline',
      });
      return;
    }
    triggerHaptic('success');
    const name = newCategoryName.trim();
    const formattedId = name.toLowerCase().replace(/[^a-z0-9]/g, '_');
    const newCatItem: CategoryItem = {
      id: formattedId,
      label: name,
    };

    // Save to PostgreSQL backend
    try {
      await api.categories.create(name);
    } catch (e) {
      // fallback
    }

    setCategoriesList((prev) => [newCatItem, ...prev]);
    setSelectedCategory(formattedId);

    setNewCategoryName('');
    setShowNewCatInput(false);
    setShowCategoryModal(false);
  };

  const handleSubmit = async () => {
    if (!title.trim() || !location.trim()) {
      setAlertModal({
        visible: true,
        title: 'Champs requis',
        message: "Veuillez au moins indiquer le nom et le lieu de l'objet.",
        icon: 'alert-circle-outline',
      });
      return;
    }

    if (!selectedCategory.trim()) {
      setAlertModal({
        visible: true,
        title: 'Catégorie requise',
        message: "Veuillez sélectionner ou créer une catégorie pour votre annonce.",
        icon: 'grid-outline',
      });
      return;
    }

    triggerHaptic('success');
    setIsSubmitting(true);

    try {
      let coords = selectedCoords;
      if (!coords) {
        coords = await geocodeAddressString(location.trim());
      }

      const createdItem = await addItem({
        title: title.trim(),
        category: selectedCategory as ItemCategory,
        type,
        location: location.trim(),
        latitude: coords?.latitude,
        longitude: coords?.longitude,
        description: description.trim() || 'Description de la déclaration.',
        image: imageUri || '',
        secretQuestion: secretQuestion.trim() || undefined,
      });

      setPublishedItemTitle(createdItem.title);
      setShowPublishSuccessModal(true);
    } catch (error: any) {
      setAlertModal({
        visible: true,
        title: 'Erreur de publication',
        message: error?.message || "Impossible de publier l'annonce. Vérifiez votre connexion au serveur.",
        icon: 'close-circle-outline',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Déclarer un objet</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Type Toggle: Perdu / Trouvé */}
        <View style={[styles.toggleContainer, { backgroundColor: colors.backgroundElement }]}>
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => {
              triggerHaptic('selection');
              setType('perdu');
            }}
            style={[styles.toggleBtn, type === 'perdu' && [styles.toggleBtnActive, { backgroundColor: colors.card }]]}
          >
            <Text style={[styles.toggleText, { color: colors.textSecondary }, type === 'perdu' && [styles.toggleTextActive, { color: colors.text }]]}>
              Perdu
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => {
              triggerHaptic('selection');
              setType('trouve');
            }}
            style={[styles.toggleBtn, type === 'trouve' && [styles.toggleBtnActive, { backgroundColor: colors.card }]]}
          >
            <Text style={[styles.toggleText, { color: colors.textSecondary }, type === 'trouve' && [styles.toggleTextActive, { color: colors.text }]]}>
              Trouvé
            </Text>
          </TouchableOpacity>
        </View>

        {/* Photo Upload Zone */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={handleChoosePhotoOption}
          style={[styles.photoBox, { backgroundColor: colors.turquoiseSoft + '44', borderColor: colors.primaryContainer }, imageUri ? [styles.photoBoxSelected, { backgroundColor: colors.card }] : null]}
        >
          {imageUri ? (
            <View style={styles.previewContainer}>
              <Image source={{ uri: imageUri }} style={styles.imagePreview} contentFit="cover" />
              <View style={styles.changeOverlay}>
                <Ionicons name="camera" size={18} color="#FFF" />
                <Text style={styles.changeText}>Modifier la photo</Text>
              </View>
            </View>
          ) : (
            <>
              <View style={[styles.photoIconCircle, { backgroundColor: colors.card }]}>
                <Ionicons name="camera-outline" size={24} color={colors.primary} />
              </View>
              <Text style={[styles.photoTitle, { color: colors.text }]}>Ajouter une photo (Optionnel)</Text>
              <Text style={[styles.photoSubtitle, { color: colors.textSecondary }]}>Prenez une photo ou importez depuis la galerie</Text>
            </>
          )}
        </TouchableOpacity>

        {/* Form Inputs */}
        <TextField
          label="Nom de l'objet"
          value={title}
          onChangeText={setTitle}
          placeholder="Ex. Trousseau de clés, Sac à dos..."
        />

        {/* Category Selection Chips with Pop-up Trigger Button */}
        <View style={styles.formGroup}>
          <Text style={[styles.label, { color: colors.text }]}>Catégorie</Text>

          <View style={styles.categoryWrap}>
            {categoriesList.slice(0, 5).map((cat) => {
              const isSelected = selectedCategory === cat.id;
              return (
                <TouchableOpacity
                  key={cat.id}
                  activeOpacity={0.8}
                  onPress={() => {
                    triggerHaptic('selection');
                    setSelectedCategory(cat.id);
                  }}
                  style={[
                    styles.catOption,
                    { backgroundColor: colors.card, borderColor: colors.outlineVariant },
                    isSelected && { backgroundColor: colors.primary, borderColor: colors.primary },
                  ]}
                >
                  <Text
                    style={[
                      styles.catOptionText,
                      { color: colors.textSecondary },
                      isSelected && { color: colors.onPrimary },
                    ]}
                  >
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              );
            })}

            {/* Modal Trigger Chip */}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                triggerHaptic('light');
                setShowCategoryModal(true);
              }}
              style={[styles.catOptionMore, { backgroundColor: colors.turquoiseSoft }]}
            >
              <Ionicons name="apps" size={14} color={colors.primary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Location Input with Auto-GPS & Real-Time Suggestions */}
        <View style={styles.formGroup}>
          <View style={styles.locationHeaderRow}>
            <Text style={[styles.label, { color: colors.text }]}>Lieu (Zone approximative)</Text>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleUseCurrentLocation}
              disabled={isLocating}
              style={[styles.gpsChip, { backgroundColor: colors.turquoiseSoft }]}
            >
              <Ionicons name="locate" size={15} color={colors.primary} />
              <Text style={[styles.gpsChipText, { color: colors.primary }]}>
                {isLocating ? 'Localisation...' : 'Ma position GPS'}
              </Text>
            </TouchableOpacity>
          </View>

          <TextField
            icon="location-outline"
            value={location}
            onChangeText={handleLocationChange}
            placeholder="Quartier, commune ou ville..."
          />

          {/* Real-time Location Suggestions Dropdown */}
          {suggestions.length > 0 && (
            <View style={[styles.suggestionsCard, { backgroundColor: colors.card, borderColor: colors.outlineVariant + '60' }]}>
              <Text style={[styles.suggestionsHeader, { color: colors.textSecondary }]}>Suggestions de lieux (France) :</Text>
              {suggestions.map((item, index) => (
                <TouchableOpacity
                  key={index}
                  activeOpacity={0.8}
                  onPress={() => handleSelectSuggestion(item)}
                  style={[styles.suggestionRow, { backgroundColor: colors.backgroundElement + '66' }]}
                >
                  <Ionicons name="location-sharp" size={16} color={colors.primary} />
                  <Text style={[styles.suggestionText, { color: colors.text }]}>{item.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Description Input */}
        <TextField
          label="Description détaillée"
          value={description}
          onChangeText={setDescription}
          placeholder="Marque, couleur, détails caractéristiques..."
          multiline
          numberOfLines={3}
        />

        {/* Anti-Fraud Secret Question */}
        <TextField
          label="Question anti-fraude (Optionnelle)"
          icon="shield-checkmark-outline"
          value={secretQuestion}
          onChangeText={setSecretQuestion}
          placeholder="Ex. Quelle est la couleur de la doublure ?"
        />

        {/* Submit Button */}
        <Button
          title="Publier l'annonce"
          onPress={handleSubmit}
          loading={isSubmitting}
          size="lg"
          style={{ marginTop: Spacing.sm }}
        />
      </ScrollView>

      {/* REUSABLE PUBLISH SUCCESS POP-UP MODAL */}
      <CustomModal
        visible={showPublishSuccessModal}
        onClose={() => {
          setShowPublishSuccessModal(false);
          router.replace('/(tabs)/map');
        }}
        title="🎉 Annonce publiée !"
        message={`Votre annonce "${publishedItemTitle}" a été enregistrée avec succès dans la base de données.`}
        icon="checkmark-circle-outline"
        confirmText="Voir sur la Carte"
        onConfirm={() => {
          setShowPublishSuccessModal(false);
          router.replace('/(tabs)/map');
        }}
      />

      {/* REUSABLE ALERT MODAL */}
      <CustomModal
        visible={alertModal.visible}
        onClose={() => setAlertModal((prev) => ({ ...prev, visible: false }))}
        title={alertModal.title}
        message={alertModal.message}
        icon={alertModal.icon || 'alert-circle-outline'}
        confirmText="J'ai compris"
      />

      {/* REUSABLE CATEGORY SELECTION POP-UP MODAL */}
      <CustomModal
        visible={showCategoryModal}
        onClose={() => setShowCategoryModal(false)}
        title="Choisir une catégorie"
        icon="apps-outline"
        confirmText="Fermer"
      >
        <ScrollView contentContainerStyle={styles.categoryGridScroll}>
          <View style={styles.categoryGrid}>
            {categoriesList.map((cat) => {
              const isSelected = selectedCategory === cat.id;
              return (
                <TouchableOpacity
                  key={cat.id}
                  activeOpacity={0.85}
                  onPress={() => handleSelectCategoryFromModal(cat.id)}
                  style={[
                    styles.gridCatPill,
                    { backgroundColor: colors.backgroundElement, borderColor: colors.outlineVariant + '60' },
                    isSelected && { backgroundColor: colors.primary, borderColor: colors.primary },
                  ]}
                >
                  <Text
                    style={[
                      styles.gridCatText,
                      { color: colors.text },
                      isSelected && { color: colors.onPrimary },
                    ]}
                  >
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              );
            })}

            {/* Drawn (+) Add Custom Category Button at bottom right */}
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                triggerHaptic('light');
                setShowNewCatInput(!showNewCatInput);
              }}
              style={[styles.gridCatPillAdd, { backgroundColor: colors.primary }]}
            >
              <Ionicons name={showNewCatInput ? "close" : "add"} size={22} color={colors.onPrimary} />
            </TouchableOpacity>
          </View>
        </ScrollView>

        {/* Add Custom Category Box inside Modal */}
        {showNewCatInput && (
          <View
            style={[
              styles.addCategoryBox,
              {
                backgroundColor: colors.backgroundElement,
                borderWidth: 1,
                borderColor: colors.outlineVariant + '60',
              },
            ]}
          >
            <Text style={[styles.addCategoryTitle, { color: colors.text }]}>Créer une catégorie :</Text>
            <View style={styles.addCategoryRow}>
              <TextInput
                value={newCategoryName}
                onChangeText={setNewCategoryName}
                placeholder="Ex. Vélo, Doudou, Drone..."
                placeholderTextColor={colors.textSecondary + '99'}
                style={[
                  styles.addCategoryInput,
                  {
                    backgroundColor: colors.card,
                    color: colors.text,
                    borderWidth: 1,
                    borderColor: colors.outlineVariant + '80',
                  },
                ]}
              />
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleAddNewCategory}
                style={[styles.addCategorySubmitBtn, { backgroundColor: colors.primary }]}
              >
                <Ionicons name="checkmark" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>
        )}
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
    paddingHorizontal: Spacing.pageMargin,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.light.text,
  },
  scrollContent: {
    paddingHorizontal: Spacing.pageMargin,
    paddingBottom: Spacing.xl * 2,
    gap: Spacing.xl,
  },
  toggleContainer: {
    flexDirection: 'row',
    backgroundColor: Colors.light.backgroundElement,
    borderRadius: BorderRadius.md,
    padding: 4,
    gap: 4,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: BorderRadius.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleBtnActive: {
    backgroundColor: Colors.light.card,
    shadowColor: Colors.light.text,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 1,
  },
  toggleText: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.light.textSecondary,
  },
  toggleTextActive: {
    color: Colors.light.text,
  },
  photoBox: {
    width: '100%',
    borderRadius: BorderRadius.default,
    backgroundColor: Colors.light.turquoiseSoft + '66',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: Colors.light.primaryContainer,
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    overflow: 'hidden',
  },
  photoBoxSelected: {
    backgroundColor: Colors.light.card,
    borderColor: Colors.light.secondary,
    padding: 0,
    borderStyle: 'solid',
  },
  previewContainer: {
    width: '100%',
    aspectRatio: 16 / 9,
    position: 'relative',
  },
  imagePreview: {
    width: '100%',
    height: '100%',
  },
  changeOverlay: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.default,
  },
  changeText: {
    fontSize: 12,
    color: '#FFF',
    fontWeight: '600',
  },
  photoIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.light.card,
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.light.text,
  },
  photoSubtitle: {
    fontSize: 13,
    color: Colors.light.textSecondary,
    textAlign: 'center',
  },
  formGroup: {
    gap: Spacing.xs,
  },
  locationHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  gpsChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.light.turquoiseSoft,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: BorderRadius.default,
  },
  gpsChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.light.primary,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.light.text,
  },
  suggestionsCard: {
    backgroundColor: Colors.light.card,
    borderRadius: BorderRadius.default,
    padding: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.light.outlineVariant + '60',
    marginTop: 4,
    gap: 2,
  },
  suggestionsHeader: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.light.textSecondary,
    marginBottom: 4,
    paddingHorizontal: 8,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    paddingVertical: Spacing.sm - 2,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.light.backgroundElement + '66',
  },
  suggestionText: {
    fontSize: 13,
    fontWeight: '500',
    color: Colors.light.text,
  },
  categoryWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  catOption: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: BorderRadius.default,
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.outlineVariant,
  },
  catOptionMore: {
    width: 38,
    height: 38,
    borderRadius: BorderRadius.default,
    backgroundColor: Colors.light.turquoiseSoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  catOptionSelected: {
    backgroundColor: Colors.light.primary,
    borderColor: Colors.light.primary,
  },
  catOptionText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.light.textSecondary,
  },
  catOptionTextSelected: {
    color: Colors.light.onPrimary,
  },
  categoryGridScroll: {
    paddingVertical: Spacing.sm,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  gridCatPill: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: BorderRadius.default,
    backgroundColor: Colors.light.backgroundElement,
    borderWidth: 1,
    borderColor: Colors.light.outlineVariant + '60',
  },
  gridCatPillSelected: {
    backgroundColor: Colors.light.primary,
    borderColor: Colors.light.primary,
  },
  gridCatPillAdd: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.default,
    backgroundColor: Colors.light.primary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: Colors.light.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3,
  },
  gridCatText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.light.text,
  },
  gridCatTextSelected: {
    color: Colors.light.onPrimary,
  },
  addCategoryBox: {
    backgroundColor: Colors.light.turquoiseSoft,
    padding: Spacing.md,
    borderRadius: BorderRadius.default,
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  addCategoryTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.light.primary,
  },
  addCategoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  addCategoryInput: {
    flex: 1,
    backgroundColor: Colors.light.card,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm - 2,
    borderRadius: BorderRadius.sm,
    fontSize: 14,
    color: Colors.light.text,
  },
  addCategorySubmitBtn: {
    width: 38,
    height: 38,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.light.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
