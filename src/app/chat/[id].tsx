import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Colors, BorderRadius, Spacing } from '@/constants/theme';
import { useItems } from '@/context/ItemsContext';
import { useTheme } from '@/context/ThemeContext';
import { triggerHaptic } from '@/utils/haptics';
import { getCurrentPosition, reverseGeocodeAddress } from '@/services/location';
import { showAppModal } from '@/context/ModalContext';
import {
  isRealtimeConnected,
  reconnectRealtime,
  subscribeConversationRealtime,
  subscribeRealtimeStatus,
} from '@/services/realtime';

export default function ChatDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { chatThreads, sendMessage, markThreadAsRead, refreshThread, appendRealtimeMessage } = useItems();
  const { colors } = useTheme();
  const [inputText, setInputText] = useState('');
  const [isLoadingThread, setIsLoadingThread] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isWsLive, setIsWsLive] = useState(isRealtimeConnected());
  const scrollViewRef = useRef<any>(null);

  const thread = chatThreads.find((t) => t.id === id);

  useEffect(() => {
    return subscribeRealtimeStatus(setIsWsLive);
  }, []);

  useEffect(() => {
    if (!id) return;
    setIsLoadingThread(true);
    refreshThread(id).finally(() => setIsLoadingThread(false));

    // Real-time WebSocket subscription on private-conversation.{id} (ZERO polling, ZERO extra GET)
    const unsubscribe = subscribeConversationRealtime(id, (payload) => {
      appendRealtimeMessage(payload);
      markThreadAsRead(id);
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 80);
    });

    const handleManualRefresh = async () => {
    if (!id) return;
    triggerHaptic('light');
    setIsRefreshing(true);
    reconnectRealtime();
    try {
      await refreshThread(id);
    } finally {
      setIsRefreshing(false);
    }
  };

  return () => unsubscribe();
  }, [id, refreshThread, appendRealtimeMessage, markThreadAsRead]);

  useEffect(() => {
    if (thread?.id) {
      markThreadAsRead(thread.id);
    }
  }, [thread?.id, markThreadAsRead]);

  if (!thread) {
    const handleManualRefresh = async () => {
    if (!id) return;
    triggerHaptic('light');
    setIsRefreshing(true);
    reconnectRealtime();
    try {
      await refreshThread(id);
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 14 }]}>
        {isLoadingThread && <ActivityIndicator size="large" color={colors.primary} />}
        <Text style={{ color: colors.text, fontSize: 15, fontWeight: '600' }}>
          {isLoadingThread ? 'Chargement de la discussion...' : 'Discussion introuvable'}
        </Text>
        {!isLoadingThread && (
          <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 8 }}>
            <Text style={{ color: colors.primary, fontWeight: '600' }}>Retour</Text>
          </TouchableOpacity>
        )}
      </SafeAreaView>
    );
  }

  const handleSend = async () => {
    if (!inputText.trim() || isSending) return;
    const msgText = inputText.trim();
    triggerHaptic('light');
    setInputText('');
    setIsSending(true);
    try {
      await sendMessage(thread.id, msgText);
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } catch (error: any) {
      setInputText(msgText);
      showAppModal({
        title: 'Envoi impossible',
        message: error?.message || "Le message n'a pas pu être envoyé.",
        icon: 'alert-circle-outline',
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleAttachPress = () => {
    triggerHaptic('light');
    showAppModal({
      title: 'Partager dans la discussion',
      message: 'Choisissez un contenu à envoyer :',
      icon: 'attach-outline',
      actions: [
        { text: 'Partager ma position GPS', variant: 'primary', icon: 'location-outline', onPress: handleShareLocation },
        { text: 'Annuler', variant: 'ghost' },
      ],
    });
  };

  const handleShareLocation = async () => {
    try {
      const coords = await getCurrentPosition();
      if (!coords) {
        showAppModal({
          title: 'Localisation indisponible',
          message: 'Activez le GPS dans les paramètres pour partager votre position.',
          icon: 'location-outline',
          cancelText: 'Annuler',
          confirmText: 'Paramètres',
          onConfirm: () => router.push('/settings'),
        });
        return;
      }
      const address = await reverseGeocodeAddress(coords.latitude, coords.longitude);
      triggerHaptic('success');
      await sendMessage(
        thread.id,
        `📍 Position partagée : ${address} (${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)})`
      );
    } catch (error: any) {
      showAppModal({
        title: 'Erreur',
        message: error?.message || 'Impossible de partager votre position.',
        icon: 'alert-circle-outline',
      });
    }
  };

  const handleManualRefresh = async () => {
    if (!id) return;
    triggerHaptic('light');
    setIsRefreshing(true);
    reconnectRealtime();
    try {
      await refreshThread(id);
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Chat Header */}
        <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.outlineVariant + '40' }]}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              triggerHaptic('light');
              router.back();
            }}
            style={[styles.backBtn, { backgroundColor: colors.backgroundElement }]}
            accessibilityLabel="Retour"
          >
            <Ionicons name="arrow-back" size={20} color={colors.text} />
          </TouchableOpacity>

          <View style={styles.headerUser}>
            {thread.userAvatar ? (
              <Image source={{ uri: thread.userAvatar }} style={styles.avatar} contentFit="cover" />
            ) : (
              <View style={[styles.initialsAvatar, { backgroundColor: colors.turquoiseSoft }]}>
                <Text style={[styles.initialsText, { color: colors.primary }]}>{thread.userInitials}</Text>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={[styles.userName, { color: colors.text }]}>{thread.userName}</Text>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={handleManualRefresh}
                style={styles.statusRow}
              >
                <View
                  style={[
                    styles.liveDot,
                    { backgroundColor: isWsLive ? '#16A34A' : '#F59E0B' },
                  ]}
                />
                <Text numberOfLines={1} style={[styles.statusText, { color: isWsLive ? '#16A34A' : colors.textSecondary }]}>
                  {isWsLive ? 'En direct' : 'Hors ligne · Actualiser'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <Image source={{ uri: thread.itemImage }} style={styles.itemThumb} contentFit="cover" />
        </View>

        {/* Item context bar */}
        <View style={[styles.itemContextBar, { backgroundColor: colors.turquoiseSoft + '44' }]}>
          <Ionicons name="pricetag-outline" size={14} color={colors.primary} />
          <Text style={[styles.itemContextText, { color: colors.textSecondary }]}>
            Objet concerné : <Text style={[styles.itemContextBold, { color: colors.text }]}>{thread.itemTitle}</Text> ({thread.itemLocation})
          </Text>
        </View>

        {/* Messages List */}
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.messagesList}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleManualRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
        >
          {thread.messages.map((msg) => (
            <View
              key={msg.id}
              style={[
                styles.messageBubble,
                msg.isMe
                  ? [styles.myBubble, { backgroundColor: colors.primary }]
                  : [styles.theirBubble, { backgroundColor: colors.card, borderColor: colors.outlineVariant + '40' }],
              ]}
            >
              <Text
                style={[
                  styles.messageText,
                  msg.isMe ? [styles.myMessageText, { color: colors.onPrimary }] : [styles.theirMessageText, { color: colors.text }],
                ]}
              >
                {msg.text}
              </Text>
              <Text
                style={[
                  styles.timestampText,
                  msg.isMe ? [styles.myTimestamp, { color: colors.onPrimary + 'CC' }] : [styles.theirTimestamp, { color: colors.textSecondary }],
                ]}
              >
                {msg.timestamp}
              </Text>
            </View>
          ))}
        </ScrollView>

        {/* Bottom Message Input Bar */}
        <View style={[styles.inputBar, { backgroundColor: colors.card, borderTopColor: colors.outlineVariant + '40' }]}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleAttachPress}
            style={[styles.attachBtn, { backgroundColor: colors.turquoiseSoft }]}
          >
            <Ionicons name="add" size={22} color={colors.primary} />
          </TouchableOpacity>

          <TextInput
            value={inputText}
            onChangeText={setInputText}
            placeholder="Écrire un message..."
            placeholderTextColor={colors.textSecondary + '80'}
            style={[styles.textInput, { backgroundColor: colors.backgroundElement, color: colors.text }]}
            multiline
          />

          <TouchableOpacity
            activeOpacity={0.8}
            disabled={isSending || !inputText.trim()}
            onPress={handleSend}
            style={[
              styles.sendBtn,
              { backgroundColor: colors.primary },
              (!inputText.trim() || isSending) && styles.sendBtnDisabled,
            ]}
          >
            {isSending ? (
              <ActivityIndicator size="small" color={colors.onPrimary} />
            ) : (
              <Ionicons name="send" size={16} color={colors.onPrimary} />
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.pageMargin,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.light.card,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.outlineVariant + '40',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.light.backgroundElement,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerUser: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
    marginLeft: Spacing.sm,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.light.backgroundElement,
  },
  initialsAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.light.turquoiseSoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  initialsText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.light.primary,
  },
  userName: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.light.text,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 1,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  onlineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.light.secondary,
  },
  statusText: {
    fontSize: 11,
    color: Colors.light.textSecondary,
  },
  itemThumb: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.light.backgroundElement,
  },
  itemContextBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.pageMargin,
    paddingVertical: Spacing.xs + 2,
    backgroundColor: Colors.light.turquoiseSoft + '44',
  },
  itemContextText: {
    fontSize: 12,
    color: Colors.light.textSecondary,
  },
  itemContextBold: {
    fontWeight: '600',
    color: Colors.light.text,
  },
  messagesList: {
    paddingHorizontal: Spacing.pageMargin,
    paddingVertical: Spacing.lg,
    gap: Spacing.md,
  },
  messageBubble: {
    maxWidth: '80%',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.default,
    gap: 4,
  },
  myBubble: {
    alignSelf: 'flex-end',
    backgroundColor: Colors.light.primary,
    borderBottomRightRadius: 4,
  },
  theirBubble: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.light.card,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: Colors.light.outlineVariant + '40',
  },
  messageText: {
    fontSize: 14,
    lineHeight: 20,
  },
  myMessageText: {
    color: Colors.light.onPrimary,
  },
  theirMessageText: {
    color: Colors.light.text,
  },
  timestampText: {
    fontSize: 10,
    alignSelf: 'flex-end',
  },
  myTimestamp: {
    color: Colors.light.onPrimary + 'AA',
  },
  theirTimestamp: {
    color: Colors.light.textSecondary,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.pageMargin,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.light.card,
    borderTopWidth: 1,
    borderTopColor: Colors.light.outlineVariant + '40',
  },
  attachBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.light.turquoiseSoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textInput: {
    flex: 1,
    maxHeight: 100,
    backgroundColor: Colors.light.backgroundElement,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm + 2,
    fontSize: 14,
    color: Colors.light.text,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.light.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.5,
  },
});
