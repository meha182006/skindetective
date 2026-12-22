import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { dermaApi } from "../api";
import { normalizeServerUrl } from "../config";
import { colors, radius, shadow, spacing } from "../theme";

interface Props {
  visible: boolean;
  currentUrl: string;
  onSave: (url: string) => Promise<void>;
  onClose: () => void;
}

export function ServerSettingsModal({ visible, currentUrl, onSave, onClose }: Props) {
  const [urlInput, setUrlInput] = useState(currentUrl);
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    if (visible) {
      setUrlInput(currentUrl);
      setStatus(null);
    }
  }, [visible, currentUrl]);

  const handleTest = async () => {
    setTesting(true);
    setStatus(null);
    const normalized = normalizeServerUrl(urlInput);
    try {
      const res = await dermaApi.health(normalized);
      setStatus({
        ok: true,
        msg: `Connected to ${res.app} · Live 5s DB sync ready`,
      });
    } catch (err) {
      setStatus({
        ok: false,
        msg: err instanceof Error ? err.message : "Could not reach server.",
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    await onSave(urlInput);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={styles.iconCircle}>
              <Ionicons name="server-outline" size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Website / Server URL</Text>
              <Text style={styles.sub}>Unmodified Skin Detective Flask server URL</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          <Text style={styles.label}>Server address</Text>
          <TextInput
            value={urlInput}
            onChangeText={setUrlInput}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="http://192.168.1.25:5000"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
          />

          <Text style={styles.hint}>
            • Android Emulator: http://10.0.2.2:5000{"\n"}
            • iOS Simulator: http://127.0.0.1:5000{"\n"}
            • Physical phone (same Wi-Fi): http://&lt;PC-LAN-IP&gt;:5000{"\n"}
            • Deployed cloud server: https://your-derma-ai-host.com
          </Text>

          {status && (
            <View
              style={[
                styles.statusBox,
                status.ok ? styles.statusOk : styles.statusErr,
              ]}
            >
              <Ionicons
                name={status.ok ? "checkmark-circle" : "alert-circle"}
                size={16}
                color={status.ok ? colors.success : colors.danger}
              />
              <Text
                style={[
                  styles.statusText,
                  { color: status.ok ? "#A7F3D0" : "#FECDD3" },
                ]}
              >
                {status.msg}
              </Text>
            </View>
          )}

          <View style={styles.actions}>
            <TouchableOpacity
              onPress={handleTest}
              style={styles.secondaryBtn}
              disabled={testing}
            >
              {testing ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Text style={styles.secondaryText}>Test Connection</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity onPress={handleSave} style={styles.primaryBtn}>
              <Text style={styles.primaryText}>Save & Apply</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "center",
    padding: spacing.xl,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    ...shadow.floating,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 17,
    fontWeight: "700",
    color: colors.text,
  },
  sub: {
    fontSize: 12,
    color: colors.textMuted,
  },
  closeBtn: {
    padding: 4,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 11,
    fontSize: 14,
    color: colors.text,
    backgroundColor: colors.bg,
  },
  hint: {
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 18,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  statusBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  statusOk: {
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: "rgba(52, 211, 153, 0.4)",
  },
  statusErr: {
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
  },
  statusText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 17,
  },
  actions: {
    flexDirection: "row",
    gap: spacing.md,
  },
  secondaryBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryText: {
    color: colors.primaryDark,
    fontWeight: "700",
    fontSize: 13.5,
  },
  primaryBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: {
    color: colors.textInverse,
    fontWeight: "700",
    fontSize: 13.5,
  },
});
