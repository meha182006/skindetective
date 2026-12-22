import { Platform } from "react-native";

/**
 * Default Flask backend URL.
 * - Android emulator reaches host PC via 10.0.2.2:5000
 * - iOS simulator / web reaches host PC via localhost:5000
 * - Physical phone on Wi-Fi: tap "Server Settings" inside the app and enter
 *   http://<YOUR-PC-LAN-IP>:5000 (or your deployed HTTPS cloud URL).
 */
export const DEFAULT_SERVER_URL =
  Platform.OS === "android"
    ? "http://10.0.2.2:5000"
    : "http://127.0.0.1:5000";

export const STORAGE_KEYS = {
  TOKEN: "derma_ai_auth_token",
  USER: "derma_ai_auth_user",
  SERVER_URL: "derma_ai_server_url",
};

export function normalizeServerUrl(url: string): string {
  const trimmed = url.trim().replace(/\/+$/, "");
  if (!trimmed) return DEFAULT_SERVER_URL;
  if (!/^https?:\/\//i.test(trimmed)) {
    return `http://${trimmed}`;
  }
  return trimmed;
}
