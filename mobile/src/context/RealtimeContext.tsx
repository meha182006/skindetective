import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AppState, AppStateStatus } from "react-native";

import { dermaApi } from "../api";
import { AnalysisRecord } from "../types";
import { useAuth } from "./AuthContext";

export interface SyncToast {
  id: number;
  title: string;
  subtitle?: string;
  tone: "teal" | "blue" | "slate";
}

type AnalysisCreatedListener = (record: AnalysisRecord) => void;
type AnalysisDeletedListener = (payload: { id: number }) => void;
type StatsUpdatedListener = () => void;

interface RealtimeContextValue {
  connected: boolean;
  connecting: boolean;
  lastSyncedAt: string | null;
  toast: SyncToast | null;
  dismissToast: () => void;
  showToast: (title: string, subtitle?: string, tone?: SyncToast["tone"]) => void;
  notifyLocalChange: () => void;
  subscribeAnalysisCreated: (fn: AnalysisCreatedListener) => () => void;
  subscribeAnalysisDeleted: (fn: AnalysisDeletedListener) => () => void;
  subscribeStatsUpdated: (fn: StatsUpdatedListener) => () => void;
}

const POLL_INTERVAL_MS = 5000;

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

/**
 * Live-sync layer that works against the UNMODIFIED Skin Detective website
 * (no server edits or WebSockets required):
 *
 * - Polls GET /api/stats/user every 5s while the app is open & active.
 * - Automatically pauses when backgrounded (AppState).
 * - Detects new/deleted scans made on the website and refreshes Dashboard,
 *   History, and Compare instantly with a subtle toast notification.
 */
export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const { serverUrl, user } = useAuth();
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [toast, setToast] = useState<SyncToast | null>(null);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevTotalRef = useRef<number | null>(null);
  const prevLatestIdRef = useRef<number | null>(null);
  const appStateRef = useRef<AppStateStatus>((AppState.currentState as AppStateStatus) || "active");

  const createdListeners = useRef<Set<AnalysisCreatedListener>>(new Set());
  const deletedListeners = useRef<Set<AnalysisDeletedListener>>(new Set());
  const statsListeners = useRef<Set<StatsUpdatedListener>>(new Set());

  const showToast = useCallback(
    (title: string, subtitle?: string, tone: SyncToast["tone"] = "teal") => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      setToast({ id: Date.now(), title, subtitle, tone });
      toastTimerRef.current = setTimeout(() => setToast(null), 4000);
    },
    []
  );

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(null);
  }, []);

  const syncOnce = useCallback(
    async (silent = true) => {
      if (!user) return;
      if (!silent) setConnecting(true);
      try {
        const res = await dermaApi.stats(serverUrl);
        const total = res.stats.total_analyses;
        const latest = res.stats.last_analysis;
        const latestId = latest?.id ?? null;

        setConnected(true);
        setConnecting(false);
        setLastSyncedAt(new Date().toLocaleTimeString());

        const prevTotal = prevTotalRef.current;
        const prevLatest = prevLatestIdRef.current;

        if (prevTotal !== null) {
          if (total > prevTotal || (latestId !== null && latestId !== prevLatest && total >= prevTotal)) {
            statsListeners.current.forEach((fn) => fn());
            if (latest) {
              createdListeners.current.forEach((fn) =>
                fn({
                  id: latest.id,
                  predicted_class: latest.predicted_class,
                  confidence: latest.confidence,
                  is_uncertain: false,
                  top3: [],
                  quality: {},
                  created_at: latest.created_at,
                  has_image: true,
                  has_gradcam: true,
                  image_url: `/analysis/image/${latest.id}`,
                  gradcam_url: `/analysis/gradcam/${latest.id}`,
                  pdf_url: `/report/${latest.id}/pdf`,
                })
              );
              showToast(
                "New scan synced",
                `${latest.predicted_class} · ${(latest.confidence * 100).toFixed(1)}%`,
                "teal"
              );
            }
          } else if (total < prevTotal) {
            statsListeners.current.forEach((fn) => fn());
            if (prevLatest !== null && prevLatest !== latestId) {
              deletedListeners.current.forEach((fn) => fn({ id: prevLatest }));
            }
            showToast("History updated", "A scan was removed on the database.", "slate");
          }
        }

        prevTotalRef.current = total;
        prevLatestIdRef.current = latestId;
      } catch {
        setConnected(false);
        setConnecting(false);
      }
    },
    [serverUrl, user, showToast]
  );

  const notifyLocalChange = useCallback(() => {
    syncOnce(true);
  }, [syncOnce]);

  useEffect(() => {
    if (!user) {
      prevTotalRef.current = null;
      prevLatestIdRef.current = null;
      setConnected(false);
      setConnecting(false);
      return;
    }

    syncOnce(false);

    const timer = setInterval(() => {
      if (appStateRef.current === "active") {
        syncOnce(true);
      }
    }, POLL_INTERVAL_MS);

    const sub = AppState.addEventListener("change", (nextState) => {
      const wasBackground = appStateRef.current !== "active";
      appStateRef.current = nextState;
      if (wasBackground && nextState === "active") {
        syncOnce(true);
      }
    });

    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [user, syncOnce]);

  const subscribeAnalysisCreated = useCallback((fn: AnalysisCreatedListener) => {
    createdListeners.current.add(fn);
    return () => {
      createdListeners.current.delete(fn);
    };
  }, []);

  const subscribeAnalysisDeleted = useCallback((fn: AnalysisDeletedListener) => {
    deletedListeners.current.add(fn);
    return () => {
      deletedListeners.current.delete(fn);
    };
  }, []);

  const subscribeStatsUpdated = useCallback((fn: StatsUpdatedListener) => {
    statsListeners.current.add(fn);
    return () => {
      statsListeners.current.delete(fn);
    };
  }, []);

  return (
    <RealtimeContext.Provider
      value={{
        connected,
        connecting,
        lastSyncedAt,
        toast,
        dismissToast,
        showToast,
        notifyLocalChange,
        subscribeAnalysisCreated,
        subscribeAnalysisDeleted,
        subscribeStatsUpdated,
      }}
    >
      {children}
    </RealtimeContext.Provider>
  );
}

export function useRealtime(): RealtimeContextValue {
  const ctx = useContext(RealtimeContext);
  if (!ctx) throw new Error("useRealtime must be used inside RealtimeProvider");
  return ctx;
}
