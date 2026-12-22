import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { useRealtime } from "../context/RealtimeContext";
import { colors, radius } from "../theme";

export function LiveSyncBadge() {
  const { connected, connecting } = useRealtime();

  const label = connected ? "Live" : connecting ? "Syncing" : "Offline";
  const bg = connected
    ? colors.successSoft
    : connecting
    ? colors.warningSoft
    : colors.surfaceMuted;
  const borderColor = connected
    ? "rgba(52, 211, 153, 0.45)"
    : connecting
    ? colors.warningBorder
    : colors.borderStrong;
  const fg = connected
    ? colors.success
    : connecting
    ? colors.warning
    : colors.textMuted;

  return (
    <View style={[styles.pill, { backgroundColor: bg, borderColor }]}>
      <View style={[styles.dot, { backgroundColor: fg }]} />
      <Text style={[styles.text, { color: fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  text: {
    fontSize: 11.5,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
});
