export type ItemType = 'perdu' | 'trouve' | 'resolu';

export type ItemCategory =
  | 'all'
  | 'cles'
  | 'electronique'
  | 'sacs'
  | 'portefeuilles'
  | 'accessoires'
  | (string & {});

export interface UserProfile {
  id?: string;
  name: string;
  avatar: string;
  location: string;
  email?: string;
  phone?: string;
  isVerified: boolean;
  verificationLevel?: 'none' | 'phone' | 'certified';
}

export interface UserSession {
  id: string;
  name: string;
  is_current: boolean;
  last_used_at: string;
  created_at?: string | null;
}

export interface Item {
  id: string;
  userId?: string;
  title: string;
  category: ItemCategory;
  type: ItemType;
  location: string;
  date: string;
  description: string;
  image: string;
  user: UserProfile;
  secretQuestion?: string;
  latitude?: number | null;
  longitude?: number | null;
  isApproximateLocation?: boolean;
  distance_km?: number | null;
  createdAt?: string | null;
}

export interface NotificationItem {
  id: string;
  title: string;
  subtitle: string;
  time: string;
  read: boolean;
  type: 'message' | 'location' | 'system';
  period: 'today' | 'week';
  linkTo?: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  text: string;
  timestamp: string;
  isMe: boolean;
  createdAt?: string | null;
}

export interface ChatThread {
  id: string;
  itemId?: string;
  userName: string;
  userAvatar: string;
  userInitials?: string;
  lastMessage: string;
  time: string;
  unread: boolean;
  itemTitle: string;
  itemLocation: string;
  itemImage: string;
}

export interface ChatConversation extends ChatThread {
  messages: ChatMessage[];
}
