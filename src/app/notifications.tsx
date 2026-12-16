import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Colors, BorderRadius, Spacing } from '@/constants/theme';
import { Header } from '@/components/ui/Header';
import { ListRowSkeleton } from '@/components/ui/Skeleton';
import { useItems } from '@/context/ItemsContext';
import { useTheme } from '@/context/ThemeContext';
import { triggerHaptic } from '@/utils/haptics';

export default function NotificationsScreen() {
  const { notifications, isLoadingData, markNotificationRead, markAllNotificationsRead, refreshData } = useItems();
  const { colors } = useTheme();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    triggerHaptic('light');
    setRefreshing(true);
    try {
      await refreshData();
    } finally {
      setRefreshing(false);
    }
  };

  const handleMarkAllRead = () => {
    triggerHaptic('medium');
    markAllNotificationsRead();
  };

  const todayNotifs = notifications.filter((n) => n.period === 'today');
  const weekNotifs = notifications.filter((n) => n.period === 'week');

  const getIconName = (type: string) => {
    switch (type) {
      case 'message':
        return 'chatbubble-outline';
      case 'location':
        return 'location-outline';
      default:
        return 'checkmark-circle-outline';
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <Header
        title="Notifications"
        showBack
        onBack={() => {
          triggerHaptic('light');
          router.back();
        }}
        rightAction={
          notifications.some((n) => !n.read) ? (
            <TouchableOpacity activeOpacity={0.8} onPress={handleMarkAllRead}>
              <Text style={[styles.readAllText, { color: colors.primary }]}>Tout lire</Text>
            </TouchableOpacity>
          ) : undefined
        }
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* Today Section */}
        {todayNotifs.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionHeaderTitle, { color: colors.textSecondary }]}>Aujourd'hui</Text>
            {todayNotifs.map((notif) => (
              <TouchableOpacity
                key={notif.id}
                activeOpacity={0.85}
                onPress={() => {
                  triggerHaptic('light');
                  markNotificationRead(notif.id);
                  if (notif.linkTo) router.push(notif.linkTo as any);
                }}
                style={[
                  styles.notifCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: !notif.read ? colors.primary : colors.outlineVariant + '55',
                  },
                ]}
              >
                <View
                  style={[
                    styles.iconBg,
                    {
                      backgroundColor: !notif.read ? colors.primary + '1A' : colors.backgroundElement,
                    },
                  ]}
                >
                  <Ionicons
                    name={getIconName(notif.type) as any}
                    size={20}
                    color={!notif.read ? colors.primary : colors.textSecondary}
                  />
                </View>

                <View style={styles.notifTextGroup}>
                  <View style={styles.notifTopRow}>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.notifTitle,
                        { color: colors.text, fontWeight: !notif.read ? '700' : '600' },
                      ]}
                    >
                      {notif.title}
                    </Text>
                    <View style={styles.notifMetaRow}>
                      {Boolean(notif.time) && (
                        <Text style={[styles.notifTime, { color: colors.textSecondary }]}>
                          {notif.time}
                        </Text>
                      )}
                      {!notif.read && (
                        <View style={[styles.unreadDot, { backgroundColor: colors.primary }]} />
                      )}
                    </View>
                  </View>
                  <Text numberOfLines={2} style={[styles.notifSubtitle, { color: colors.textSecondary }]}>
                    {notif.subtitle}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* This Week Section */}
        {weekNotifs.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionHeaderTitle, { color: colors.textSecondary }]}>Cette semaine</Text>
            {weekNotifs.map((notif) => (
              <TouchableOpacity
                key={notif.id}
                activeOpacity={0.85}
                onPress={() => {
                  triggerHaptic('light');
                  markNotificationRead(notif.id);
                  if (notif.linkTo) router.push(notif.linkTo as any);
                }}
                style={[
                  styles.notifCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: !notif.read ? colors.primary : colors.outlineVariant + '55',
                  },
                ]}
              >
                <View
                  style={[
                    styles.iconBg,
                    {
                      backgroundColor: !notif.read ? colors.primary + '1A' : colors.backgroundElement,
                    },
                  ]}
                >
                  <Ionicons
                    name={getIconName(notif.type) as any}
                    size={20}
                    color={!notif.read ? colors.primary : colors.textSecondary}
                  />
                </View>

                <View style={styles.notifTextGroup}>
                  <View style={styles.notifTopRow}>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.notifTitle,
                        { color: colors.text, fontWeight: !notif.read ? '700' : '600' },
                      ]}
                    >
                      {notif.title}
                    </Text>
                    <View style={styles.notifMetaRow}>
                      {Boolean(notif.time) && (
                        <Text style={[styles.notifTime, { color: colors.textSecondary }]}>
                          {notif.time}
                        </Text>
                      )}
                      {!notif.read && (
                        <View style={[styles.unreadDot, { backgroundColor: colors.primary }]} />
                      )}
                    </View>
                  </View>
                  <Text numberOfLines={2} style={[styles.notifSubtitle, { color: colors.textSecondary }]}>
                    {notif.subtitle}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {isLoadingData && notifications.length === 0 && (
          <ListRowSkeleton count={4} />
        )}

        {!isLoadingData && notifications.length === 0 && (
          <View style={styles.emptyContainer}>
            <View style={[styles.emptyIconCircle, { backgroundColor: colors.turquoiseSoft }]}>
              <Ionicons name="notifications-off-outline" size={32} color={colors.primary} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>Aucune notification</Text>
            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
              Vous serez notifié dès qu'une activité aura lieu sur vos annonces.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  readAllText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.light.primary,
  },
  scrollContent: {
    paddingHorizontal: Spacing.pageMargin,
    paddingBottom: Spacing.xl * 2,
    gap: Spacing.lg,
  },
  section: {
    gap: Spacing.sm,
  },
  sectionHeaderTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.light.textSecondary,
    marginBottom: 2,
  },
  notifCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderRadius: BorderRadius.lg,
    paddingVertical: 14,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  iconBg: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  notifTextGroup: {
    flex: 1,
    gap: 4,
  },
  notifTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  notifMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  notifTime: {
    fontSize: 11,
    fontWeight: '500',
  },
  notifTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  notifSubtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.section * 2,
    gap: Spacing.xs,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.light.turquoiseSoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.light.text,
  },
  emptySubtitle: {
    fontSize: 13,
    color: Colors.light.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
});
