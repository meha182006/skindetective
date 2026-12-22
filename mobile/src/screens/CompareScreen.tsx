import { Ionicons } from "@expo/vector-icons";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { buildMediaUrl, dermaApi } from "../api";
import { DisclaimerBanner } from "../components/DisclaimerBanner";
import { LiveSyncBadge } from "../components/LiveSyncBadge";
import { useAuth } from "../context/AuthContext";
import { useRealtime } from "../context/RealtimeContext";
import { colors, radius, shadow, spacing } from "../theme";
import { AnalysisRecord } from "../types";

export function CompareScreen() {
  const { serverUrl, token } = useAuth();
  const { subscribeAnalysisCreated, subscribeAnalysisDeleted } = useRealtime();

  const [analyses, setAnalyses] = useState<AnalysisRecord[]>([]);
  const [leftId, setLeftId] = useState<number | null>(null);
  const [rightId, setRightId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (!token) return;
    if (isRefresh) setRefreshing(true);
    try {
      const res = await dermaApi.listAnalyses(serverUrl, token);
      setAnalyses(res.analyses);
      setLeftId((prev) => prev ?? res.analyses[1]?.id ?? res.analyses[0]?.id ?? null);
      setRightId((prev) => prev ?? res.analyses[0]?.id ?? null);
    } catch {
      // Keep previous list
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [serverUrl, token]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const u1 = subscribeAnalysisCreated(() => load());
    const u2 = subscribeAnalysisDeleted(({ id }) => {
      setAnalyses((prev) => prev.filter((x) => x.id !== id));
      setLeftId((prev) => (prev === id ? null : prev));
      setRightId((prev) => (prev === id ? null : prev));
    });
    return () => {
      u1();
      u2();
    };
  }, [subscribeAnalysisCreated, subscribeAnalysisDeleted, load]);

  const left = analyses.find((a) => a.id === leftId) || null;
  const right = analyses.find((a) => a.id === rightId) || null;
  const delta =
    left && right ? Number(((right.confidence - left.confidence) * 100).toFixed(1)) : null;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => load(true)}
            tintColor={colors.primary}
          />
        }
      >
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Compare Scans</Text>
            <Text style={styles.sub}>Side-by-side tracking synced across app & web</Text>
          </View>
          <LiveSyncBadge />
        </View>

        <DisclaimerBanner compact />

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : analyses.length < 2 ? (
          <View style={styles.emptyPanel}>
            <Ionicons name="git-compare-outline" size={44} color={colors.primary} />
            <Text style={styles.emptyTitle}>Need at least 2 saved scans</Text>
            <Text style={styles.emptySub}>
              Complete two scans on either the mobile app or the website to compare predictions, confidence shifts, and images side by side.
            </Text>
          </View>
        ) : (
          <>
            {/* Selectors */}
            <View style={styles.panel}>
              <Text style={styles.selectorLabel}>Scan A (Baseline)</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                {analyses.map((a) => (
                  <TouchableOpacity
                    key={`a-${a.id}`}
                    onPress={() => setLeftId(a.id)}
                    style={[styles.selectChip, leftId === a.id && styles.selectChipActiveA]}
                  >
                    <Text
                      style={[
                        styles.selectChipText,
                        leftId === a.id && { color: colors.secondary, fontWeight: "700" },
                      ]}
                    >
                      #{a.id} · {a.predicted_class.split(" ")[0]}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={[styles.selectorLabel, { marginTop: spacing.md }]}>
                Scan B (Follow-up)
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                {analyses.map((a) => (
                  <TouchableOpacity
                    key={`b-${a.id}`}
                    onPress={() => setRightId(a.id)}
                    style={[styles.selectChip, rightId === a.id && styles.selectChipActiveB]}
                  >
                    <Text
                      style={[
                        styles.selectChipText,
                        rightId === a.id && { color: colors.primaryDark, fontWeight: "700" },
                      ]}
                    >
                      #{a.id} · {a.predicted_class.split(" ")[0]}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            {/* Side-by-side comparison */}
            {left && right ? (
              <>
                <View style={styles.pairRow}>
                  <CompareCard record={left} label="Scan A" accent={colors.secondary} serverUrl={serverUrl} token={token} />
                  <CompareCard record={right} label="Scan B" accent={colors.primary} serverUrl={serverUrl} token={token} />
                </View>

                <View style={styles.deltaCard}>
                  <View style={styles.deltaRow}>
                    <View>
                      <Text style={styles.deltaLabel}>Confidence Shift (B − A)</Text>
                      <Text style={styles.deltaValue}>
                        {delta !== null && delta > 0 ? `+${delta}%` : `${delta}%`}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.matchBadge,
                        left.predicted_class === right.predicted_class
                          ? { backgroundColor: colors.successSoft, borderColor: "rgba(52, 211, 153, 0.45)" }
                          : { backgroundColor: colors.warningSoft, borderColor: colors.warningBorder },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "700",
                          color:
                            left.predicted_class === right.predicted_class
                              ? colors.success
                              : "#FDE68A",
                        }}
                      >
                        {left.predicted_class === right.predicted_class
                          ? "Same Class"
                          : "Different Class"}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.deltaNote}>
                    Differences in lighting, camera angle, or focus can change model confidence scores. Compare educational images carefully and consult a dermatologist for clinical tracking.
                  </Text>
                </View>
              </>
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function CompareCard({
  record,
  label,
  accent,
  serverUrl,
  token,
}: {
  record: AnalysisRecord;
  label: string;
  accent: string;
  serverUrl: string;
  token: string | null;
}) {
  const uri = buildMediaUrl(
    serverUrl,
    record.image_url || `/analysis/image/${record.id}`,
    token
  );
  return (
    <View style={[styles.compareCard, { borderTopColor: accent }]}>
      <Text style={[styles.compareLabel, { color: accent }]}>
        {label} · #{record.id}
      </Text>
      {uri ? (
        <Image source={{ uri }} style={styles.compareImg} />
      ) : (
        <View style={[styles.compareImg, { alignItems: "center", justifyContent: "center" }]}>
          <Ionicons name="image-outline" size={24} color={colors.textMuted} />
        </View>
      )}
      <Text style={styles.compareClass} numberOfLines={2}>
        {record.predicted_class}
      </Text>
      <Text style={styles.compareConf}>{(record.confidence * 100).toFixed(1)}%</Text>
      <Text style={styles.compareDate}>{record.created_at || "Just now"}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 32 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  title: { fontSize: 22, fontWeight: "800", color: colors.text },
  sub: { fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  center: { paddingVertical: 64, alignItems: "center" },
  emptyPanel: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.xxl,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: "700", color: colors.text },
  emptySub: { fontSize: 13, color: colors.textMuted, textAlign: "center", lineHeight: 19 },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  selectorLabel: { fontSize: 12.5, fontWeight: "700", color: colors.text, marginBottom: 8 },
  chipRow: { gap: 8 },
  selectChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bg,
  },
  selectChipActiveA: {
    borderColor: colors.secondary,
    backgroundColor: colors.secondarySoft,
  },
  selectChipActiveB: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  selectChipText: { fontSize: 12, color: colors.textSecondary, fontWeight: "600" },
  pairRow: { flexDirection: "row", gap: spacing.md },
  compareCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderTopWidth: 4,
    ...shadow.card,
  },
  compareLabel: { fontSize: 11.5, fontWeight: "800", marginBottom: 8, textTransform: "uppercase" },
  compareImg: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    marginBottom: spacing.sm,
  },
  compareClass: { fontSize: 13.5, fontWeight: "700", color: colors.text, minHeight: 36 },
  compareConf: { fontSize: 20, fontWeight: "800", color: colors.text, marginTop: 2 },
  compareDate: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  deltaCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  deltaRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  deltaLabel: { fontSize: 12, fontWeight: "600", color: colors.textMuted },
  deltaValue: { fontSize: 24, fontWeight: "800", color: colors.text, marginTop: 2 },
  matchBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  deltaNote: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 17,
    marginTop: spacing.md,
  },
});
