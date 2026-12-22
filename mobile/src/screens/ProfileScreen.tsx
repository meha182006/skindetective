import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { dermaApi } from "../api";
import { DisclaimerBanner } from "../components/DisclaimerBanner";
import { LiveSyncBadge } from "../components/LiveSyncBadge";
import { ServerSettingsModal } from "../components/ServerSettingsModal";
import { useAuth } from "../context/AuthContext";
import { useRealtime } from "../context/RealtimeContext";
import { colors, radius, shadow, spacing } from "../theme";

export function ProfileScreen() {
  const { user, serverUrl, token, setServerUrl, updateLocalUser, logout } = useAuth();
  const { connected, lastSyncedAt, showToast } = useRealtime();

  const [fullName, setFullName] = useState(user?.full_name || "");
  const [savingName, setSavingName] = useState(false);
  const [rating, setRating] = useState(5);
  const [comments, setComments] = useState("");
  const [sendingFb, setSendingFb] = useState(false);
  const [serverModal, setServerModal] = useState(false);

  const handleSaveName = async () => {
    if (!token || fullName.trim().length < 2) {
      Alert.alert("Invalid name", "Please enter at least 2 characters.");
      return;
    }
    setSavingName(true);
    try {
      const res = await dermaApi.updateProfile(serverUrl, fullName.trim());
      updateLocalUser(res.user);
      showToast("Profile updated", "Saved to the shared database.", "blue");
    } catch (err) {
      Alert.alert("Update failed", err instanceof Error ? err.message : "Try again.");
    } finally {
      setSavingName(false);
    }
  };

  const handleFeedback = async () => {
    if (!token) return;
    setSendingFb(true);
    try {
      await dermaApi.submitFeedback(serverUrl, rating, comments.trim());
      setComments("");
      showToast("Feedback submitted", "Visible on the Admin Dashboard.", "teal");
    } catch (err) {
      Alert.alert("Error", err instanceof Error ? err.message : "Could not send feedback.");
    } finally {
      setSendingFb(false);
    }
  };

  const initials = (user?.full_name || user?.email || "D").charAt(0).toUpperCase();

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>Profile & Sync</Text>
          <LiveSyncBadge />
        </View>

        {/* User summary */}
        <View style={styles.userCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.userName}>{user?.full_name || "Member"}</Text>
            <Text style={styles.userEmail}>{user?.email}</Text>
            <Text style={styles.userMeta}>
              {user?.is_admin ? "Admin Account" : "Educational Member"}
              {user?.created_at ? ` · Joined ${user.created_at}` : ""}
            </Text>
          </View>
        </View>

        {/* Sync status */}
        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>Database & Live Sync Status</Text>
          <View style={styles.statusRow}>
            <Text style={styles.statusKey}>Live DB Sync</Text>
            <Text style={[styles.statusVal, { color: connected ? colors.success : colors.warning }]}>
              {connected ? "Connected (Auto-sync 5s)" : "Reconnecting / Offline"}
            </Text>
          </View>
          <View style={styles.statusRow}>
            <Text style={styles.statusKey}>Last Event Synced</Text>
            <Text style={styles.statusVal}>{lastSyncedAt || "—"}</Text>
          </View>
          <View style={styles.statusRow}>
            <Text style={styles.statusKey}>Server URL</Text>
            <Text style={styles.statusVal} numberOfLines={1}>
              {serverUrl}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => setServerModal(true)}
            style={styles.secondaryBtn}
          >
            <Ionicons name="settings-outline" size={16} color={colors.primaryDark} />
            <Text style={styles.secondaryBtnText}>Configure Backend Server URL</Text>
          </TouchableOpacity>
        </View>

        {/* Edit name */}
        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>Account Details</Text>
          <Text style={styles.label}>Display name</Text>
          <TextInput
            value={fullName}
            onChangeText={setFullName}
            style={styles.input}
            placeholder="Your full name"
            placeholderTextColor={colors.textMuted}
          />
          <TouchableOpacity
            onPress={handleSaveName}
            disabled={savingName}
            style={styles.primaryBtn}
          >
            {savingName ? (
              <ActivityIndicator color={colors.textInverse} />
            ) : (
              <Text style={styles.primaryBtnText}>Save & Sync Profile</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Feedback */}
        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>Share Demo Feedback</Text>
          <Text style={styles.sectionSub}>
            Submissions appear instantly on the web Admin Dashboard.
          </Text>
          <View style={styles.starsRow}>
            {[1, 2, 3, 4, 5].map((star) => (
              <TouchableOpacity key={star} onPress={() => setRating(star)}>
                <Ionicons
                  name={star <= rating ? "star" : "star-outline"}
                  size={28}
                  color={star <= rating ? "#F59E0B" : colors.borderStrong}
                />
              </TouchableOpacity>
            ))}
          </View>
          <TextInput
            value={comments}
            onChangeText={setComments}
            multiline
            placeholder="Optional notes on accuracy, UI, or educational clarity…"
            placeholderTextColor={colors.textMuted}
            style={[styles.input, { minHeight: 74, textAlignVertical: "top" }]}
          />
          <TouchableOpacity
            onPress={handleFeedback}
            disabled={sendingFb}
            style={[styles.secondaryBtn, { marginTop: spacing.md }]}
          >
            {sendingFb ? (
              <ActivityIndicator color={colors.primaryDark} />
            ) : (
              <Text style={styles.secondaryBtnText}>Send Feedback</Text>
            )}
          </TouchableOpacity>
        </View>

        <DisclaimerBanner />

        <TouchableOpacity onPress={logout} style={styles.logoutBtn}>
          <Ionicons name="log-out-outline" size={18} color={colors.danger} />
          <Text style={styles.logoutText}>Sign Out of Derma AI</Text>
        </TouchableOpacity>
      </ScrollView>

      <ServerSettingsModal
        visible={serverModal}
        currentUrl={serverUrl}
        onSave={setServerUrl}
        onClose={() => setServerModal(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 36 },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  title: { fontSize: 22, fontWeight: "800", color: colors.text },
  userCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 22, fontWeight: "800", color: colors.textInverse },
  userName: { fontSize: 17, fontWeight: "700", color: colors.text },
  userEmail: { fontSize: 13, color: colors.textSecondary, marginTop: 1 },
  userMeta: { fontSize: 11.5, color: colors.textMuted, marginTop: 3 },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: colors.text, marginBottom: spacing.sm },
  sectionSub: { fontSize: 12, color: colors.textMuted, marginBottom: spacing.sm },
  statusRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceMuted,
  },
  statusKey: { fontSize: 13, color: colors.textSecondary, fontWeight: "500" },
  statusVal: { fontSize: 12.5, color: colors.text, fontWeight: "700", flexShrink: 1, textAlign: "right" },
  label: { fontSize: 12.5, fontWeight: "600", color: colors.text, marginBottom: 6 },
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
  primaryBtn: {
    marginTop: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 12,
    alignItems: "center",
  },
  primaryBtnText: { color: colors.textInverse, fontWeight: "700", fontSize: 14 },
  secondaryBtn: {
    marginTop: spacing.md,
    flexDirection: "row",
    gap: 8,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: radius.md,
    paddingVertical: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryBtnText: { color: colors.primaryDark, fontWeight: "700", fontSize: 13.5 },
  starsRow: { flexDirection: "row", gap: 10, marginVertical: spacing.sm },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    borderRadius: radius.md,
    paddingVertical: 13,
  },
  logoutText: { color: colors.danger, fontWeight: "700", fontSize: 14.5 },
});
