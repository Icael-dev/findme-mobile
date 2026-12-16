import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Colors, BorderRadius, Spacing } from '@/constants/theme';
import { ItemCard } from '@/components/ui/ItemCard';
import { ItemCardSkeletonGrid } from '@/components/ui/Skeleton';
import { useItems } from '@/context/ItemsContext';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { triggerHaptic } from '@/utils/haptics';
import { api } from '@/services/api';
import { ensureCameraPermission, ensureMediaLibraryPermission } from '@/services/permissions';
import { showAppModal } from '@/context/ModalContext';
import {
  getCurrentPosition,
  reverseGeocodeAddress,
  subscribeLocationChange,
} from '@/services/location';

export default function ProfileScreen() {
  const { items, chatThreads, isLoadingData, refreshData } = useItems();
  const { user, logout, updateProfile } = useAuth();
  const { colors } = useTheme();
  const [activeTab, setActiveTab] = useState<'all' | 'active' | 'resolu'>('all');
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isUpdatingLocation, setIsUpdatingLocation] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const isLocationUnset =
    !user?.location ||
    user.location.trim() === '' ||
    user.location.trim().toLowerCase() === 'localisation non définie';

  const syncProfileLocationFromGps = async (silent: boolean) => {
    setIsUpdatingLocation(true);
    try {
      const coords = await getCurrentPosition();
      if (!coords) {
        if (!silent) {
          showAppModal({
            title: 'GPS désactivé',
            message:
              'Activez la géolocalisation dans les paramètres pour détecter automatiquement votre ville, ou renseignez-la manuellement dans Informations personnelles.',
            icon: 'location-outline',
            cancelText: 'Annuler',
            confirmText: 'Paramètres',
            onConfirm: () => router.push('/settings'),
          });
        }
        return;
      }
      const placeName = await reverseGeocodeAddress(coords.latitude, coords.longitude);
      if (placeName && placeName.trim()) {
        const updatedUser = await api.auth.updateProfile({ location: placeName.trim() });
        updateProfile(updatedUser);
        if (!silent) triggerHaptic('success');
      }
    } catch {
      if (!silent) {
        showAppModal({
          title: 'Localisation indisponible',
          message: 'Impossible de mettre à jour votre ville pour le moment.',
          icon: 'location-outline',
        });
      }
    } finally {
      setIsUpdatingLocation(false);
    }
  };

  useEffect(() => {
    if (isLocationUnset) {
      syncProfileLocationFromGps(true);
    }
    const unsubscribe = subscribeLocationChange(() => {
      if (isLocationUnset) {
        syncProfileLocationFromGps(true);
      }
    });
    return unsubscribe;
  }, [isLocationUnset]);

  const currentUserData = user || {
    name: 'Membre FindMe',
    email: '',
    location: '',
    avatar: '',
    isVerified: false,
  };

  const userItems = items.filter((i) =>
    user?.id
      ? i.userId === user.id || i.user?.id === user.id
      : i.user.name === currentUserData.name
  );

  const resolvedCount = userItems.filter((i) => i.type === 'resolu').length;
  const unreadMessagesCount = chatThreads.filter((t) => t.unread).length;

  const filteredUserItems = userItems.filter((item) => {
    if (activeTab === 'active') return item.type !== 'resolu';
    if (activeTab === 'resolu') return item.type === 'resolu';
    return true;
  });

  const uploadNewAvatar = async (pickedUri: string) => {
    setAvatarUri(pickedUri);
    setIsUploadingAvatar(true);
    try {
      const updatedUser = await api.auth.updateProfile({ avatarUri: pickedUri });
      updateProfile(updatedUser);
      triggerHaptic('success');
      setShowAvatarModal(false);
    } catch (error: any) {
      showAppModal({
        title: 'Erreur',
        message: error?.message || "Impossible d'enregistrer votre photo de profil.",
        icon: 'alert-circle-outline',
      });
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handlePickAvatarFromGallery = async () => {
    triggerHaptic('light');
    const granted = await ensureMediaLibraryPermission();
    if (!granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      await uploadNewAvatar(result.assets[0].uri);
    }
  };

  const handleTakeAvatarWithCamera = async () => {
    triggerHaptic('light');
    const granted = await ensureCameraPermission();
    if (!granted) return;
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      await uploadNewAvatar(result.assets[0].uri);
    }
  };

  const handleRefresh = async () => {
    triggerHaptic('light');
    setRefreshing(true);
    try {
      await refreshData();
    } finally {
      setRefreshing(false);
    }
  };

  const handleLogoutPress = () => {
    triggerHaptic('medium');
    showAppModal({
      title: 'Déconnexion',
      message: 'Êtes-vous sûr de vouloir vous déconnecter de votre compte FindMe ?',
      icon: 'log-out-outline',
      cancelText: 'Annuler',
      confirmText: 'Déconnexion',
      confirmVariant: 'danger',
      onConfirm: async () => {
        await logout();
        router.replace('/login');
      },
    });
  };

  const cardDynamicStyle = {
    backgroundColor: colors.card,
    borderColor: colors.outlineVariant + '40',
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Profil</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        bounces={true}
        alwaysBounceVertical={true}
        overScrollMode="always"
        decelerationRate="normal"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* User Identity Card */}
        <View style={[styles.identityCard, cardDynamicStyle]}>
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => {
              triggerHaptic('light');
              setShowAvatarModal(true);
            }}
            style={styles.avatarWrap}
          >
            {avatarUri || currentUserData.avatar ? (
              <Image
                source={{ uri: avatarUri || currentUserData.avatar }}
                style={[styles.avatar, { borderColor: colors.primary }]}
                contentFit="cover"
              />
            ) : (
              <View style={[styles.avatarInitialsBg, { backgroundColor: colors.turquoiseSoft }]}>
                <Text style={[styles.avatarInitialsText, { color: colors.primary }]}>
                  {currentUserData.name?.[0]?.toUpperCase() || 'F'}
                </Text>
              </View>
            )}
            <View style={[styles.avatarCameraBadge, { backgroundColor: colors.primary, borderColor: colors.card }]}>
              <Ionicons name="camera" size={13} color="#FFFFFF" />
            </View>
          </TouchableOpacity>

          <View style={styles.identityDetails}>
            <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
              {currentUserData.name}
            </Text>

            <TouchableOpacity
              activeOpacity={0.75}
              disabled={isUpdatingLocation}
              onPress={() => {
                triggerHaptic('light');
                syncProfileLocationFromGps(false);
              }}
              style={styles.locationRow}
            >
              <Ionicons
                name={isLocationUnset ? 'locate-outline' : 'location-outline'}
                size={15}
                color={colors.primary}
              />
              <Text
                style={[
                  styles.location,
                  { color: isLocationUnset ? colors.primary : colors.textSecondary },
                ]}
                numberOfLines={1}
              >
                {isUpdatingLocation
                  ? 'Détection de votre ville...'
                  : isLocationUnset
                    ? 'Définir ma localisation'
                    : currentUserData.location}
              </Text>
            </TouchableOpacity>

            {currentUserData.isVerified ? (
              <View style={[styles.verifiedBadge, { backgroundColor: colors.turquoiseSoft }]}>
                <Ionicons name="shield-checkmark" size={13} color={colors.primary} />
                <Text style={[styles.verifiedText, { color: colors.primary }]}>Membre certifié</Text>
              </View>
            ) : (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  triggerHaptic('light');
                  router.push('/settings');
                }}
                style={[
                  styles.verifiedBadge,
                  {
                    backgroundColor: colors.backgroundElement,
                    borderWidth: 1,
                    borderColor: colors.outlineVariant + '60',
                  },
                ]}
              >
                <Ionicons name="shield-outline" size={13} color={colors.textSecondary} />
                <Text style={[styles.verifiedText, { color: colors.textSecondary }]}>
                  Non vérifié · Certifier
                </Text>
                <Ionicons name="chevron-forward" size={12} color={colors.textSecondary} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Member Dashboard Stats Bar */}
        <View style={[styles.statsCard, cardDynamicStyle]}>
          <View style={styles.statBox}>
            <Text style={[styles.statNumber, { color: colors.text }]}>{userItems.length}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Annonces</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.outlineVariant + '60' }]} />
          <View style={styles.statBox}>
            <Text style={[styles.statNumber, { color: colors.text }]}>{resolvedCount}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Restitués</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.outlineVariant + '60' }]} />
          <View style={styles.statBox}>
            <Text style={[styles.statNumber, { color: colors.text }]}>{chatThreads.length}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Discussions</Text>
          </View>
        </View>

        {/* Quick Navigation Links */}
        <View style={[styles.linksCard, cardDynamicStyle]}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              triggerHaptic('light');
              router.push('/messages');
            }}
            style={styles.linkRow}
          >
            <View style={styles.linkLeft}>
              <View style={[styles.linkIconBg, { backgroundColor: colors.turquoiseSoft }]}>
                <Ionicons name="chatbubble-outline" size={18} color={colors.primary} />
              </View>
              <Text style={[styles.linkLabel, { color: colors.text }]}>Messagerie</Text>
            </View>
            <View style={styles.linkRight}>
              {unreadMessagesCount > 0 && (
                <View style={[styles.countBadge, { backgroundColor: colors.primary }]}>
                  <Text style={styles.countText}>{unreadMessagesCount}</Text>
                </View>
              )}
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </View>
          </TouchableOpacity>

          <View style={[styles.divider, { backgroundColor: colors.outlineVariant + '40' }]} />

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              triggerHaptic('light');
              router.push('/notifications');
            }}
            style={styles.linkRow}
          >
            <View style={styles.linkLeft}>
              <View style={[styles.linkIconBg, { backgroundColor: colors.turquoiseSoft }]}>
                <Ionicons name="notifications-outline" size={18} color={colors.primary} />
              </View>
              <Text style={[styles.linkLabel, { color: colors.text }]}>Notifications</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
          </TouchableOpacity>

          <View style={[styles.divider, { backgroundColor: colors.outlineVariant + '40' }]} />

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              triggerHaptic('light');
              router.push('/settings');
            }}
            style={styles.linkRow}
          >
            <View style={styles.linkLeft}>
              <View style={[styles.linkIconBg, { backgroundColor: colors.turquoiseSoft }]}>
                <Ionicons name="settings-outline" size={18} color={colors.primary} />
              </View>
              <Text style={[styles.linkLabel, { color: colors.text }]}>Paramètres</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* My Listings Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Mes annonces ({filteredUserItems.length})</Text>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.push({ pathname: '/declare' })}
              style={[styles.newAddBtn, { backgroundColor: colors.turquoiseSoft }]}
            >
              <Ionicons name="add" size={14} color={colors.primary} />
              <Text style={[styles.newAddBtnText, { color: colors.primary }]}>Déclarer</Text>
            </TouchableOpacity>
          </View>

          {/* Filter Pills for My Listings */}
          <View style={styles.pillsRow}>
            {[
              { id: 'all', label: 'Toutes' },
              { id: 'active', label: 'Actives' },
              { id: 'resolu', label: 'Restituées' },
            ].map((p) => (
              <TouchableOpacity
                key={p.id}
                activeOpacity={0.8}
                onPress={() => {
                  triggerHaptic('selection');
                  setActiveTab(p.id as any);
                }}
                style={[
                  styles.pill,
                  { backgroundColor: colors.backgroundElement },
                  activeTab === p.id && { backgroundColor: colors.primary },
                ]}
              >
                <Text
                  style={[
                    styles.pillText,
                    { color: colors.textSecondary },
                    activeTab === p.id && { color: colors.onPrimary },
                  ]}
                >
                  {p.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {isLoadingData && userItems.length === 0 ? (
            <ItemCardSkeletonGrid count={2} />
          ) : filteredUserItems.length > 0 ? (
            <View style={styles.grid}>
              {filteredUserItems.map((item) => (
                <ItemCard key={item.id} item={item} />
              ))}
            </View>
          ) : (
            <View style={[styles.emptyCard, cardDynamicStyle]}>
              <Ionicons name="folder-open-outline" size={32} color={colors.primary} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>Aucune annonce publiée</Text>
              <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
                Vos annonces publiées apparaîtront automatiquement ici.
              </Text>
            </View>
          )}
        </View>

        {/* Logout Button */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleLogoutPress}
          style={[styles.logoutBtn, { backgroundColor: colors.card, borderColor: colors.error + '40' }]}
        >
          <Ionicons name="log-out-outline" size={18} color={colors.error} />
          <Text style={[styles.logoutText, { color: colors.error }]}>Se déconnecter</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* AVATAR PREVIEW & EDIT MODAL */}
      <Modal
        visible={showAvatarModal}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => {
          if (!isUploadingAvatar) setShowAvatarModal(false);
        }}
      >
        <View style={styles.avatarModalOverlay}>
          <View style={[styles.avatarModalCard, { backgroundColor: colors.card }]}>
            <View style={styles.avatarModalHeader}>
              <Text style={[styles.avatarModalTitle, { color: colors.text }]}>Photo de profil</Text>
              <TouchableOpacity
                activeOpacity={0.8}
                disabled={isUploadingAvatar}
                onPress={() => setShowAvatarModal(false)}
                style={[styles.avatarModalCloseBtn, { backgroundColor: colors.backgroundElement }]}
              >
                <Ionicons name="close" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.avatarPreviewFrame}>
              {avatarUri || currentUserData.avatar ? (
                <Image
                  source={{ uri: avatarUri || currentUserData.avatar }}
                  style={[styles.avatarLarge, { borderColor: colors.primary }]}
                  contentFit="cover"
                />
              ) : (
                <View style={[styles.avatarLargeInitials, { backgroundColor: colors.turquoiseSoft, borderColor: colors.primary }]}>
                  <Text style={[styles.avatarLargeInitialsText, { color: colors.primary }]}>
                    {currentUserData.name?.[0]?.toUpperCase() || 'F'}
                  </Text>
                </View>
              )}

              {isUploadingAvatar && (
                <View style={styles.avatarUploadOverlay}>
                  <ActivityIndicator size="large" color="#FFFFFF" />
                </View>
              )}
            </View>

            <Text style={[styles.avatarModalName, { color: colors.text }]}>{currentUserData.name}</Text>

            <View style={styles.avatarModalActions}>
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={isUploadingAvatar}
                onPress={handleTakeAvatarWithCamera}
                style={[styles.avatarActionBtn, { backgroundColor: colors.primary }]}
              >
                <Ionicons name="camera-outline" size={18} color="#FFFFFF" />
                <Text style={styles.avatarActionBtnPrimaryText}>Prendre une photo</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                disabled={isUploadingAvatar}
                onPress={handlePickAvatarFromGallery}
                style={[styles.avatarActionBtn, { backgroundColor: colors.turquoiseSoft }]}
              >
                <Ionicons name="images-outline" size={18} color={colors.primary} />
                <Text style={[styles.avatarActionBtnSecondaryText, { color: colors.primary }]}>
                  Choisir dans la galerie
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
    paddingBottom: 140,
    gap: Spacing.section,
  },
  identityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    backgroundColor: Colors.light.card,
    borderRadius: BorderRadius.default,
    borderWidth: 1,
    padding: Spacing.lg,
    shadowColor: Colors.light.text,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 2,
  },
  avatarWrap: {
    position: 'relative',
  },
  avatar: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: Colors.light.backgroundElement,
    borderWidth: 2,
    borderColor: Colors.light.primary,
  },
  avatarInitialsBg: {
    width: 70,
    height: 70,
    borderRadius: 35,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitialsText: {
    fontSize: 24,
    fontWeight: '800',
  },
  avatarCameraBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.light.primary,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  identityDetails: {
    gap: 5,
    flex: 1,
  },
  name: {
    fontSize: 19,
    fontWeight: '700',
    color: Colors.light.text,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
  },
  location: {
    fontSize: 13.5,
    color: Colors.light.textSecondary,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: Colors.light.turquoiseSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: BorderRadius.default,
    marginTop: 2,
  },
  verifiedText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: Colors.light.primary,
  },
  statsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: Colors.light.card,
    borderRadius: BorderRadius.default,
    paddingVertical: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.light.outlineVariant + '40',
    shadowColor: Colors.light.text,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 2,
  },
  statBox: {
    alignItems: 'center',
    gap: 2,
  },
  statNumber: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.light.text,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statLabel: {
    fontSize: 12,
    color: Colors.light.textSecondary,
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: Colors.light.outlineVariant + '60',
  },
  linksCard: {
    backgroundColor: Colors.light.card,
    borderRadius: BorderRadius.default,
    borderWidth: 1,
    borderColor: Colors.light.outlineVariant + '40',
    shadowColor: Colors.light.text,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 2,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md + 2,
  },
  linkLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  linkIconBg: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  linkLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.light.text,
  },
  linkRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  countBadge: {
    backgroundColor: Colors.light.primary,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
  },
  countText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.light.onPrimary,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.light.outlineVariant + '40',
  },
  section: {
    gap: Spacing.sm,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.light.text,
  },
  newAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.light.turquoiseSoft,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: BorderRadius.default,
  },
  newAddBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.light.primary,
  },
  pillsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: BorderRadius.default,
    backgroundColor: Colors.light.backgroundElement,
  },
  pillActive: {
    backgroundColor: Colors.light.primary,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.light.textSecondary,
  },
  pillTextActive: {
    color: Colors.light.onPrimary,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: Spacing.md,
    marginTop: 4,
  },
  emptyCard: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    backgroundColor: Colors.light.card,
    borderRadius: BorderRadius.default,
    borderWidth: 1,
    borderColor: Colors.light.outlineVariant + '40',
    gap: Spacing.xs,
    marginTop: 4,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.light.text,
  },
  emptySubtitle: {
    fontSize: 12,
    color: Colors.light.textSecondary,
    textAlign: 'center',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.light.card,
    borderRadius: BorderRadius.default,
    paddingVertical: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.light.error + '40',
    marginTop: Spacing.sm,
  },
  logoutText: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.light.error,
  },
  avatarModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(6, 11, 18, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.pageMargin,
  },
  avatarModalCard: {
    width: '100%',
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
  },
  avatarModalHeader: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  avatarModalTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  avatarModalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarPreviewFrame: {
    position: 'relative',
    marginTop: Spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLarge: {
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 3,
    backgroundColor: Colors.light.backgroundElement,
  },
  avatarLargeInitials: {
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLargeInitialsText: {
    fontSize: 72,
    fontWeight: '700',
  },
  avatarUploadOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 110,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarModalName: {
    fontSize: 16,
    fontWeight: '700',
  },
  avatarModalActions: {
    width: '100%',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  avatarActionBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: BorderRadius.default,
  },
  avatarActionBtnPrimaryText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  avatarActionBtnSecondaryText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
