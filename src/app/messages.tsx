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
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Colors, BorderRadius, Spacing } from '@/constants/theme';
import { Header } from '@/components/ui/Header';
import { SearchInput } from '@/components/ui/SearchInput';
import { ListRowSkeleton } from '@/components/ui/Skeleton';
import { useItems } from '@/context/ItemsContext';
import { useTheme } from '@/context/ThemeContext';
import { triggerHaptic } from '@/utils/haptics';

export default function MessagesScreen() {
  const { chatThreads, isLoadingData, markThreadAsRead, refreshData } = useItems();
  const { colors } = useTheme();
  const [search, setSearch] = useState('');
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

  const unreadCount = chatThreads.filter((t) => t.unread).length;

  const filteredThreads = chatThreads.filter(
    (t) =>
      t.userName.toLowerCase().includes(search.toLowerCase()) ||
      t.itemTitle.toLowerCase().includes(search.toLowerCase()) ||
      t.lastMessage.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <Header
        title="Messagerie"
        showBack
        onBack={() => {
          triggerHaptic('light');
          router.back();
        }}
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
        <SearchInput
          value={search}
          onChangeText={setSearch}
          placeholder="Rechercher une discussion, un membre..."
        />

        {filteredThreads.length > 0 && (
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryText, { color: colors.textSecondary }]}>
              {filteredThreads.length} discussion{filteredThreads.length > 1 ? 's' : ''}
              {unreadCount > 0 ? ` · ${unreadCount} non lue${unreadCount > 1 ? 's' : ''}` : ''}
            </Text>
          </View>
        )}

        {isLoadingData && chatThreads.length === 0 ? (
          <ListRowSkeleton count={4} showThumb />
        ) : (
          <>
            <View style={styles.threadsList}>
          {filteredThreads.map((thread) => (
            <TouchableOpacity
              key={thread.id}
              activeOpacity={0.85}
              onPress={() => {
                triggerHaptic('light');
                markThreadAsRead(thread.id);
                router.push({ pathname: '/chat/[id]', params: { id: thread.id } });
              }}
              style={[
                styles.threadCard,
                {
                  backgroundColor: colors.card,
                  borderColor: thread.unread ? colors.primary : colors.outlineVariant + '55',
                },
              ]}
            >
              {/* User Avatar */}
              <View style={styles.avatarWrapper}>
                {thread.userAvatar ? (
                  <Image
                    source={{ uri: thread.userAvatar }}
                    style={[
                      styles.avatar,
                      { borderColor: thread.unread ? colors.primary : colors.outlineVariant + '80' },
                    ]}
                    contentFit="cover"
                  />
                ) : (
                  <View
                    style={[
                      styles.initialsAvatar,
                      {
                        backgroundColor: colors.turquoiseSoft,
                        borderColor: thread.unread ? colors.primary : 'transparent',
                      },
                    ]}
                  >
                    <Text style={[styles.initialsText, { color: colors.primary }]}>{thread.userInitials}</Text>
                  </View>
                )}
                {thread.unread && (
                  <View style={[styles.unreadDot, { backgroundColor: colors.primary, borderColor: colors.card }]} />
                )}
              </View>

              {/* Message Details */}
              <View style={styles.threadInfo}>
                <View style={styles.threadHeaderRow}>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.userName,
                      { color: colors.text },
                      thread.unread && { fontWeight: '800' },
                    ]}
                  >
                    {thread.userName}
                  </Text>
                  <Text
                    style={[
                      styles.timeText,
                      { color: colors.textSecondary },
                      thread.unread && [styles.timeTextUnread, { color: colors.primary }],
                    ]}
                  >
                    {thread.time}
                  </Text>
                </View>

                <Text
                  numberOfLines={1}
                  style={[
                    styles.lastMessage,
                    { color: colors.textSecondary },
                    thread.unread && [styles.lastMessageUnread, { color: colors.text }],
                  ]}
                >
                  {thread.lastMessage || 'Nouvelle conversation'}
                </Text>

                <View style={[styles.itemChip, { backgroundColor: colors.turquoiseSoft }]}>
                  <Ionicons name="pricetag-outline" size={11} color={colors.primary} />
                  <Text numberOfLines={1} style={[styles.itemMeta, { color: colors.primary }]}>
                    {thread.itemTitle}
                    {thread.itemLocation ? ` · ${thread.itemLocation}` : ''}
                  </Text>
                </View>
              </View>

              {/* Item Image Thumbnail or Clean Fallback */}
              {thread.itemImage ? (
                <Image
                  source={{ uri: thread.itemImage }}
                  style={[styles.itemThumb, { backgroundColor: colors.backgroundElement }]}
                  contentFit="cover"
                />
              ) : (
                <View style={[styles.itemThumbPlaceholder, { backgroundColor: colors.backgroundElement }]}>
                  <Ionicons name="cube-outline" size={18} color={colors.textSecondary} />
                </View>
              )}
            </TouchableOpacity>
          ))}
        </View>

            {filteredThreads.length === 0 && (
              <View style={styles.emptyContainer}>
                <View style={[styles.emptyIconCircle, { backgroundColor: colors.turquoiseSoft }]}>
                  <Ionicons name="chatbubbles-outline" size={32} color={colors.primary} />
                </View>
                <Text style={[styles.emptyTitle, { color: colors.text }]}>Aucune discussion</Text>
                <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
                  Vos échanges avec d'autres membres au sujet des objets apparaîtront ici.
                </Text>
              </View>
            )}
          </>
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
  scrollContent: {
    paddingHorizontal: Spacing.pageMargin,
    paddingBottom: Spacing.xl * 2,
    gap: Spacing.md,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  summaryText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  threadsList: {
    gap: 10,
  },
  threadCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.light.card,
    borderRadius: BorderRadius.default,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: Colors.light.outlineVariant + '55',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  avatarWrapper: {
    position: 'relative',
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: Colors.light.backgroundElement,
    borderWidth: 1.5,
    borderColor: Colors.light.primaryContainer,
  },
  initialsAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: Colors.light.turquoiseSoft,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  initialsText: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.light.primary,
  },
  unreadDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: Colors.light.primary,
    borderWidth: 2,
    borderColor: Colors.light.card,
  },
  threadInfo: {
    flex: 1,
    gap: 4,
  },
  threadHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  userName: {
    fontSize: 15.5,
    fontWeight: '700',
    color: Colors.light.text,
    flex: 1,
  },
  timeText: {
    fontSize: 11.5,
    color: Colors.light.textSecondary,
  },
  timeTextUnread: {
    color: Colors.light.primary,
    fontWeight: '700',
  },
  lastMessage: {
    fontSize: 13.5,
    color: Colors.light.textSecondary,
  },
  lastMessageUnread: {
    color: Colors.light.text,
    fontWeight: '600',
  },
  itemChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: BorderRadius.sm,
    marginTop: 2,
    maxWidth: '100%',
  },
  itemMeta: {
    fontSize: 11.5,
    color: Colors.light.primary,
    fontWeight: '600',
    flexShrink: 1,
  },
  itemThumb: {
    width: 46,
    height: 46,
    borderRadius: BorderRadius.default,
    backgroundColor: Colors.light.backgroundElement,
  },
  itemThumbPlaceholder: {
    width: 46,
    height: 46,
    borderRadius: BorderRadius.default,
    alignItems: 'center',
    justifyContent: 'center',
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
