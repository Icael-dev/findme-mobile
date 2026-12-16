import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Share,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, router } from 'expo-router';
import { Colors, BorderRadius, Spacing } from '@/constants/theme';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button, CustomModal } from '@/components/ui';
import { useItems } from '@/context/ItemsContext';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { triggerHaptic } from '@/utils/haptics';
import { findBestItemMatch } from '@/utils/itemMatching';
import { openDirectionsInMaps } from '@/services/location';
import { showAppModal } from '@/context/ModalContext';
import { api } from '@/services/api';
import { Item } from '@/types';

export default function ItemDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { items, createOrGetThread, markAsResolved, deleteItem, sendMessage } = useItems();
  const { user } = useAuth();
  const { colors } = useTheme();
  const [showSecretModal, setShowSecretModal] = useState(false);
  const [showResolveModal, setShowResolveModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [answerInput, setAnswerInput] = useState('');
  const [remoteItem, setRemoteItem] = useState<Item | null>(null);
  const [isLoadingItem, setIsLoadingItem] = useState(false);
  const [isStartingChat, setIsStartingChat] = useState(false);

  const cachedItem = items.find((i) => i.id === id);
  const item = remoteItem || cachedItem;

  useEffect(() => {
    if (!id) return;
    let active = true;
    setIsLoadingItem(true);
    api.items
      .getOne(id)
      .then((fetched) => {
        if (active) setRemoteItem(fetched);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoadingItem(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (!item) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center', padding: 24 }]}>
        {isLoadingItem ? (
          <ActivityIndicator size="large" color={colors.primary} />
        ) : (
          <>
            <Ionicons name="alert-circle-outline" size={48} color={colors.textSecondary} />
            <Text style={{ color: colors.text, fontSize: 16, fontWeight: '600', marginTop: 12 }}>
              Annonce introuvable
            </Text>
            <View style={{ marginTop: 16 }}>
              <Button title="Retour" onPress={() => router.back()} />
            </View>
          </>
        )}
      </SafeAreaView>
    );
  }

  const isOwner = Boolean(
    (user?.id && item.userId && user.id === item.userId) ||
      (user?.id && item.user?.id && user.id === item.user.id)
  );

  const handleShare = async () => {
    try {
      await Share.share({
        message: `FindMe — ${item.title} (${item.type === 'trouve' ? 'Trouvé' : 'Perdu'} à ${item.location})`,
      });
    } catch (error) {
      // ignored
    }
  };

  const handleContactPress = () => {
    if (isOwner) {
      showAppModal({
        title: 'Votre annonce',
        message: 'Vous ne pouvez pas démarrer une conversation sur votre propre annonce.',
        icon: 'information-circle-outline',
      });
      return;
    }
    if (item.secretQuestion) {
      setShowSecretModal(true);
    } else {
      openChat();
    }
  };

  const openChat = async (initialMessage?: string) => {
    setShowSecretModal(false);
    setIsStartingChat(true);
    try {
      const thread = await createOrGetThread(item);
      if (initialMessage) {
        await sendMessage(thread.id, initialMessage);
      }
      router.push({ pathname: '/chat/[id]', params: { id: thread.id } });
    } catch (error: any) {
      showAppModal({
        title: 'Impossible de contacter',
        message: error?.message || 'Erreur lors de la création de la discussion.',
        icon: 'alert-circle-outline',
      });
    } finally {
      setIsStartingChat(false);
    }
  };

  const handleVerifySecret = () => {
    if (!answerInput.trim()) return;
    const answer = answerInput.trim();
    triggerHaptic('success');
    setAnswerInput('');
    openChat(`Réponse à la question secrète : "${answer}"`);
  };

  const handleConfirmResolve = async () => {
    try {
      triggerHaptic('success');
      const updated = await markAsResolved(item.id);
      setRemoteItem(updated);
      setShowResolveModal(false);
    } catch (error: any) {
      setShowResolveModal(false);
      showAppModal({
        title: 'Erreur',
        message: error?.message || "Impossible de marquer l'annonce comme restituée.",
        icon: 'alert-circle-outline',
      });
    }
  };

  const handleConfirmDelete = async () => {
    try {
      triggerHaptic('medium');
      await deleteItem(item.id);
      setShowDeleteModal(false);
      router.back();
    } catch (error: any) {
      setShowDeleteModal(false);
      showAppModal({
        title: 'Erreur',
        message: error?.message || "Impossible de supprimer l'annonce.",
        icon: 'alert-circle-outline',
      });
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Cover Photo with floating back & share buttons */}
        <View style={[styles.photoContainer, { backgroundColor: colors.backgroundElement }]}>
          {item.image ? (
            <Image
              source={{ uri: item.image }}
              style={styles.coverImage}
              contentFit="cover"
            />
          ) : (
            <View style={styles.detailNoPhotoBox}>
              <Ionicons name="camera-outline" size={42} color={colors.textSecondary + '80'} />
              <Text style={[styles.detailNoPhotoText, { color: colors.textSecondary }]}>Aucune photo transmise</Text>
            </View>
          )}

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              triggerHaptic('light');
              router.back();
            }}
            style={[styles.floatingBtn, styles.backBtn, { backgroundColor: colors.card }]}
            accessibilityLabel="Retour"
          >
            <Ionicons name="arrow-back" size={20} color={colors.text} />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleShare}
            style={[styles.floatingBtn, styles.shareBtn, { backgroundColor: colors.card }]}
            accessibilityLabel="Partager"
          >
            <Ionicons name="share-outline" size={20} color={colors.text} />
          </TouchableOpacity>
        </View>

        {/* Status & Title */}
        <View style={styles.titleSection}>
          <View style={styles.statusRow}>
            <StatusBadge type={item.type} size="md" />
            <Text style={[styles.dateText, { color: colors.textSecondary }]}>{item.date}</Text>
          </View>

          <Text style={[styles.title, { color: colors.text }]}>{item.title}</Text>
        </View>

        {/* Real Database Matching Banner (Perdu <-> Trouvé, calculated from category + keywords + GPS) */}
        {(() => {
          const match = findBestItemMatch(item, items);
          if (!match) return null;
          const verb = match.item.type === 'trouve' ? 'déclaré trouvé' : 'déclaré perdu';
          const distLabel =
            match.distanceKm !== null
              ? ` · à ${match.distanceKm < 1 ? `${Math.round(match.distanceKm * 1000)} m` : `${match.distanceKm} km`}`
              : '';
          return (
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => {
                triggerHaptic('light');
                router.push({ pathname: '/item/[id]', params: { id: match.item.id } });
              }}
              style={[styles.matchingBanner, { backgroundColor: colors.turquoiseSoft + '55', borderColor: colors.primaryContainer }]}
            >
              <View style={[styles.matchingIconBg, { backgroundColor: colors.card }]}>
                <Ionicons name="sparkles" size={20} color={colors.primary} />
              </View>
              <View style={styles.matchingTextGroup}>
                <Text style={[styles.matchingTitle, { color: colors.text }]}>
                  Correspondance estimée à {match.score}%
                </Text>
                <Text style={[styles.matchingSubtitle, { color: colors.textSecondary }]}>
                  « {match.item.title} » {verb} à {match.item.location}{distLabel}.
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.primary} />
            </TouchableOpacity>
          );
        })()}

        {/* Description Card */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.outlineVariant + '40' }]}>
          <Text style={[styles.description, { color: colors.textSecondary }]}>{item.description}</Text>
        </View>

        {/* Confidential Location Card (500m radius) */}
        <View style={[styles.cardNoPadding, { backgroundColor: colors.card, borderColor: colors.outlineVariant + '40' }]}>
          <View style={styles.cardRow}>
            <View style={[styles.locationIconBg, { backgroundColor: colors.turquoiseSoft }]}>
              <Ionicons name="location" size={22} color={colors.primary} />
            </View>
            <View style={styles.cardTextGroup}>
              <Text style={[styles.locationTitle, { color: colors.text }]}>{item.location}</Text>
              <Text style={[styles.locationSubtitle, { color: colors.textSecondary }]}>
                Périmètre approximatif · Rayon de 500m (Confidentialité)
              </Text>
            </View>

            {item.latitude != null && item.longitude != null && (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() =>
                  openDirectionsInMaps(
                    item.latitude!,
                    item.longitude!,
                    item.title
                  )
                }
                style={[styles.directionsBtn, { backgroundColor: colors.turquoiseSoft }]}
              >
                <Ionicons name="compass" size={16} color={colors.primary} />
                <Text style={[styles.directionsText, { color: colors.primary }]}>Y aller</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={[styles.cardDivider, { backgroundColor: colors.outlineVariant + '40' }]} />

          {/* Member Card */}
          <View style={styles.posterRow}>
            <View style={styles.posterLeft}>
              {item.user.avatar ? (
                <Image
                  source={{ uri: item.user.avatar }}
                  style={styles.userAvatar}
                  contentFit="cover"
                />
              ) : (
                <View style={[styles.userInitialsBg, { backgroundColor: colors.turquoiseSoft }]}>
                  <Text style={[styles.userInitialsText, { color: colors.primary }]}>
                    {item.user.name.split(' ').map((n) => n[0]).join('')}
                  </Text>
                </View>
              )}
              <View style={styles.posterTextGroup}>
                <Text style={[styles.posterName, { color: colors.text }]}>{item.user.name}</Text>
                <Text style={[styles.posterSubtitle, { color: colors.textSecondary }]}>
                  {item.user.isVerified ? 'Membre vérifié' : 'Membre FindMe'}
                </Text>
              </View>
            </View>
            {item.user.isVerified && (
              <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
            )}
          </View>
        </View>

        {/* Secret Verification Hint */}
        {item.secretQuestion && (
          <View style={[styles.secretHintCard, { backgroundColor: colors.turquoiseSoft + '55', borderColor: colors.primaryContainer }]}>
            <Ionicons name="shield-checkmark" size={18} color={colors.primary} />
            <Text style={[styles.secretHintText, { color: colors.primary }]}>
              Cette annonce comporte une question de vérification anti-fraude.
            </Text>
          </View>
        )}

        {/* Owner Actions: Resolve & Delete */}
        {isOwner && item.type !== 'resolu' && (
          <Button
            title="Marquer comme Restitué"
            variant="secondary"
            icon="checkmark-done"
            onPress={() => {
              triggerHaptic('medium');
              setShowResolveModal(true);
            }}
          />
        )}

        {isOwner && (
          <Button
            title="Supprimer l'annonce"
            variant="danger"
            icon="trash-outline"
            onPress={() => {
              triggerHaptic('medium');
              setShowDeleteModal(true);
            }}
          />
        )}
      </ScrollView>

      {/* Sticky Bottom CTA */}
      <View style={[styles.bottomBar, { backgroundColor: colors.card, borderTopColor: colors.outlineVariant + '60' }]}>
        <Button
          title={
            item.type === 'resolu'
              ? 'Annonce Restituée'
              : isOwner
                ? 'Votre annonce'
                : isStartingChat
                  ? 'Ouverture...'
                  : 'Contacter'
          }
          icon="chatbubble"
          disabled={item.type === 'resolu' || isOwner || isStartingChat}
          onPress={handleContactPress}
          size="lg"
        />
      </View>

      {/* REUSABLE DELETE CONFIRMATION MODAL */}
      <CustomModal
        visible={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title="Supprimer l'annonce ?"
        message="Cette action est définitive. L'annonce et ses discussions associées seront supprimées de la base de données."
        icon="trash-outline"
        confirmText="Supprimer"
        cancelText="Annuler"
        onConfirm={handleConfirmDelete}
      />

      {/* REUSABLE RESTITUÉ CONFIRMATION MODAL */}
      <CustomModal
        visible={showResolveModal}
        onClose={() => setShowResolveModal(false)}
        title="Félicitations ! 🎉"
        message="Voulez-vous marquer cet objet comme restitué ? L'annonce passera en statut Restitué."
        icon="checkmark-done-circle"
        confirmText="Oui, Restitué !"
        cancelText="Annuler"
        onConfirm={handleConfirmResolve}
      />

      {/* REUSABLE ANTI-FRAUD QUESTION MODAL */}
      <CustomModal
        visible={showSecretModal}
        onClose={() => setShowSecretModal(false)}
        title="Vérification de propriété"
        message="Le déposant a configuré une question piège :"
        icon="shield-checkmark"
        confirmText="Valider la réponse"
        cancelText="Ignorer & Contacter"
        onConfirm={handleVerifySecret}
      >
        <Text style={[styles.questionText, { color: colors.primary, backgroundColor: colors.turquoiseSoft }]}>"{item.secretQuestion}"</Text>

        <TextInput
          value={answerInput}
          onChangeText={setAnswerInput}
          placeholder="Entrez votre réponse..."
          placeholderTextColor={colors.textSecondary + '80'}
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
  scrollContent: {
    paddingHorizontal: Spacing.pageMargin,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xl * 4,
    gap: Spacing.xl,
  },
  photoContainer: {
    position: 'relative',
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: BorderRadius.default,
    overflow: 'hidden',
    backgroundColor: Colors.light.backgroundElement,
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  detailNoPhotoBox: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  detailNoPhotoText: {
    fontSize: 14,
    fontWeight: '600',
  },
  floatingBtn: {
    position: 'absolute',
    top: 12,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.light.card,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: Colors.light.text,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  backBtn: {
    left: 12,
  },
  shareBtn: {
    right: 12,
  },
  titleSection: {
    gap: Spacing.sm,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  dateText: {
    fontSize: 13,
    color: Colors.light.textSecondary,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.light.text,
  },
  matchingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.light.mintSoft,
    borderRadius: BorderRadius.default,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.light.secondary + '40',
  },
  matchingIconBg: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.light.card,
    justifyContent: 'center',
    alignItems: 'center',
  },
  matchingTextGroup: {
    flex: 1,
    gap: 2,
  },
  matchingTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.light.onSecondaryContainer,
  },
  matchingSubtitle: {
    fontSize: 12,
    color: Colors.light.onSecondaryContainer + 'DD',
  },
  card: {
    backgroundColor: Colors.light.card,
    borderRadius: BorderRadius.default,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.light.outlineVariant + '40',
    shadowColor: Colors.light.text,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 2,
  },
  description: {
    fontSize: 16,
    lineHeight: 24,
    color: Colors.light.textSecondary,
  },
  cardNoPadding: {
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
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
  },
  locationIconBg: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.light.turquoiseSoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardTextGroup: {
    gap: 2,
    flex: 1,
  },
  locationTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.light.text,
  },
  locationSubtitle: {
    fontSize: 12,
    color: Colors.light.textSecondary,
  },
  directionsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.light.turquoiseSoft,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
  },
  directionsText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.light.primary,
  },
  cardDivider: {
    height: 1,
    backgroundColor: Colors.light.outlineVariant + '40',
  },
  posterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.lg,
  },
  posterLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  userAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.light.backgroundElement,
  },
  userInitialsBg: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.light.turquoiseSoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  userInitialsText: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.light.primary,
  },
  posterTextGroup: {
    gap: 2,
  },
  posterName: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.light.text,
  },
  posterSubtitle: {
    fontSize: 13,
    color: Colors.light.textSecondary,
  },
  secretHintCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: BorderRadius.default,
    backgroundColor: Colors.light.turquoiseSoft + '55',
    borderWidth: 1,
    borderColor: Colors.light.primaryContainer,
  },
  secretHintText: {
    fontSize: 13,
    color: Colors.light.primary,
    flex: 1,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.light.card,
    borderTopWidth: 1,
    borderTopColor: Colors.light.outlineVariant + '60',
    paddingHorizontal: Spacing.pageMargin,
    paddingVertical: Spacing.lg,
    elevation: 8,
    shadowColor: Colors.light.text,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
  },
  questionText: {
    fontSize: 15,
    fontWeight: '600',
    fontStyle: 'italic',
    color: Colors.light.primary,
    backgroundColor: Colors.light.turquoiseSoft,
    padding: Spacing.md,
    borderRadius: BorderRadius.sm,
  },
  modalInput: {
    width: '100%',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.light.backgroundElement,
    fontSize: 14,
    color: Colors.light.text,
  },
});
