import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

import { dermaApi } from "../api";
import { DEFAULT_SERVER_URL, normalizeServerUrl, STORAGE_KEYS } from "../config";
import { UserProfile } from "../types";

interface AuthContextValue {
  isHydrated: boolean;
  serverUrl: string;
  /** Session marker for existing screens (cookie auth is managed automatically by fetch). */
  token: string | null;
  user: UserProfile | null;
  setServerUrl: (url: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (fullName: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateLocalUser: (patch: Partial<UserProfile>) => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isHydrated, setIsHydrated] = useState(false);
  const [serverUrl, setServerUrlState] = useState(DEFAULT_SERVER_URL);
  const [user, setUser] = useState<UserProfile | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const [savedUrl, savedUser] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.SERVER_URL),
          AsyncStorage.getItem(STORAGE_KEYS.USER),
        ]);
        const resolvedUrl = savedUrl ? normalizeServerUrl(savedUrl) : DEFAULT_SERVER_URL;
        setServerUrlState(resolvedUrl);

        if (savedUser) {
          const parsed = JSON.parse(savedUser) as UserProfile;
          // Verify whether the server session cookie is still active
          try {
            const fresh = await dermaApi.getProfile(resolvedUrl, parsed.email, parsed.full_name);
            setUser(fresh);
            await AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(fresh));
          } catch (err) {
            const status = (err as { status?: number })?.status;
            if (status === 401) {
              await AsyncStorage.removeItem(STORAGE_KEYS.USER);
              setUser(null);
            } else {
              // Offline temporarily: keep cached profile so user sees clear status
              setUser(parsed);
            }
          }
        }
      } catch {
        // Ignore corrupt storage
      } finally {
        setIsHydrated(true);
      }
    })();
  }, []);

  const setServerUrl = useCallback(async (url: string) => {
    const normalized = normalizeServerUrl(url);
    setServerUrlState(normalized);
    await AsyncStorage.setItem(STORAGE_KEYS.SERVER_URL, normalized);
  }, []);

  const persistUser = useCallback(async (nextUser: UserProfile) => {
    setUser(nextUser);
    await AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(nextUser));
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const profile = await dermaApi.login(serverUrl, email.trim().toLowerCase(), password);
      await persistUser(profile);
    },
    [serverUrl, persistUser]
  );

  const register = useCallback(
    async (fullName: string, email: string, password: string) => {
      const profile = await dermaApi.register(
        serverUrl,
        fullName.trim(),
        email.trim().toLowerCase(),
        password
      );
      await persistUser(profile);
    },
    [serverUrl, persistUser]
  );

  const logout = useCallback(async () => {
    await dermaApi.logout(serverUrl);
    setUser(null);
    await AsyncStorage.removeItem(STORAGE_KEYS.USER);
  }, [serverUrl]);

  const updateLocalUser = useCallback((patch: Partial<UserProfile>) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    const fresh = await dermaApi.getProfile(serverUrl, user.email, user.full_name);
    await persistUser(fresh);
  }, [serverUrl, user, persistUser]);

  return (
    <AuthContext.Provider
      value={{
        isHydrated,
        serverUrl,
        token: user ? "cookie-session" : null,
        user,
        setServerUrl,
        login,
        register,
        logout,
        updateLocalUser,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
