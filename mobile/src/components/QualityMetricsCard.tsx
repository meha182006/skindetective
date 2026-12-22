import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { colors, radius, spacing } from "../theme";
import { QualityMetrics } from "../types";

interface Props {
  quality: QualityMetrics;
  title?: string;
}

export function QualityMetricsCard({ quality, title = "Image Quality Check" }: Props) {
  const isOk = quality.ok !== false;
  const warnings = quality.warnings || [];
  const problems = quality.problems || [];

  const sharpnessLabel =
    quality.sharpness == null
      ? "—"
      : quality.sharpness < 1
      ? "Too blurry"
      : quality.sharpness < 8
      ? "Soft"
      : "Sharp";

  const lightLabel =
    quality.brightness == null
      ? "—"
      : quality.brightness < 25
      ? "Too dark"
      : quality.brightness > 245
      ? "Overexposed"
      : quality.brightness < 60
      ? "Dim"
      : "Balanced";

  return (
    <View style={[styles.card, !isOk && styles.cardError]}>
      <View style={styles.header}>
        <Ionicons
          name={isOk ? "checkmark-circle" : "alert-circle"}
          size={18}
          color={isOk ? colors.success : colors.danger}
        />
        <Text style={styles.title}>{title}</Text>
        <View style={[styles.badge, isOk ? styles.badgeOk : styles.badgeErr]}>
          <Text style={[styles.badgeText, { color: isOk ? colors.success : colors.danger }]}>
            {isOk ? "Acceptable" : "Retake advised"}
          </Text>
        </View>
      </View>

      <View style={styles.grid}>
        <MetricPill label="Resolution" value={quality.width && quality.height ? `${quality.width}×${quality.height}` : "—"} />
        <MetricPill label="Focus" value={quality.sharpness != null ? `${sharpnessLabel} (${quality.sharpness})` : "—"} />
        <MetricPill label="Lighting" value={quality.brightness != null ? `${lightLabel} (${quality.brightness})` : "—"} />
        <MetricPill label="Contrast" value={quality.contrast != null ? `${quality.contrast}` : "—"} />
      </View>

      {problems.map((p, idx) => (
        <View key={`p-${idx}`} style={styles.noteRow}>
          <Ionicons name="close-circle" size={14} color={colors.danger} />
          <Text style={[styles.noteText, { color: "#FECDD3" }]}>{p}</Text>
        </View>
      ))}
      {warnings.map((w, idx) => (
        <View key={`w-${idx}`} style={styles.noteRow}>
          <Ionicons name="warning" size={14} color={colors.warning} />
          <Text style={[styles.noteText, { color: "#FDE68A" }]}>{w}</Text>
        </View>
      ))}
    </View>
  );
}

function MetricPill({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  cardError: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: spacing.sm,
  },
  title: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: "700",
    color: colors.text,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  badgeOk: {
    backgroundColor: colors.successSoft,
  },
  badgeErr: {
    backgroundColor: colors.dangerSoft,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: spacing.sm,
  },
  metric: {
    width: "48.6%",
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.sm,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  metricLabel: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: "500",
  },
  metricValue: {
    fontSize: 12.5,
    fontWeight: "700",
    color: colors.text,
    marginTop: 1,
  },
  noteRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    marginTop: spacing.sm,
  },
  noteText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
  },
});
