import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { dermaApi } from "../api";
import { DisclaimerBanner } from "../components/DisclaimerBanner";
import { LiveSyncBadge } from "../components/LiveSyncBadge";
import { DistributionBars, WeeklyBarChart } from "../components/MiniCharts";
import { useAuth } from "../context/AuthContext";
import { useRealtime } from "../context/RealtimeContext";
import { RootStackParamList } from "../navigation/types";
import { colors, radius, shadow, spacing } from "../theme";
import { UserStats } from "../types";

const MINI_QUIZ = [
  {
    q: "You don't need sunscreen on cloudy days.",
    answer: "myth" as const,
    why: "Up to 80% of UV rays pass through clouds — SPF 30+ works rain or shine!",
  },
  {
    q: "Tracking a mole over months helps spot changes early.",
    answer: "fact" as const,
    why: "Spot on! That's the 'E' (Evolution) in the ABCDE guide.",
  },
  {
    q: "Only fair skin tones get UV skin damage.",
    answer: "myth" as const,
    why: "Every skin tone can develop UV damage — daily protection helps everyone.",
  },
  {
    q: "An AI demo app replaces a dermatologist's diagnosis.",
    answer: "myth" as const,
    why: "AI demos are for education only — always consult a dermatologist.",
  },
];

export function DashboardScreen() {
  const { serverUrl, token, user } = useAuth();
  const { lastSyncedAt, subscribeStatsUpdated, subscribeAnalysisCreated, subscribeAnalysisDeleted } =
    useRealtime();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const [stats, setStats] = useState<UserStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [quizIdx, setQuizIdx] = useState(0);
  const [quizPick, setQuizPick] = useState<"myth" | "fact" | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizStreak, setQuizStreak] = useState(0);

  const currentQ = MINI_QUIZ[quizIdx % MINI_QUIZ.length];

  const loadStats = useCallback(async (isRefresh = false) => {
    if (!token) return;
    if (isRefresh) setRefreshing(true);
    setError(null);
    try {
      const res = await dermaApi.stats(serverUrl, token);
      setStats(res.stats);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load analytics.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [serverUrl, token]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  useEffect(() => {
    const u1 = subscribeStatsUpdated(() => loadStats());
    const u2 = subscribeAnalysisCreated(() => loadStats());
    const u3 = subscribeAnalysisDeleted(() => loadStats());
    return () => {
      u1();
      u2();
      u3();
    };
  }, [subscribeStatsUpdated, subscribeAnalysisCreated, subscribeAnalysisDeleted, loadStats]);

  const weekly = stats?.weekly || [];
  const thisWeek = weekly.length ? weekly[weekly.length - 1].value : 0;
  const avgPct = stats?.average_confidence
    ? `${(stats.average_confidence * 100).toFixed(1)}%`
    : "—";

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadStats(true)}
            tintColor={colors.primaryDark}
          />
        }
      >
        {/* Blood Moon Eclipse Hero Card (Sonara-inspired OLED luxury) */}
        <View style={styles.heroCard}>
          <View style={styles.eclipseOuter} pointerEvents="none" />
          <View style={styles.eclipseInner} pointerEvents="none" />

          <View style={styles.heroTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroEyebrow}>DERMA AI · BLOOD MOON</Text>
              <Text style={styles.heroGreeting}>
                Hey, {user?.full_name?.split(" ")[0] || "Explorer"}
              </Text>
              <Text style={styles.heroSub}>
                {lastSyncedAt
                  ? `Synced live · ${lastSyncedAt}`
                  : "Connected to Skin Detective DB"}
              </Text>
            </View>
            <LiveSyncBadge />
          </View>

          <View style={styles.heroStatsStrip}>
            <View>
              <Text style={styles.heroBigNum}>{stats?.total_analyses ?? 0}</Text>
              <Text style={styles.heroBigLabel}>Total Scans</Text>
            </View>
            <View style={styles.heroDivider} />
            <View>
              <Text style={styles.heroBigNum}>{avgPct}</Text>
              <Text style={styles.heroBigLabel}>Avg Confidence</Text>
            </View>
            <View style={styles.heroDivider} />
            <View>
              <Text style={styles.heroBigNum}>{thisWeek}</Text>
              <Text style={styles.heroBigLabel}>This Week</Text>
            </View>
          </View>

          <View style={styles.heroCtaRow}>
            <TouchableOpacity
              style={styles.heroBtnPrimary}
              activeOpacity={0.85}
              onPress={() => navigation.navigate("MainTabs", { screen: "Scan" })}
            >
              <Ionicons name="camera" size={18} color="#FFFFFF" />
              <Text style={styles.heroBtnPrimaryText}>Guided Scan</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.heroBtnSecondary}
              activeOpacity={0.85}
              onPress={() => navigation.navigate("MainTabs", { screen: "Compare" })}
            >
              <Ionicons name="git-compare" size={18} color="#FFFFFF" />
              <Text style={styles.heroBtnSecondaryText}>Compare</Text>
            </TouchableOpacity>
          </View>
        </View>

        <DisclaimerBanner compact />

        {error ? (
          <View style={styles.errorCard}>
            <Ionicons name="cloud-offline-outline" size={18} color={colors.danger} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={colors.primaryDark} />
            <Text style={styles.loadingText}>Syncing from database…</Text>
          </View>
        ) : (
          <>
            {/* Quick Pill Actions */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.pillStrip}
            >
              <QuickPill
                icon="scan"
                label="Scan"
                onPress={() => navigation.navigate("MainTabs", { screen: "Scan" })}
              />
              <QuickPill
                icon="time"
                label="History"
                onPress={() => navigation.navigate("MainTabs", { screen: "History" })}
              />
              <QuickPill
                icon="git-compare"
                label="Compare"
                onPress={() => navigation.navigate("MainTabs", { screen: "Compare" })}
              />
              <QuickPill
                icon="person"
                label="Profile"
                onPress={() => navigation.navigate("MainTabs", { screen: "Profile" })}
              />
            </ScrollView>

            {/* Pixel-perfect 2x2 KPI Grid */}
            <View style={styles.kpiRows}>
              <View style={styles.kpiRow}>
                <KpiCard
                  icon="images"
                  label="Total Scans"
                  value={String(stats?.total_analyses ?? 0)}
                  tint="#F26A93"
                  bg="rgba(122, 31, 61, 0.34)"
                  accent="#7A1F3D"
                />
                <KpiCard
                  icon="pulse"
                  label="Avg Confidence"
                  value={avgPct}
                  tint="#FDA4AF"
                  bg="rgba(159, 42, 79, 0.28)"
                  accent="#9F2A4F"
                />
              </View>
              <View style={styles.kpiRow}>
                <KpiCard
                  icon="calendar"
                  label="This Week"
                  value={String(thisWeek)}
                  tint="#FFFFFF"
                  bg="rgba(255, 255, 255, 0.1)"
                  accent="#F26A93"
                />
                <KpiCard
                  icon="alert-circle"
                  label="Inconclusive"
                  value={String(stats?.uncertain_analyses ?? 0)}
                  tint={colors.warning}
                  bg={colors.warningSoft}
                  accent={colors.warning}
                />
              </View>
            </View>

            {/* Weekly Bar Chart */}
            <View style={styles.panel}>
              <View style={styles.panelHead}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.panelTitle}>Weekly Scan Activity</Text>
                  <Text style={styles.panelSub}>Last 8 weeks · live with website</Text>
                </View>
                <View style={styles.badgePill}>
                  <Text style={styles.badgePillText}>8 Weeks</Text>
                </View>
              </View>
              <WeeklyBarChart data={weekly} />
            </View>

            {/* Interactive Blood Moon Myth vs Fact Quiz */}
            <View style={styles.quizCard}>
              <View style={styles.quizGlow} pointerEvents="none" />
              <View style={styles.quizHead}>
                <Text style={styles.quizBadge}>MYTH VS FACT</Text>
                <Text style={styles.quizScore}>
                  Score {quizScore} · Streak {quizStreak}
                </Text>
              </View>

              <Text style={styles.quizQ}>{currentQ.q}</Text>

              <View style={styles.quizDots}>
                {MINI_QUIZ.map((_, i) => (
                  <View
                    key={i}
                    style={[
                      styles.quizDot,
                      i === quizIdx % MINI_QUIZ.length && styles.quizDotActive,
                    ]}
                  />
                ))}
              </View>

              <View style={styles.quizBtns}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  style={[
                    styles.quizBtn,
                    quizPick === "myth" &&
                      (currentQ.answer === "myth" ? styles.quizGood : styles.quizBad),
                  ]}
                  disabled={quizPick !== null}
                  onPress={() => {
                    setQuizPick("myth");
                    if (currentQ.answer === "myth") {
                      setQuizScore((s) => s + 1);
                      setQuizStreak((s) => s + 1);
                    } else {
                      setQuizStreak(0);
                    }
                  }}
                >
                  <Text style={styles.quizBtnText}>Myth</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.85}
                  style={[
                    styles.quizBtn,
                    quizPick === "fact" &&
                      (currentQ.answer === "fact" ? styles.quizGood : styles.quizBad),
                  ]}
                  disabled={quizPick !== null}
                  onPress={() => {
                    setQuizPick("fact");
                    if (currentQ.answer === "fact") {
                      setQuizScore((s) => s + 1);
                      setQuizStreak((s) => s + 1);
                    } else {
                      setQuizStreak(0);
                    }
                  }}
                >
                  <Text style={styles.quizBtnText}>Fact</Text>
                </TouchableOpacity>
              </View>

              {quizPick ? (
                <View style={styles.quizFeedbackWrap}>
                  <Text
                    style={[
                      styles.quizFeedback,
                      { color: quizPick === currentQ.answer ? colors.success : "#FDA4AF" },
                    ]}
                  >
                    {quizPick === currentQ.answer
                      ? "Spot on! "
                      : `Actually a ${currentQ.answer.toUpperCase()}! `}
                    {currentQ.why}
                  </Text>
                  <TouchableOpacity
                    style={styles.quizNext}
                    onPress={() => {
                      setQuizPick(null);
                      setQuizIdx((i) => i + 1);
                    }}
                  >
                    <Text style={styles.quizNextText}>Next Question →</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>

            {/* Distribution */}
            <View style={styles.panel}>
              <View style={styles.panelHead}>
                <View>
                  <Text style={styles.panelTitle}>Class Distribution</Text>
                  <Text style={styles.panelSub}>Breakdown across 9 skin categories</Text>
                </View>
              </View>
              <DistributionBars data={stats?.distribution || []} />
            </View>

            {/* Recent Analyses */}
            <View style={styles.panel}>
              <View style={styles.panelHead}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.panelTitle}>Recent Analyses</Text>
                  <Text style={styles.panelSub}>Tap any scan for Grad-CAM &amp; quality report</Text>
                </View>
                <TouchableOpacity
                  onPress={() => navigation.navigate("MainTabs", { screen: "History" })}
                >
                  <Text style={styles.viewAll}>View all →</Text>
                </TouchableOpacity>
              </View>

              {(stats?.recent || []).length === 0 ? (
                <View style={styles.emptyBox}>
                  <View style={styles.emptyIconWrap}>
                    <Ionicons name="scan-outline" size={26} color={colors.primaryDark} />
                  </View>
                  <Text style={styles.emptyTitle}>No scans yet</Text>
                  <Text style={styles.emptyText}>
                    Start a guided photo scan — it saves and syncs straight to your website history.
                  </Text>
                  <TouchableOpacity
                    style={styles.emptyBtn}
                    onPress={() => navigation.navigate("MainTabs", { screen: "Scan" })}
                  >
                    <Ionicons name="camera" size={16} color="#FFFFFF" />
                    <Text style={styles.emptyBtnText}>Run Your First Scan</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                stats?.recent.map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    style={styles.recentRow}
                    onPress={() => navigation.navigate("Result", { analysisId: item.id })}
                  >
                    <View style={styles.recentIcon}>
                      <Ionicons name="scan-outline" size={18} color={colors.primaryDark} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.recentClass}>{item.predicted_class}</Text>
                      <Text style={styles.recentMeta}>
                        {item.created_at || "Just now"} · #{item.id}
                      </Text>
                    </View>
                    <View style={{ alignItems: "flex-end" }}>
                      <Text style={styles.recentConf}>
                        {(item.confidence * 100).toFixed(1)}%
                      </Text>
                      {item.is_uncertain ? (
                        <Text style={styles.badgeUncertain}>Inconclusive</Text>
                      ) : (
                        <Text style={styles.badgeNormal}>Normal</Text>
                      )}
                    </View>
                  </TouchableOpacity>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function QuickPill({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity activeOpacity={0.8} style={styles.quickPill} onPress={onPress}>
      <Ionicons name={icon} size={16} color={colors.primaryDark} />
      <Text style={styles.quickPillText}>{label}</Text>
    </TouchableOpacity>
  );
}

function KpiCard({
  icon,
  label,
  value,
  tint,
  bg,
  accent,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  tint: string;
  bg: string;
  accent: string;
}) {
  return (
    <View style={[styles.kpiCard, { borderTopColor: accent }]}>
      <View style={[styles.kpiIcon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={19} color={tint} />
      </View>
      <Text style={styles.kpiValue}>{value}</Text>
      <Text style={styles.kpiLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 32 },

  // Blood Moon Eclipse Hero
  heroCard: {
    backgroundColor: "#14070C",
    borderRadius: radius.xl,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: "rgba(242, 106, 147, 0.35)",
    overflow: "hidden",
    position: "relative",
    ...shadow.floating,
  },
  eclipseOuter: {
    position: "absolute",
    top: -65,
    right: -55,
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: colors.bloodMoon,
    opacity: 0.55,
  },
  eclipseInner: {
    position: "absolute",
    top: -42,
    right: -32,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: colors.bloodWine,
    borderWidth: 1,
    borderColor: "rgba(242, 106, 147, 0.3)",
  },
  heroTop: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  heroEyebrow: {
    fontSize: 10.5,
    fontWeight: "800",
    color: colors.primaryDark,
    letterSpacing: 1.4,
    marginBottom: 4,
  },
  heroGreeting: { fontSize: 26, fontWeight: "800", color: "#FFFFFF", letterSpacing: -0.4 },
  heroSub: { fontSize: 12.5, color: "#D4D4D8", marginTop: 3 },
  heroStatsStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.xl,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: "rgba(0, 0, 0, 0.42)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
  },
  heroBigNum: { fontSize: 20, fontWeight: "800", color: "#FFFFFF" },
  heroBigLabel: { fontSize: 10.5, fontWeight: "600", color: colors.textMuted, marginTop: 1 },
  heroDivider: { width: 1, height: 28, backgroundColor: "rgba(255, 255, 255, 0.14)" },
  heroCtaRow: { flexDirection: "row", gap: spacing.md, marginTop: spacing.lg },
  heroBtnPrimary: {
    flex: 1.4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.bloodMoon,
    borderWidth: 1,
    borderColor: "rgba(242, 106, 147, 0.6)",
    paddingVertical: 13,
    borderRadius: radius.md,
  },
  heroBtnPrimaryText: { color: "#FFFFFF", fontWeight: "800", fontSize: 14 },
  heroBtnSecondary: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.18)",
    paddingVertical: 13,
    borderRadius: radius.md,
  },
  heroBtnSecondaryText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },

  pillStrip: { gap: spacing.sm, paddingVertical: 2 },
  quickPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  quickPillText: { fontSize: 13, fontWeight: "700", color: colors.text },

  errorCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
  },
  errorText: { flex: 1, fontSize: 12.5, color: "#FECDD3" },
  loadingWrap: { alignItems: "center", paddingVertical: 48, gap: 12 },
  loadingText: { fontSize: 13, color: colors.textMuted },

  kpiRows: { gap: spacing.md },
  kpiRow: { flexDirection: "row", gap: spacing.md },
  kpiCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderTopWidth: 3,
    ...shadow.card,
  },
  kpiIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.sm,
  },
  kpiValue: { fontSize: 23, fontWeight: "800", color: "#FFFFFF" },
  kpiLabel: { fontSize: 12, color: colors.textMuted, fontWeight: "600", marginTop: 2 },

  panel: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  panelHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  panelTitle: { fontSize: 16, fontWeight: "800", color: "#FFFFFF" },
  panelSub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  badgePill: {
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  badgePillText: { color: colors.primaryDark, fontSize: 11, fontWeight: "700" },
  viewAll: { color: colors.primaryDark, fontWeight: "700", fontSize: 13 },

  quizCard: {
    backgroundColor: "#140A0E",
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: "rgba(242, 106, 147, 0.34)",
    overflow: "hidden",
    position: "relative",
    ...shadow.card,
  },
  quizGlow: {
    position: "absolute",
    bottom: -40,
    left: -30,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "rgba(122, 31, 61, 0.28)",
  },
  quizHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  quizBadge: {
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 1,
    color: "#FFFFFF",
    backgroundColor: colors.bloodMoon,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  quizScore: { fontSize: 12, fontWeight: "700", color: "#FDA4AF" },
  quizQ: { fontSize: 16.5, fontWeight: "700", color: "#FFFFFF", lineHeight: 23, marginBottom: spacing.sm },
  quizDots: { flexDirection: "row", gap: 6, marginBottom: spacing.md },
  quizDot: { width: 8, height: 5, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.18)" },
  quizDotActive: { width: 22, backgroundColor: colors.primaryDark },
  quizBtns: { flexDirection: "row", gap: spacing.md },
  quizBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    alignItems: "center",
  },
  quizGood: { borderColor: colors.success, backgroundColor: colors.successSoft },
  quizBad: { borderColor: colors.coral, backgroundColor: colors.coralSoft },
  quizBtnText: { fontSize: 14, fontWeight: "800", color: "#FFFFFF" },
  quizFeedbackWrap: { marginTop: spacing.md, gap: 10 },
  quizFeedback: { fontSize: 13, lineHeight: 19, fontWeight: "600" },
  quizNext: {
    alignSelf: "flex-start",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.bloodMoon,
    borderWidth: 1,
    borderColor: "rgba(242, 106, 147, 0.5)",
  },
  quizNextText: { fontSize: 12.5, fontWeight: "700", color: "#FFFFFF" },

  emptyBox: { alignItems: "center", paddingVertical: spacing.lg, gap: 8 },
  emptyIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  emptyTitle: { fontSize: 15, fontWeight: "800", color: "#FFFFFF" },
  emptyText: { fontSize: 12.5, color: colors.textMuted, textAlign: "center", lineHeight: 18, maxWidth: 260 },
  emptyBtn: {
    marginTop: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: radius.pill,
    backgroundColor: colors.bloodMoon,
    borderWidth: 1,
    borderColor: "rgba(242, 106, 147, 0.5)",
  },
  emptyBtnText: { fontSize: 13.5, fontWeight: "800", color: "#FFFFFF" },

  recentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.08)",
  },
  recentIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  recentClass: { fontSize: 14, fontWeight: "700", color: "#FFFFFF" },
  recentMeta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  recentConf: { fontSize: 14, fontWeight: "800", color: "#FFFFFF" },
  badgeNormal: { fontSize: 11, fontWeight: "700", color: colors.success, marginTop: 1 },
  badgeUncertain: { fontSize: 11, fontWeight: "700", color: colors.warning, marginTop: 1 },
});
