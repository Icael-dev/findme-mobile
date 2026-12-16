import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { UserProfile } from '@/types';
import { api, getAuthToken, setAuthToken, setOnUnauthorizedHandler } from '@/services/api';
import {
  registerForPushNotificationsAsync,
  unregisterPushNotificationsAsync,
} from '@/services/pushNotifications';

export interface AuthResult {
  success: boolean;
  error?: string;
}

interface AuthContextType {
  user: UserProfile | null;
  isLoggedIn: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<AuthResult>;
  signup: (name: string, email: string, password: string) => Promise<AuthResult>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateProfile: (updates: Partial<UserProfile>) => void;
}

const AUTH_STORAGE_KEY = '@findme_user_session';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const clearLocalSession = useCallback(async () => {
    setUser(null);
    setIsLoggedIn(false);
    await AsyncStorage.removeItem(AUTH_STORAGE_KEY).catch(() => {});
  }, []);

  useEffect(() => {
    setOnUnauthorizedHandler(() => {
      clearLocalSession();
    });
    return () => setOnUnauthorizedHandler(null);
  }, [clearLocalSession]);

  const loadSession = useCallback(async () => {
    setIsLoading(true);
    try {
      const token = await getAuthToken();
      if (!token) {
        await clearLocalSession();
        return;
      }

      const remoteUser = await api.auth.me();
      setUser(remoteUser);
      setIsLoggedIn(true);
      await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(remoteUser));
      AsyncStorage.getItem('@findme_push_enabled')
        .then((val) => {
          if (val === null || JSON.parse(val) !== false) {
            registerForPushNotificationsAsync().catch(() => {});
          }
        })
        .catch(() => {});
    } catch {
      await setAuthToken(null);
      await clearLocalSession();
    } finally {
      setIsLoading(false);
    }
  }, [clearLocalSession]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const refreshUser = async () => {
    const token = await getAuthToken();
    if (!token) return;
    try {
      const remoteUser = await api.auth.me();
      setUser(remoteUser);
      setIsLoggedIn(true);
      await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(remoteUser));
      AsyncStorage.getItem('@findme_push_enabled')
        .then((val) => {
          if (val === null || JSON.parse(val) !== false) {
            registerForPushNotificationsAsync().catch(() => {});
          }
        })
        .catch(() => {});
    } catch {
      // handled by 401 handler if expired
    }
  };

  const login = async (email: string, password: string): Promise<AuthResult> => {
    try {
      const { user: remoteUser } = await api.auth.login({ email, password });
      setUser(remoteUser);
      setIsLoggedIn(true);
      await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(remoteUser));
      registerForPushNotificationsAsync().catch(() => {});
      return { success: true };
    } catch (e: any) {
      return {
        success: false,
        error: e?.message || 'Identifiants incorrects ou serveur inaccessible.',
      };
    }
  };

  const signup = async (name: string, email: string, password: string): Promise<AuthResult> => {
    try {
      const { user: remoteUser } = await api.auth.register({ name, email, password });
      setUser(remoteUser);
      setIsLoggedIn(true);
      await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(remoteUser));
      registerForPushNotificationsAsync().catch(() => {});
      return { success: true };
    } catch (e: any) {
      return {
        success: false,
        error: e?.message || "Impossible de créer le compte pour l'instant.",
      };
    }
  };

  const logout = async () => {
    await unregisterPushNotificationsAsync();
    await api.auth.logout();
    await clearLocalSession();
  };

  const updateProfile = (updates: Partial<UserProfile>) => {
    if (!user) return;
    const updated = { ...user, ...updates };
    setUser(updated);
    AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(updated)).catch(() => {});
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoggedIn,
        isLoading,
        login,
        signup,
        logout,
        refreshUser,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
