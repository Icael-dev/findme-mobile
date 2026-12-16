import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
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
import { SearchInput } from '@/components/ui/SearchInput';
import { ItemCard } from '@/components/ui/ItemCard';
import { ItemCardSkeletonGrid } from '@/components/ui/Skeleton';
import { ItemType } from '@/types';
import { triggerHaptic } from '@/utils/haptics';
import { getCurrentPosition, reverseGeocodeAddress, subscribeLocationChange } from '@/services/location';

export default function HomeScreen() {
  const { items, notifications, isLoadingData, refreshData } = useItems();
  const { user, isLoggedIn } = useAuth();
  const { colors } = useTheme();
  const [userLocationName, setUserLocationName] = useState<string>('GPS désactivé');
  const [feedType, setFeedType] = useState<'all' | ItemType>('all');
  const [refreshing, setRefreshing] = useState(false);

  const unreadNotifCount = notifications.filter((n) => !n.read).length;

  useFocusEffect(
    useCallback(() => {
      if (!isLoggedIn) return;
      initLocationName();
    }, [isLoggedIn])
  );

  useEffect(() => {
    if (!isLoggedIn) return;
    const unsubLocation = subscribeLocationChange(() => {
      initLocationName();
    });
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        initLocationName();
      }
    });
    return () => {
      unsubLocation();
      appStateSub.remove();
    };
  }, [isLoggedIn]);

  const initLocationName = async () => {
    try {
      const coords = await getCurrentPosition();
      if (coords) {
        const name = await reverseGeocodeAddress(coords.latitude, coords.longitude);
        setUserLocationName(name);
      } else {
        setUserLocationName('GPS désactivé');
      }
    } catch (e) {
      setUserLocationName('GPS désactivé');
    }
  };

  const handleRefresh = async () => {
    triggerHaptic('light');
    setRefreshing(true);
    try {
      await Promise.all([refreshData(), initLocationName()]);
    } catch (e) {
      // ignore
    } finally {
      setRefreshing(false);
    }
  };

  const filteredFeedItems = items.filter((item) => {
    if (feedType === 'all') return true;
    return item.type === feedType;
  });

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      {/* FIXED TOP HEADER SECTION (Avatar + Greeting + Location + Notifications + Search) */}
      <View style={[styles.fixedHeaderContainer, { backgroundColor: colors.background, borderBottomColor: colors.outlineVariant + '30' }]}>
        <View style={styles.header}>
          <View style={styles.brandRow}>
            {user?.avatar ? (
              <Image
                source={{ uri: user.avatar }}
                style={[styles.userAvatar, { borderColor: colors.primary }]}
                contentFit="cover"
              />
            ) : (
              <View style={[styles.userInitialsBg, { backgroundColor: colors.turquoiseSoft }]}>
                <Text style={[styles.userInitialsText, { color: colors.primary }]}>
                  {user?.name?.[0]?.toUpperCase() || 'F'}
                </Text>
              </View>
            )}
            <View style={styles.greetingTextGroup}>
              <Text style={[styles.greetingName, { color: colors.text }]}>{user?.name || 'Visiteur'}</Text>
            </View>
          </View>

          <View style={styles.headerRight}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                triggerHaptic('light');
                if (userLocationName === 'GPS désactivé') {
                  router.push('/settings');
                } else {
                  initLocationName();
                }
              }}
              style={[styles.locationBadge, { backgroundColor: colors.card, borderColor: colors.outlineVariant + '60' }]}
            >
              <Ionicons name="location" size={14} color={colors.primary} />
              <Text numberOfLines={1} style={[styles.locationText, { color: colors.text }]}>
                {userLocationName}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                triggerHaptic('light');
                router.push('/notifications');
              }}
              style={[styles.notifButton, { backgroundColor: colors.card, borderColor: colors.outlineVariant + '60' }]}
              accessibilityLabel="Notifications"
            >
              <Ionicons name="notifications-outline" size={18} color={colors.text} />
              {unreadNotifCount > 0 && (
                <View style={[styles.notifBadgeDot, { backgroundColor: colors.primary }]}>
                  <Text style={styles.notifBadgeText}>{unreadNotifCount}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Search Bar */}
        <View style={styles.searchSection}>
          <SearchInput
            editable={false}
            onPress={() => {
              triggerHaptic('light');
              router.push('/explore');
            }}
            placeholder="Rechercher un objet, un quartier..."
          />
        </View>
      </View>

      {/* SCROLLABLE CONTENT WITH PULL-TO-REFRESH & PROGRESSIVE ELASTIC OVER-SCROLL */}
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
        {/* Two Main Action Cards */}
        <View style={styles.actionsSection}>
          {/* Lost Action Card */}
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => {
              triggerHaptic('medium');
              router.push({ pathname: '/declare', params: { type: 'perdu' } });
            }}
            style={[styles.actionCard, { backgroundColor: colors.card, borderColor: colors.outlineVariant + '40' }]}
          >
            <View style={styles.actionHeader}>
              <View style={[styles.actionIconBg, { backgroundColor: Colors.light.amberSoft }]}>
                <Ionicons name="help-circle-outline" size={22} color={Colors.light.tertiary} />
              </View>
              <Ionicons name="arrow-forward" size={18} color={colors.textSecondary + '80'} />
            </View>
            <View style={styles.actionTextContainer}>
              <Text style={[styles.actionTitle, { color: colors.text }]}>J'ai perdu un objet</Text>
              <Text style={[styles.actionSubtitle, { color: colors.textSecondary }]}>Publier un avis</Text>
            </View>
          </TouchableOpacity>

          {/* Found Action Card */}
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => {
              triggerHaptic('medium');
              router.push({ pathname: '/declare', params: { type: 'trouve' } });
            }}
            style={[styles.actionCard, { backgroundColor: colors.card, borderColor: colors.outlineVariant + '40' }]}
          >
            <View style={styles.actionHeader}>
              <View style={[styles.actionIconBg, { backgroundColor: colors.turquoiseSoft }]}>
                <Ionicons name="heart-outline" size={22} color={colors.primary} />
              </View>
              <Ionicons name="arrow-forward" size={18} color={colors.textSecondary + '80'} />
            </View>
            <View style={styles.actionTextContainer}>
              <Text style={[styles.actionTitle, { color: colors.text }]}>J'ai trouvé un objet</Text>
              <Text style={[styles.actionSubtitle, { color: colors.textSecondary }]}>Aider un voisin</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Community Banner */}
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => {
            triggerHaptic('light');
            router.push('/(tabs)/map');
          }}
          style={[styles.communityBanner, { backgroundColor: colors.turquoiseSoft + '66', borderColor: colors.primaryContainer }]}
        >
          <View style={styles.communityLeft}>
            <View style={[styles.communityBadgeIcon, { backgroundColor: colors.card }]}>
              <Ionicons name="map-outline" size={20} color={colors.primary} />
            </View>
            <View style={styles.communityTextGroup}>
              <Text style={[styles.communityTitle, { color: colors.text }]}>Objets géolocalisés</Text>
              <Text style={[styles.communitySubtitle, { color: colors.textSecondary }]}>Consultez les annonces près de vous sur la carte</Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.primary} />
        </TouchableOpacity>

        {/* Recent Items Section */}
        <View style={styles.recentSection}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleRow}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Objets récents</Text>
            </View>

            <TouchableOpacity onPress={() => router.push('/explore')}>
              <Text style={[styles.seeAllText, { color: colors.primary }]}>Voir tout ({filteredFeedItems.length})</Text>
            </TouchableOpacity>
          </View>

          {/* Quick Filter Pills */}
          <View style={styles.quickFilterRow}>
            {[
              { id: 'all', label: 'Tous' },
              { id: 'trouve', label: 'Trouvés' },
              { id: 'perdu', label: 'Perdus' },
            ].map((f) => (
              <TouchableOpacity
                key={f.id}
                activeOpacity={0.8}
                onPress={() => {
                  triggerHaptic('selection');
                  setFeedType(f.id as any);
                }}
                style={[
                  styles.quickPill,
                  { backgroundColor: colors.backgroundElement },
                  feedType === f.id && { backgroundColor: colors.primary },
                ]}
              >
                <Text
                  style={[
                    styles.quickPillText,
                    { color: colors.textSecondary },
                    feedType === f.id && { color: colors.onPrimary },
                  ]}
                >
                  {f.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* 2-Column Responsive Grid */}
          {isLoadingData && items.length === 0 ? (
            <ItemCardSkeletonGrid count={4} />
          ) : filteredFeedItems.length > 0 ? (
            <View style={styles.grid}>
              {filteredFeedItems.slice(0, 6).map((item) => (
                <ItemCard key={item.id} item={item} />
              ))}
            </View>
          ) : (
            <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.outlineVariant + '40' }]}>
              <Ionicons name="cube-outline" size={36} color={colors.primary} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>Aucun objet déclaré pour le moment</Text>
              <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
                Soyez le premier à publier un objet perdu ou trouvé dans votre quartier !
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  fixedHeaderContainer: {
    paddingHorizontal: Spacing.pageMargin,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
    gap: Spacing.md,
    backgroundColor: Colors.light.background,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.outlineVariant + '30',
    zIndex: 10,
  },
  scrollContent: {
    paddingHorizontal: Spacing.pageMargin,
    paddingTop: Spacing.md,
    paddingBottom: 140,
    gap: Spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  userAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.light.backgroundElement,
    borderWidth: 2,
    borderColor: Colors.light.turquoiseSoft,
  },
  userInitialsBg: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.light.turquoiseSoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  userInitialsText: {
    fontSize: 16,
    fontWeight: '700',
  },
  greetingTextGroup: {
    gap: 2,
  },
  greetingSub: {
    fontSize: 12,
    color: Colors.light.textSecondary,
  },
  greetingName: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.light.text,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  locationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: BorderRadius.default,
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.outlineVariant + '60',
    maxWidth: 145,
  },
  locationText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.light.text,
    flexShrink: 1,
  },
  notifButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.outlineVariant + '60',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  notifBadgeDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: Colors.light.primary,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  notifBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.light.onPrimary,
  },
  searchSection: {
    width: '100%',
  },
  actionsSection: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  actionCard: {
    flex: 1,
    backgroundColor: Colors.light.card,
    borderRadius: BorderRadius.default,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.light.outlineVariant + '40',
    justifyContent: 'space-between',
    gap: Spacing.md,
    shadowColor: Colors.light.text,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 2,
  },
  actionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  actionIconBg: {
    width: 38,
    height: 38,
    borderRadius: BorderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionTextContainer: {
    gap: 2,
  },
  actionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.light.text,
    lineHeight: 18,
  },
  actionSubtitle: {
    fontSize: 12,
    color: Colors.light.textSecondary,
  },
  communityBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.light.turquoiseSoft + '66',
    borderRadius: BorderRadius.default,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.light.primaryContainer,
  },
  communityLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  communityBadgeIcon: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.light.card,
    justifyContent: 'center',
    alignItems: 'center',
  },
  communityTextGroup: {
    gap: 2,
    flex: 1,
  },
  communityTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.light.text,
  },
  communitySubtitle: {
    fontSize: 12,
    color: Colors.light.textSecondary,
  },
  recentSection: {
    gap: Spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.xs,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: Colors.light.text,
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.light.primary,
  },
  quickFilterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  quickPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: BorderRadius.default,
    backgroundColor: Colors.light.backgroundElement,
  },
  quickPillActive: {
    backgroundColor: Colors.light.primary,
  },
  quickPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.light.textSecondary,
  },
  quickPillTextActive: {
    color: Colors.light.onPrimary,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: Spacing.md,
  },
  emptyCard: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    borderRadius: BorderRadius.default,
    borderWidth: 1,
    gap: Spacing.xs,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  emptySubtitle: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },
});
