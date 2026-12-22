import { Ionicons } from "@expo/vector-icons";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { buildMediaUrl, dermaApi } from "../api";
import { DisclaimerBanner } from "../components/DisclaimerBanner";
import { QualityMetricsCard } from "../components/QualityMetricsCard";
import { useAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/types";
import { colors, radius, shadow, spacing } from "../theme";
import { AnalysisRecord } from "../types";

type Props = NativeStackScreenProps<RootStackParamList, "Result">;

export function ResultScreen({ route, navigation }: Props) {
  const { analysisId, initialRecord } = route.params;
  const { serverUrl, token } = useAuth();

  const [record, setRecord] = useState<AnalysisRecord | null>(initialRecord || null);
  const [loading, setLoading] = useState(!initialRecord);
  const [showGradcam, setShowGradcam] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    dermaApi
      .getAnalysis(serverUrl, token, analysisId)
      .then((res) => {
        if (active) setRecord(res.analysis);
      })
      .catch((err) => {
        if (active && !initialRecord) {
          setError(err instanceof Error ? err.message : "Could not load analysis.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [analysisId, initialRecord, serverUrl, token]);

  const handleDelete = () => {
    if (!record || !token) return;
    Alert.alert(
      "Delete Analysis",
      "Remove this analysis from both the Derma AI app and the website permanently?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setDeleting(true);
            try {
              await dermaApi.deleteAnalysis(serverUrl, token, record.id);
              navigation.goBack();
            } catch (err) {
              Alert.alert("Delete failed", err instanceof Error ? err.message : "Try again.");
            } finally {
              setDeleting(false);
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!record || error) {
    return (
      <View style={styles.center}>
        <Ionicons name="alert-circle-outline" size={38} color={colors.danger} />
        <Text style={styles.errTitle}>{error || "Analysis not found."}</Text>
      </View>
    );
  }

  const imageUri = buildMediaUrl(
    serverUrl,
    showGradcam && record.gradcam_url ? record.gradcam_url : record.image_url,
    token
  );
  const confPct = (record.confidence * 100).toFixed(1);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scroll}>
      <DisclaimerBanner />

      {/* Image + Grad-CAM toggle */}
      <View style={styles.imageCard}>
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={styles.heroImg} resizeMode="cover" />
        ) : (
          <View style={styles.noImg}>
            <Ionicons name="image-outline" size={36} color={colors.textMuted} />
          </View>
        )}

        {record.has_gradcam ? (
          <View style={styles.toggleBar}>
            <TouchableOpacity
              onPress={() => setShowGradcam(false)}
              style={[styles.toggleBtn, !showGradcam && styles.toggleBtnActive]}
            >
              <Text style={[styles.toggleText, !showGradcam && styles.toggleTextActive]}>
                Original Photo
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setShowGradcam(true)}
              style={[styles.toggleBtn, showGradcam && styles.toggleBtnActive]}
            >
              <Text style={[styles.toggleText, showGradcam && styles.toggleTextActive]}>
                Grad-CAM Heatmap
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>

      {/* Prediction summary */}
      <View style={styles.panel}>
        <View style={styles.predHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.metaLabel}>
              Predicted Category · #{record.id}
            </Text>
            <Text style={styles.predClass}>{record.predicted_class}</Text>
            {record.created_at ? (
              <Text style={styles.dateText}>{record.created_at}</Text>
            ) : null}
          </View>
          <View style={styles.confCircle}>
            <Text style={styles.confVal}>{confPct}%</Text>
            <Text style={styles.confSub}>conf.</Text>
          </View>
        </View>

        <View style={styles.badgesRow}>
          {record.is_uncertain ? (
            <View style={[styles.badge, { backgroundColor: colors.warningSoft, borderColor: colors.warningBorder }]}>
              <Ionicons name="warning-outline" size={14} color={colors.warning} />
              <Text style={[styles.badgeText, { color: "#FDE68A" }]}>Inconclusive Result</Text>
            </View>
          ) : (
            <View style={[styles.badge, { backgroundColor: colors.successSoft, borderColor: "rgba(52, 211, 153, 0.4)" }]}>
              <Ionicons name="checkmark-circle-outline" size={14} color={colors.success} />
              <Text style={[styles.badgeText, { color: "#A7F3D0" }]}>Clear Prediction</Text>
            </View>
          )}
          {record.severity_label ? (
            <View style={[styles.badge, { backgroundColor: colors.secondarySoft, borderColor: "rgba(129, 140, 248, 0.4)" }]}>
              <Text style={[styles.badgeText, { color: colors.secondaryDark }]}>
                {record.severity_label}
              </Text>
            </View>
          ) : null}
        </View>

        {record.is_uncertain ? (
          <Text style={styles.uncertainNote}>
            The model could not strongly separate the top candidate classes. Retaking the photo in better light or reviewing with a dermatologist is recommended for educational verification.
          </Text>
        ) : null}
      </View>

      {/* Top 3 */}
      {record.top3 && record.top3.length > 0 ? (
        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>Top-3 Model Probabilities</Text>
          <View style={{ gap: 10, marginTop: spacing.md }}>
            {record.top3.map((item, idx) => {
              const pct = Math.round(item.prob * 1000) / 10;
              return (
                <View key={item.class} style={{ gap: 4 }}>
                  <View style={styles.topRow}>
                    <Text style={styles.topLabel}>{item.class}</Text>
                    <Text style={styles.topPct}>{pct.toFixed(1)}%</Text>
                  </View>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          width: `${Math.max(4, pct)}%`,
                          backgroundColor: idx === 0 ? colors.primary : colors.secondary,
                        },
                      ]}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* Quality metrics */}
      {record.quality && (record.quality.width || record.quality.sharpness != null) ? (
        <QualityMetricsCard quality={record.quality} title="Image Quality Analysis (OpenCV)" />
      ) : null}

      {/* Educational disease overview */}
      {record.summary ? (
        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>Educational Overview</Text>
          <Text style={styles.bodyText}>{record.summary}</Text>

          {record.signs && record.signs.length > 0 ? (
            <BulletSection title="Common Visual Signs" items={record.signs} />
          ) : null}
          {record.causes && record.causes.length > 0 ? (
            <BulletSection title="Associated Risk Factors" items={record.causes} />
          ) : null}
          {record.prevention && record.prevention.length > 0 ? (
            <BulletSection title="General Prevention Tips" items={record.prevention} />
          ) : null}
        </View>
      ) : null}

      {/* Actions */}
      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={styles.compareBtn}
          onPress={() => navigation.navigate("MainTabs", { screen: "Compare" })}
        >
          <Ionicons name="git-compare-outline" size={18} color={colors.primaryDark} />
          <Text style={styles.compareBtnText}>Compare Scans</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.deleteBtn}
          onPress={handleDelete}
          disabled={deleting}
        >
          <Ionicons name="trash-outline" size={18} color={colors.danger} />
          <Text style={styles.deleteBtnText}>{deleting ? "Deleting…" : "Delete"}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

function BulletSection({ title, items }: { title: string; items: string[] }) {
  return (
    <View style={{ marginTop: spacing.md }}>
      <Text style={styles.bulletHeading}>{title}</Text>
      {items.slice(0, 4).map((item, idx) => (
        <View key={idx} style={styles.bulletRow}>
          <View style={styles.bulletDot} />
          <Text style={styles.bulletText}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 36 },
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: colors.bg, gap: 10 },
  errTitle: { fontSize: 15, color: colors.textSecondary, fontWeight: "600" },
  imageCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  heroImg: { width: "100%", height: 270, backgroundColor: colors.surfaceMuted },
  noImg: { width: "100%", height: 180, alignItems: "center", justifyContent: "center" },
  toggleBar: {
    flexDirection: "row",
    padding: 6,
    gap: 6,
    backgroundColor: colors.surfaceMuted,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: radius.sm,
    alignItems: "center",
  },
  toggleBtnActive: {
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  toggleText: { fontSize: 13, fontWeight: "600", color: colors.textMuted },
  toggleTextActive: { color: colors.primaryDark, fontWeight: "700" },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  predHeader: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  metaLabel: { fontSize: 11.5, fontWeight: "700", color: colors.textMuted, textTransform: "uppercase" },
  predClass: { fontSize: 21, fontWeight: "800", color: colors.text, marginTop: 2 },
  dateText: { fontSize: 12, color: colors.textMuted, marginTop: 3 },
  confCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primarySoft,
    borderWidth: 3,
    borderColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  confVal: { fontSize: 17, fontWeight: "800", color: colors.primaryDark },
  confSub: { fontSize: 10, color: colors.primaryDark, fontWeight: "600" },
  badgesRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: spacing.md },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  badgeText: { fontSize: 12, fontWeight: "700" },
  uncertainNote: {
    marginTop: spacing.md,
    fontSize: 12.5,
    color: "#FDE68A",
    lineHeight: 18,
    backgroundColor: colors.warningSoft,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: colors.text },
  topRow: { flexDirection: "row", justifyContent: "space-between" },
  topLabel: { fontSize: 13, fontWeight: "600", color: colors.text },
  topPct: { fontSize: 13, fontWeight: "700", color: colors.textSecondary },
  barTrack: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    overflow: "hidden",
  },
  barFill: { height: "100%", borderRadius: radius.pill },
  bodyText: { fontSize: 13.5, lineHeight: 20, color: colors.textSecondary, marginTop: spacing.sm },
  bulletHeading: { fontSize: 13, fontWeight: "700", color: colors.text, marginBottom: 6 },
  bulletRow: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginBottom: 4 },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.primary,
    marginTop: 7,
  },
  bulletText: { flex: 1, fontSize: 13, lineHeight: 19, color: colors.textSecondary },
  actionsRow: { flexDirection: "row", gap: spacing.md },
  compareBtn: {
    flex: 1.4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    paddingVertical: 13,
    borderRadius: radius.md,
  },
  compareBtnText: { color: colors.primaryDark, fontWeight: "700", fontSize: 14 },
  deleteBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    paddingVertical: 13,
    borderRadius: radius.md,
  },
  deleteBtnText: { color: colors.danger, fontWeight: "700", fontSize: 14 },
});
