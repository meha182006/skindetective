import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { colors, radius, spacing } from "../theme";
import { DistributionPoint, WeeklyPoint } from "../types";

export function WeeklyBarChart({ data }: { data: WeeklyPoint[] }) {
  const maxVal = Math.max(1, ...data.map((d) => d.value));

  return (
    <View style={styles.barWrap}>
      {data.map((point, idx) => {
        const heightPct = Math.max(8, Math.round((point.value / maxVal) * 100));
        const isCurrent = idx === data.length - 1;
        return (
          <View key={`${point.label}-${idx}`} style={styles.barCol}>
            <Text style={styles.barCount}>{point.value}</Text>
            <View style={styles.barTrack}>
              <View
                style={[
                  styles.barFill,
                  {
                    height: `${point.value === 0 ? 6 : heightPct}%`,
                    backgroundColor: isCurrent
                      ? colors.primary
                      : point.value === 0
                      ? colors.border
                      : colors.secondary,
                  },
                ]}
              />
            </View>
            <Text style={styles.barLabel} numberOfLines={1}>
              {point.label.split(" ")[0]}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

export function DistributionBars({ data }: { data: DistributionPoint[] }) {
  if (!data.length) {
    return (
      <Text style={styles.emptyText}>
        Run a scan to see your class breakdown across the 9 categories.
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
  barWrap: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    height: 132,
    paddingTop: spacing.sm,
  },
  barCol: {
    flex: 1,
    alignItems: "center",
    height: "100%",
  },
  barCount: {
    fontSize: 10.5,
    fontWeight: "600",
    color: colors.textMuted,
    marginBottom: 4,
  },
  barTrack: {
    flex: 1,
    width: "54%",
    maxWidth: 24,
    justifyContent: "flex-end",
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.sm,
    overflow: "hidden",
  },
  barFill: {
    width: "100%",
    borderRadius: radius.sm,
  },
  barLabel: {
    fontSize: 10,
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
    fontSize: 12.5,
    fontWeight: "600",
    color: colors.text,
    flex: 1,
  },
  distValue: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.textMuted,
  },
  distTrack: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    overflow: "hidden",
  },
  distFill: {
    height: "100%",
    borderRadius: radius.pill,
  },
  emptyText: {
    fontSize: 13,
    color: colors.textMuted,
    paddingVertical: spacing.sm,
  },
});
