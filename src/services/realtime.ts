import Pusher, { Channel } from 'pusher-js';
import { API_BASE_URL, getAuthToken } from '@/services/api';
import { NotificationItem } from '@/types';

export interface RealtimeMessagePayload {
  id: string;
  conversation_id: string;
  sender_id: string;
  text: string;
  time: string;
  created_at?: string;
}

interface RealtimeNotificationPayload {
  id: string;
  title: string;
  subtitle: string;
  type: 'message' | 'location' | 'system';
  read: boolean;
  link_to?: string;
  time?: string;
  created_at?: string;
}

let pusherClient: Pusher | null = null;
let currentUserChannelName: string | null = null;
let isConnected = false;
const statusListeners = new Set<(connected: boolean) => void>();

function notifyStatusListeners(connected: boolean) {
  if (isConnected === connected) return;
  isConnected = connected;
  statusListeners.forEach((cb) => cb(connected));
}

export function isRealtimeConnected(): boolean {
  return isConnected;
}

export function subscribeRealtimeStatus(cb: (connected: boolean) => void): () => void {
  statusListeners.add(cb);
  cb(isConnected);
  return () => {
    statusListeners.delete(cb);
  };
}

function parseBaseUrlHostAndScheme(baseUrl: string): { host: string; isHttps: boolean } {
  // Regex instead of `new URL().hostname`, which throws "not implemented" on React Native Hermes
  const match = baseUrl.match(/^(https?):\/\/([^/:?#]+)/i);
  if (match) {
    return {
      isHttps: match[1].toLowerCase() === 'https',
      host: match[2],
    };
  }
  return { host: '127.0.0.1', isHttps: false };
}

function getReverbConfig() {
  const appKey = process.env.EXPO_PUBLIC_REVERB_APP_KEY?.trim() || 'ocyqqgkds53kzjwzji5u';
  const parsed = parseBaseUrlHostAndScheme(API_BASE_URL || '');

  const host = process.env.EXPO_PUBLIC_REVERB_HOST?.trim() || parsed.host;
  const schemeEnv = process.env.EXPO_PUBLIC_REVERB_SCHEME?.trim().toLowerCase();
  const isHttps = schemeEnv ? schemeEnv === 'https' : parsed.isHttps;
  const port = Number(process.env.EXPO_PUBLIC_REVERB_PORT || (isHttps ? 443 : 6001));

  return {
    appKey,
    host,
    port,
    forceTLS: isHttps,
  };
}

function getOrCreatePusherClient(): Pusher | null {
  if (pusherClient) return pusherClient;

  const cfg = getReverbConfig();
  if (!cfg.appKey || !API_BASE_URL) return null;

  try {
    pusherClient = new Pusher(cfg.appKey, {
      cluster: 'mt1',
      wsHost: cfg.host,
      wsPort: cfg.port,
      wssPort: cfg.port,
      forceTLS: cfg.forceTLS,
      enabledTransports: cfg.forceTLS ? ['wss'] : ['ws'],
      disabledTransports: ['xhr_streaming', 'xhr_polling', 'sockjs'],
      disableStats: true,
      authorizer: (channel) => ({
        authorize: async (socketId, callback) => {
          try {
            const token = await getAuthToken();
            if (!token) {
              callback(new Error('Unauthenticated'), null);
              return;
            }
            const response = await fetch(`${API_BASE_URL}/broadcasting/auth`, {
              method: 'POST',
              headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({
                socket_id: socketId,
                channel_name: channel.name,
              }),
            });
            if (!response.ok) {
              const text = await response.text().catch(() => '');
              if (__DEV__) {
                console.warn('[Reverb Auth Error]', response.status, text);
              }
              callback(new Error(`Auth failed (${response.status})`), null);
              return;
            }
            const data = await response.json();
            callback(null, data);
          } catch (error: any) {
            if (__DEV__) {
              console.warn('[Reverb Auth Exception]', error?.message || error);
            }
            callback(error instanceof Error ? error : new Error('Auth error'), null);
          }
        },
      }),
    });

    pusherClient.connection.bind('state_change', (states: { previous: string; current: string }) => {
      if (__DEV__) {
        console.log(`[Reverb WS] ${states.previous} -> ${states.current} (${cfg.host}:${cfg.port})`);
      }
      notifyStatusListeners(states.current === 'connected');
    });

    pusherClient.connection.bind('error', (err: any) => {
      if (__DEV__) {
        console.warn('[Reverb WS Error]', err?.error?.data || err?.message || err);
      }
    });

    return pusherClient;
  } catch (e: any) {
    if (__DEV__) {
      console.warn('[Reverb Init Error]', e?.message || e);
    }
    return null;
  }
}

export function subscribeUserRealtime(
  userId: string,
  handlers: {
    onNotification?: (notification: NotificationItem) => void;
    onMessage?: (payload: RealtimeMessagePayload) => void;
  }
): () => void {
  const client = getOrCreatePusherClient();
  if (!client || !userId) return () => {};

  const channelName = `private-user.${userId}`;
  if (currentUserChannelName && currentUserChannelName !== channelName) {
    client.unsubscribe(currentUserChannelName);
  }
  currentUserChannelName = channelName;

  const channel: Channel = client.subscribe(channelName);

  const handleNotification = (raw: RealtimeNotificationPayload) => {
    handlers.onNotification?.({
      id: String(raw.id),
      title: raw.title || 'Notification',
      subtitle: raw.subtitle || '',
      time: raw.time || "À l'instant",
      type: raw.type || 'system',
      read: Boolean(raw.read),
      period: 'today',
      linkTo: raw.link_to || '/notifications',
    });
  };

  const handleMessage = (raw: RealtimeMessagePayload) => {
    handlers.onMessage?.(raw);
  };

  channel.bind('notification.created', handleNotification);
  channel.bind('message.sent', handleMessage);
  channel.bind('pusher:subscription_succeeded', () => {
    if (__DEV__) console.log(`[Reverb] Subscribed: ${channelName}`);
  });
  channel.bind('pusher:subscription_error', (status: any) => {
    if (__DEV__) console.warn(`[Reverb] Subscription error on ${channelName}:`, status);
  });

  return () => {
    channel.unbind('notification.created', handleNotification);
    channel.unbind('message.sent', handleMessage);
    channel.unbind('pusher:subscription_succeeded');
    channel.unbind('pusher:subscription_error');
    client.unsubscribe(channelName);
    if (currentUserChannelName === channelName) {
      currentUserChannelName = null;
    }
  };
}

export function subscribeConversationRealtime(
  conversationId: string,
  onMessage: (payload: RealtimeMessagePayload) => void
): () => void {
  const client = getOrCreatePusherClient();
  if (!client || !conversationId) return () => {};

  const channelName = `private-conversation.${conversationId}`;
  const channel: Channel = client.subscribe(channelName);
  channel.bind('message.sent', onMessage);
  channel.bind('pusher:subscription_succeeded', () => {
    if (__DEV__) console.log(`[Reverb] Subscribed: ${channelName}`);
  });
  channel.bind('pusher:subscription_error', (status: any) => {
    if (__DEV__) console.warn(`[Reverb] Subscription error on ${channelName}:`, status);
  });

  return () => {
    channel.unbind('message.sent', onMessage);
    channel.unbind('pusher:subscription_succeeded');
    channel.unbind('pusher:subscription_error');
    client.unsubscribe(channelName);
  };
}

export function reconnectRealtime(): void {
  if (pusherClient) {
    try {
      pusherClient.connect();
    } catch {
      // ignore
    }
  }
}

export function disconnectRealtime(): void {
  notifyStatusListeners(false);
  if (pusherClient) {
    try {
      pusherClient.disconnect();
    } catch {
      // ignore
    }
    pusherClient = null;
    currentUserChannelName = null;
  }
}
