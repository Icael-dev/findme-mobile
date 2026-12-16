import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ChatConversation,
  ChatMessage,
  Item,
  ItemCategory,
  ItemType,
  NotificationItem,
} from '@/types';
import { api } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { getNotificationsModule } from '@/services/pushNotifications';
import {
  disconnectRealtime,
  RealtimeMessagePayload,
  subscribeUserRealtime,
} from '@/services/realtime';

export type Message = ChatMessage;
export type { ChatConversation };

interface ItemsContextType {
  items: Item[];
  notifications: NotificationItem[];
  chatThreads: ChatConversation[];
  isLoadingData: boolean;
  refreshData: () => Promise<void>;
  refreshThread: (threadId: string) => Promise<ChatConversation | null>;
  appendRealtimeMessage: (payload: RealtimeMessagePayload) => void;
  addItem: (newItem: {
    title: string;
    category: ItemCategory;
    type: ItemType;
    location: string;
    latitude?: number;
    longitude?: number;
    description: string;
    image?: string;
    secretQuestion?: string;
  }) => Promise<Item>;
  markAsResolved: (id: string) => Promise<Item>;
  deleteItem: (id: string) => Promise<void>;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => Promise<void>;
  markThreadAsRead: (threadId: string) => void;
  sendMessage: (threadId: string, text: string) => Promise<ChatMessage | null>;
  createOrGetThread: (item: Item) => Promise<ChatConversation>;
}

const ITEMS_STORAGE_KEY = '@findme_items_data';
const NOTIFS_STORAGE_KEY = '@findme_notifs_data';
const CHATS_STORAGE_KEY = '@findme_chats_data';

const ItemsContext = createContext<ItemsContextType | undefined>(undefined);

