import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { colors, radius, spacing } from "../theme";
import { DistributionPoint, WeeklyPoint } from "../types";

export function WeeklyBarChart({ data }: { data: WeeklyPoint[] }) {
  const maxVal = Math.max(1, ...data.map((d) => d.value));

  return (
    <View style={styles.container}>
      <View style={styles.gridLines} pointerEvents="none">
        <View style={styles.gridLine} />
        <View style={styles.gridLine} />
        <View style={styles.gridLine} />
      </View>
      <View style={styles.barWrap}>
        {data.map((point, idx) => {
          const heightPct = Math.max(10, Math.round((point.value / maxVal) * 100));
          const isCurrent = idx === data.length - 1;
          return (
            <View key={`${point.label}-${idx}`} style={styles.barCol}>
              <Text
                style={[
                  styles.barCount,
                  isCurrent && { color: colors.primaryDark, fontWeight: "800" },
                ]}
              >
                {point.value}
              </Text>
              <View style={[styles.barTrack, isCurrent && styles.barTrackActive]}>
                <View
                  style={[
                    styles.barFill,
                    {
                      height: `${point.value === 0 ? 7 : heightPct}%`,
                      backgroundColor: isCurrent
                        ? colors.primaryDark
                        : point.value === 0
                        ? "#2A1820"
                        : colors.bloodMoon,
                    },
                  ]}
                />
              </View>
              <Text
                style={[
                  styles.barLabel,
                  isCurrent && { color: colors.text, fontWeight: "700" },
                ]}
                numberOfLines={1}
              >
                {point.label.split(" ")[0]}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function DistributionBars({ data }: { data: DistributionPoint[] }) {
  if (!data.length) {
    return (
      <Text style={styles.emptyText}>
        Run your first scan to light up your distribution across all 9 skin categories.
      </Text>
    );
  }
  const total = Math.max(1, data.reduce((sum, item) => sum + item.value, 0));
  const sorted = [...data].sort((a, b) => b.value - a.value).slice(0, 6);

  return (
    <View style={styles.distList}>
      {sorted.map((item, idx) => {
        const pct = Math.round((item.value / total) * 100);
        const color = colors.chartPalette[idx % colors.chartPalette.length];
        return (
          <View key={item.label} style={styles.distRow}>
            <View style={styles.distHeader}>
              <View style={styles.distTitleWrap}>
                <View style={[styles.distDot, { backgroundColor: color }]} />
                <Text style={styles.distLabel} numberOfLines={1}>
                  {item.label}
                </Text>
              </View>
              <Text style={styles.distValue}>
                {item.value} ({pct}%)
              </Text>
            </View>
            <View style={styles.distTrack}>
              <View
                style={[
                  styles.distFill,
                  { width: `${Math.max(4, pct)}%`, backgroundColor: color },
                ]}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "relative",
    height: 140,
    justifyContent: "flex-end",
  },
  gridLines: {
    position: "absolute",
    top: 22,
    bottom: 24,
    left: 0,
    right: 0,
    justifyContent: "space-between",
  },
  gridLine: {
    height: 1,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
  },
  barWrap: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    height: 138,
    paddingTop: spacing.xs,
  },
  barCol: {
    flex: 1,
    alignItems: "center",
    height: "100%",
  },
  barCount: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.textMuted,
    marginBottom: 5,
  },
  barTrack: {
    flex: 1,
    width: "56%",
    maxWidth: 24,
    justifyContent: "flex-end",
    backgroundColor: "#140D11",
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.06)",
    overflow: "hidden",
  },
  barTrackActive: {
    borderColor: "rgba(242, 106, 147, 0.35)",
  },
  barFill: {
    width: "100%",
    borderRadius: radius.sm,
  },
  barLabel: {
    fontSize: 10.5,
    color: colors.textMuted,
    marginTop: 6,
  },
  distList: {
    gap: 10,
  },
  distRow: {
    gap: 5,
  },
  distHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  distTitleWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
    marginRight: 8,
  },
  distDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  distLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
    flex: 1,
  },
  distValue: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.textSecondary,
  },
  distTrack: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: "#1A1015",
    overflow: "hidden",
  },
  distFill: {
    height: "100%",
    borderRadius: radius.pill,
  },
  emptyText: {
    fontSize: 13,
    color: colors.textMuted,
    lineHeight: 19,
    paddingVertical: spacing.xs,
  },
});
