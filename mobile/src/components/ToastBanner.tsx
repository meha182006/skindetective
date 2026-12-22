import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useRealtime } from "../context/RealtimeContext";
import { colors, radius, shadow, spacing } from "../theme";

export function ToastBanner() {
  const { toast, dismissToast } = useRealtime();
  const insets = useSafeAreaInsets();

  if (!toast) return null;

  const accent =
    toast.tone === "blue"
      ? colors.secondary
      : toast.tone === "slate"
      ? colors.textMuted
      : colors.primary;

  return (
    <View style={[styles.wrap, { top: insets.top + 8 }]} pointerEvents="box-none">
      <TouchableOpacity
        activeOpacity={0.92}
        onPress={dismissToast}
        style={[styles.card, { borderLeftColor: accent }]}
      >
        <View style={[styles.iconWrap, { backgroundColor: `${accent}18` }]}>
          <Ionicons name="sync" size={16} color={accent} />
        </View>
        <View style={styles.textWrap}>
          <Text style={styles.title}>{toast.title}</Text>
          {toast.subtitle ? <Text style={styles.sub}>{toast.subtitle}</Text> : null}
        </View>
        <Ionicons name="close" size={16} color={colors.textMuted} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: spacing.lg,
    right: spacing.lg,
    zIndex: 999,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: "#140A0E",
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: "rgba(242, 106, 147, 0.3)",
    borderLeftWidth: 4,
    ...shadow.floating,
  },
  iconWrap: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  textWrap: {
    flex: 1,
  },
  title: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.text,
  },
  sub: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 1,
  },
});