export const ItemsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isLoggedIn, user } = useAuth();
  const [items, setItems] = useState<Item[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [chatThreads, setChatThreads] = useState<ChatConversation[]>([]);
  const [isLoadingData, setIsLoadingData] = useState<boolean>(false);
  const chatThreadsRef = useRef<ChatConversation[]>([]);
  const isFetchingRef = useRef<boolean>(false);
  const appStateRef = useRef<AppStateStatus>((AppState.currentState as AppStateStatus) || 'active');

  useEffect(() => {
    chatThreadsRef.current = chatThreads;
  }, [chatThreads]);

  const saveItems = useCallback((newItems: Item[]) => {
    setItems(newItems);
    AsyncStorage.setItem(ITEMS_STORAGE_KEY, JSON.stringify(newItems)).catch(() => {});
  }, []);

  const saveNotifs = useCallback((newNotifs: NotificationItem[]) => {
    setNotifications(newNotifs);
    AsyncStorage.setItem(NOTIFS_STORAGE_KEY, JSON.stringify(newNotifs)).catch(() => {});
  }, []);

  const saveChats = useCallback((newChats: ChatConversation[]) => {
    setChatThreads(newChats);
    AsyncStorage.setItem(CHATS_STORAGE_KEY, JSON.stringify(newChats)).catch(() => {});
  }, []);

  const fetchRemoteData = useCallback(
    async (silent: boolean = false) => {
      if (isFetchingRef.current) return;
      isFetchingRef.current = true;
      if (!silent) setIsLoadingData(true);

      try {
        try {
          const remoteItems = await api.items.getAll();
          saveItems(remoteItems);
        } catch {
          // Keep existing state if offline
        }

        if (isLoggedIn) {
          await Promise.all([
            api.notifications
              .getAll()
              .then((remoteNotifs) => saveNotifs(remoteNotifs))
              .catch(() => {}),
            api.conversations
              .getAll()
              .then((remoteChats) => saveChats(remoteChats))
              .catch(() => {}),
          ]);
        }
      } finally {
        isFetchingRef.current = false;
        if (!silent) setIsLoadingData(false);
      }
    },
    [isLoggedIn, saveItems, saveNotifs, saveChats]
  );

  const refreshData = useCallback(async () => {
    await fetchRemoteData(false);
  }, [fetchRemoteData]);

  useEffect(() => {
    if (isLoggedIn) {
      fetchRemoteData(false);
    } else {
      // Purge user-scoped state, WebSocket connection & cache on logout to avoid cross-account leaks
      disconnectRealtime();
      setNotifications([]);
      setChatThreads([]);
      AsyncStorage.multiRemove([NOTIFS_STORAGE_KEY, CHATS_STORAGE_KEY]).catch(() => {});
      // Still fetch public items listing
      api.items
        .getAll()
        .then((remoteItems) => saveItems(remoteItems))
        .catch(() => {});
    }
  }, [isLoggedIn, user?.id, fetchRemoteData, saveItems]);

  const appendRealtimeMessage = useCallback(
    (payload: RealtimeMessagePayload) => {
      const convId = String(payload.conversation_id);
      const alreadyExists = chatThreadsRef.current.some((t) => t.id === convId);

      if (!alreadyExists) {
        api.conversations
          .getOne(convId)
          .then((fresh) => {
            setChatThreads((prev) => {
              const next = [fresh, ...prev.filter((t) => t.id !== fresh.id)];
              AsyncStorage.setItem(CHATS_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
              return next;
            });
          })
          .catch(() => {});
        return;
      }

      setChatThreads((prev) => {
        const idx = prev.findIndex((t) => t.id === convId);
        if (idx === -1) return prev;
        const target = prev[idx];
        const alreadyHasMsg = target.messages.some((m) => m.id === String(payload.id));
        const currentUserId = user?.id ? String(user.id) : '';
        const updatedThread: ChatConversation = {
          ...target,
          lastMessage: payload.text,
          time: payload.time || target.time,
          unread: String(payload.sender_id) !== currentUserId,
          messages: alreadyHasMsg
            ? target.messages
            : [
                ...target.messages,
                {
                  id: String(payload.id),
                  senderId: String(payload.sender_id),
                  isMe: String(payload.sender_id) === currentUserId,
                  text: payload.text,
                  timestamp: payload.time || target.time,
                  createdAt: payload.created_at || null,
                },
              ],
        };
        const next = [updatedThread, ...prev.filter((t) => t.id !== convId)];
        AsyncStorage.setItem(CHATS_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
        return next;
      });
    },
    [user?.id]
  );

  // Real-time WebSockets (Laravel Reverb) + Push listener + foreground resume (ZERO HTTP polling)
  useEffect(() => {
    if (!isLoggedIn || !user?.id) return;

    const unsubscribeRealtime = subscribeUserRealtime(String(user.id), {
      onNotification: (incomingNotif) => {
        setNotifications((prev) => {
          const withoutDup = prev.filter((n) => n.id !== incomingNotif.id);
          const next = [incomingNotif, ...withoutDup];
          AsyncStorage.setItem(NOTIFS_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
          return next;
        });

        // If notification belongs to a conversation we haven't cached yet, fetch it once
        if (incomingNotif.linkTo?.startsWith('/chat/')) {
          const convId = incomingNotif.linkTo.replace('/chat/', '');
          if (convId && !chatThreadsRef.current.some((t) => t.id === convId)) {
            api.conversations
              .getOne(convId)
              .then((fresh) => {
                setChatThreads((prev) => {
                  const next = [fresh, ...prev.filter((t) => t.id !== fresh.id)];
                  AsyncStorage.setItem(CHATS_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
                  return next;
                });
              })
              .catch(() => {});
          }
        }
      },
      onMessage: appendRealtimeMessage,
    });

    const appStateSub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      const wasBackground = appStateRef.current.match(/inactive|background/);
      appStateRef.current = nextState;
      if (wasBackground && nextState === 'active') {
        fetchRemoteData(true);
      }
    });

    const Notifications = getNotificationsModule();
    const pushSub = Notifications
      ? Notifications.addNotificationReceivedListener(() => {
          fetchRemoteData(true);
        })
      : null;

    return () => {
      unsubscribeRealtime();
      appStateSub.remove();
      pushSub?.remove();
    };
  }, [isLoggedIn, user?.id, fetchRemoteData, appendRealtimeMessage]);

  const refreshThread = useCallback(
    async (threadId: string): Promise<ChatConversation | null> => {
      try {
        const freshThread = await api.conversations.getOne(threadId);
        setChatThreads((prev) => {
          const exists = prev.some((t) => t.id === freshThread.id);
          const next = exists
            ? prev.map((t) => (t.id === freshThread.id ? freshThread : t))
            : [freshThread, ...prev];
          AsyncStorage.setItem(CHATS_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
          return next;
        });
        return freshThread;
      } catch {
        return null;
      }
    },
    []
  );

  const addItem = async (newItemData: {
    title: string;
    category: ItemCategory;
    type: ItemType;
    location: string;
    latitude?: number;
    longitude?: number;
    description: string;
    image?: string;
    secretQuestion?: string;
  }): Promise<Item> => {
    const createdItem = await api.items.create({
      title: newItemData.title,
      category: newItemData.category,
      type: newItemData.type,
      location: newItemData.location,
      latitude: newItemData.latitude,
      longitude: newItemData.longitude,
      description: newItemData.description,
      image_url: newItemData.image,
      secret_question: newItemData.secretQuestion,
    });

    setItems((prev) => {
      const next = [createdItem, ...prev.filter((i) => i.id !== createdItem.id)];
      AsyncStorage.setItem(ITEMS_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });

    return createdItem;
  };

  const markAsResolved = async (id: string): Promise<Item> => {
    const resolvedItem = await api.items.resolve(id);
    setItems((prev) => {
      const next = prev.map((item) => (item.id === id ? resolvedItem : item));
      AsyncStorage.setItem(ITEMS_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
    return resolvedItem;
  };

  const deleteItem = async (id: string): Promise<void> => {
    await api.items.delete(id);
    setItems((prev) => {
      const next = prev.filter((item) => item.id !== id);
      AsyncStorage.setItem(ITEMS_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  };

  const markNotificationRead = (id: string) => {
    api.notifications.markRead(id).catch(() => {});
    setNotifications((prev) => {
      const next = prev.map((n) => (n.id === id ? { ...n, read: true } : n));
      AsyncStorage.setItem(NOTIFS_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  };

  const markAllNotificationsRead = async () => {
    await api.notifications.markAllRead();
    setNotifications((prev) => {
      const next = prev.map((n) => ({ ...n, read: true }));
      AsyncStorage.setItem(NOTIFS_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  };

  const markThreadAsRead = useCallback((threadId: string) => {
    api.conversations.markRead(threadId).catch(() => {});
    setChatThreads((prev) => {
      const next = prev.map((thread) =>
        thread.id === threadId ? { ...thread, unread: false } : thread
      );
      AsyncStorage.setItem(CHATS_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
    const chatLink = `/chat/${threadId}`;
    setNotifications((prev) => {
      const hasLinkedUnread = prev.some((n) => !n.read && n.linkTo === chatLink);
      if (!hasLinkedUnread) return prev;
      const next = prev.map((n) => (n.linkTo === chatLink ? { ...n, read: true } : n));
      AsyncStorage.setItem(NOTIFS_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const sendMessage = async (threadId: string, text: string): Promise<ChatMessage | null> => {
    const trimmed = text.trim();
    if (!trimmed) return null;

    const createdMsg = await api.conversations.sendMessage(threadId, trimmed);

    setChatThreads((prev) => {
      const next = prev.map((thread) => {
        if (thread.id === threadId) {
          const alreadyHasMsg = thread.messages.some((m) => m.id === createdMsg.id);
          return {
            ...thread,
            lastMessage: createdMsg.text,
            time: createdMsg.timestamp || "À l'instant",
            unread: false,
            messages: alreadyHasMsg ? thread.messages : [...thread.messages, createdMsg],
          };
        }
        return thread;
      });
      AsyncStorage.setItem(CHATS_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });

    return createdMsg;
  };

  const createOrGetThread = async (item: Item): Promise<ChatConversation> => {
    const existing = chatThreads.find((t) => t.itemId && t.itemId === item.id);
    if (existing) return existing;

    const createdThread = await api.conversations.create(item.id);

    setChatThreads((prev) => {
      const next = [createdThread, ...prev.filter((t) => t.id !== createdThread.id)];
      AsyncStorage.setItem(CHATS_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });

    return createdThread;
  };

  return (
    <ItemsContext.Provider
      value={{
        items,
        notifications,
        chatThreads,
        isLoadingData,
        refreshData,
        refreshThread,
        appendRealtimeMessage,
        addItem,
        markAsResolved,
        deleteItem,
        markNotificationRead,
        markAllNotificationsRead,
        markThreadAsRead,
        sendMessage,
        createOrGetThread,
      }}
    >
      {children}
    </ItemsContext.Provider>
  );
};

export const useItems = () => {
  const context = useContext(ItemsContext);
  if (!context) {
    throw new Error('useItems must be used within an ItemsProvider');
  }
  return context;
};
