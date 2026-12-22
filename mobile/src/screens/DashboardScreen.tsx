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
      why: "All skin tones benefit from daily sun protection.",
    },
  ];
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
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadStats(true)}
            tintColor={colors.primary}
          />
        }
      >
        {/* Clinical Hero Banner */}
        <View style={styles.heroCard}>
          <View style={styles.heroGlow} pointerEvents="none" />
          <View style={styles.heroTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroEyebrow}>DERMA AI · CLINICAL OVERVIEW</Text>
              <Text style={styles.heroGreeting}>
                Hello, {user?.full_name?.split(" ")[0] || "Learner"}
              </Text>
              <Text style={styles.heroSub}>
                {lastSyncedAt
                  ? `Database synced at ${lastSyncedAt}`
                  : "Connected to your Skin Detective account"}
              </Text>
            </View>
            <LiveSyncBadge />
          </View>
          {stats?.last_analysis ? (
            <TouchableOpacity
              style={styles.heroLatest}
              onPress={() =>
                navigation.navigate("Result", { analysisId: stats.last_analysis!.id })
              }
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.heroLatestLabel}>Latest Scan</Text>
                <Text style={styles.heroLatestValue} numberOfLines={1}>
                  {stats.last_analysis.predicted_class} ·{" "}
                  {(stats.last_analysis.confidence * 100).toFixed(1)}%
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#CCFBF1" />
            </TouchableOpacity>
          ) : null}
        </View>

        <DisclaimerBanner />

        {error ? (
          <View style={styles.errorCard}>
            <Ionicons name="cloud-offline-outline" size={18} color={colors.danger} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Syncing analytics from database…</Text>
          </View>
        ) : (
          <>
            {/* KPI Grid — pixel-perfect 2x2 responsive flex rows */}
            <View style={styles.kpiRows}>
              <View style={styles.kpiRow}>
                <KpiCard
                  icon="images-outline"
                  label="Total Scans"
                  value={String(stats?.total_analyses ?? 0)}
                  tint={colors.primaryDark}
                  bg={colors.primarySoft}
                  accent={colors.primary}
                />
                <KpiCard
                  icon="analytics-outline"
                  label="Avg Confidence"
                  value={avgPct}
                  tint="#7DD3FC"
                  bg="rgba(56, 189, 248, 0.14)"
                  accent="#38BDF8"
                />
              </View>
              <View style={styles.kpiRow}>
                <KpiCard
                  icon="calendar-outline"
                  label="This Week"
                  value={String(thisWeek)}
                  tint={colors.secondaryDark}
                  bg={colors.secondarySoft}
                  accent={colors.secondary}
                />
                <KpiCard
                  icon="help-circle-outline"
                  label="Inconclusive"
                  value={String(stats?.uncertain_analyses ?? 0)}
                  tint={colors.warning}
                  bg={colors.warningSoft}
                  accent={colors.warning}
                />
              </View>
            </View>

            {/* Quick actions */}
            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={styles.ctaPrimary}
                onPress={() => navigation.navigate("MainTabs", { screen: "Scan" })}
              >
                <Ionicons name="camera-outline" size={20} color={colors.textInverse} />
                <Text style={styles.ctaPrimaryText}>New Guided Scan</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.ctaSecondary}
                onPress={() => navigation.navigate("MainTabs", { screen: "Compare" })}
              >
                <Ionicons name="git-compare-outline" size={20} color={colors.primaryDark} />
                <Text style={styles.ctaSecondaryText}>Compare</Text>
              </TouchableOpacity>
            </View>

            {/* Weekly chart */}
            <View style={styles.panel}>
              <View style={styles.panelHead}>
                <View>
                  <Text style={styles.panelTitle}>Weekly Scan Activity</Text>
                  <Text style={styles.panelSub}>Last 8 weeks · updates live with website</Text>
                </View>
                <View style={styles.pillBlue}>
                  <Text style={styles.pillBlueText}>8 Weeks</Text>
                </View>
              </View>
              <WeeklyBarChart data={weekly} />
            </View>

            {/* Distribution */}
            <View style={styles.panel}>
              <View style={styles.panelHead}>
                <View>
                  <Text style={styles.panelTitle}>Class Distribution</Text>
                  <Text style={styles.panelSub}>Breakdown of saved AI predictions</Text>
                </View>
              </View>
              <DistributionBars data={stats?.distribution || []} />
            </View>

            {/* Fun Interactive Mini-Quiz */}
            <View style={styles.quizCard}>
              <View style={styles.quizHead}>
                <Text style={styles.quizBadge}>MYTH VS FACT</Text>
                <Text style={styles.quizScore}>Score: {quizScore}</Text>
              </View>
              <Text style={styles.quizQ}>{currentQ.q}</Text>
              <View style={styles.quizBtns}>
                <TouchableOpacity
                  style={[
                    styles.quizBtn,
                    quizPick === "myth" &&
                      (currentQ.answer === "myth" ? styles.quizGood : styles.quizBad),
                  ]}
                  disabled={quizPick !== null}
                  onPress={() => {
                    setQuizPick("myth");
                    if (currentQ.answer === "myth") setQuizScore((s) => s + 1);
                  }}
                >
                  <Text style={styles.quizBtnText}>Myth</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.quizBtn,
                    quizPick === "fact" &&
                      (currentQ.answer === "fact" ? styles.quizGood : styles.quizBad),
                  ]}
                  disabled={quizPick !== null}
                  onPress={() => {
                    setQuizPick("fact");
                    if (currentQ.answer === "fact") setQuizScore((s) => s + 1);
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
                      { color: quizPick === currentQ.answer ? colors.success : colors.coral },
                    ]}
                  >
                    {quizPick === currentQ.answer ? "Nailed it! " : `Actually a ${currentQ.answer.toUpperCase()}! `}
                    {currentQ.why}
                  </Text>
                  <TouchableOpacity
                    style={styles.quizNext}
                    onPress={() => {
                      setQuizPick(null);
                      setQuizIdx((i) => i + 1);
                    }}
                  >
                    <Text style={styles.quizNextText}>Next Question</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>

            {/* Recent */}
            <View style={styles.panel}>
              <View style={styles.panelHead}>
                <View>
                  <Text style={styles.panelTitle}>Recent Analyses</Text>
                  <Text style={styles.panelSub}>Tap any item to view Grad-CAM & quality report</Text>
                </View>
                <TouchableOpacity
                  onPress={() => navigation.navigate("MainTabs", { screen: "History" })}
                >
                  <Text style={styles.viewAll}>View all</Text>
                </TouchableOpacity>
              </View>

              {(stats?.recent || []).length === 0 ? (
                <Text style={styles.emptyText}>
                  No scans recorded yet. Start a guided scan above — it will appear on the website instantly too.
                </Text>
              ) : (
                stats?.recent.map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    style={styles.recentRow}
                    onPress={() => navigation.navigate("Result", { analysisId: item.id })}
                  >
                    <View style={styles.recentIcon}>
                      <Ionicons name="scan-outline" size={18} color={colors.primary} />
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
        <Ionicons name={icon} size={20} color={tint} />
      </View>
      <Text style={styles.kpiValue}>{value}</Text>
      <Text style={styles.kpiLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 32 },
  heroCard: {
    backgroundColor: "#141B41",
    borderRadius: radius.xl,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: "rgba(99, 102, 241, 0.35)",
    overflow: "hidden",
    position: "relative",
    ...shadow.floating,
  },
  heroGlow: {
    position: "absolute",
    top: -45,
    right: -45,
    width: 175,
    height: 175,
    borderRadius: 88,
    backgroundColor: "rgba(20, 184, 166, 0.32)",
  },
  heroTop: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  heroEyebrow: {
    fontSize: 10.5,
    fontWeight: "700",
    color: "#5EEAD4",
    letterSpacing: 1.1,
    marginBottom: 4,
  },
  heroGreeting: { fontSize: 23, fontWeight: "800", color: colors.textInverse },
  heroSub: { fontSize: 12.5, color: "#CBD5E1", marginTop: 3 },
  heroLatest: {
    marginTop: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.18)",
    borderRadius: radius.md,
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
  },
  heroLatestLabel: { fontSize: 10.5, fontWeight: "600", color: "#99F6E4", textTransform: "uppercase" },
  heroLatestValue: { fontSize: 14, fontWeight: "700", color: colors.textInverse, marginTop: 1 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  greeting: { fontSize: 22, fontWeight: "800", color: colors.text },
  subGreeting: { fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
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
  errorText: { flex: 1, fontSize: 12.5, color: "#991B1B" },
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
    borderColor: colors.borderStrong,
    borderTopWidth: 3,
    ...shadow.card,
  },
  quizCard: {
    backgroundColor: "#161B3A",
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: "rgba(129, 140, 248, 0.35)",
    ...shadow.card,
  },
  quizHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  quizBadge: {
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.9,
    color: "#FCD34D",
    backgroundColor: "rgba(251, 191, 36, 0.14)",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  quizScore: { fontSize: 12, fontWeight: "700", color: colors.secondaryDark },
  quizQ: { fontSize: 16, fontWeight: "700", color: colors.text, lineHeight: 22, marginBottom: spacing.md },
  quizBtns: { flexDirection: "row", gap: spacing.md },
  quizBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceMuted,
    alignItems: "center",
  },
  quizGood: { borderColor: colors.success, backgroundColor: colors.successSoft },
  quizBad: { borderColor: colors.coral, backgroundColor: colors.coralSoft },
  quizBtnText: { fontSize: 14, fontWeight: "700", color: colors.text },
  quizFeedbackWrap: { marginTop: spacing.md, gap: 8 },
  quizFeedback: { fontSize: 13, lineHeight: 19, fontWeight: "600" },
  quizNext: {
    alignSelf: "flex-start",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.secondarySoft,
    borderWidth: 1,
    borderColor: colors.secondary,
  },
  quizNextText: { fontSize: 12.5, fontWeight: "700", color: colors.secondaryDark },
  kpiIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.sm,
  },
  kpiValue: { fontSize: 22, fontWeight: "800", color: colors.text },
  kpiLabel: { fontSize: 12, color: colors.textMuted, fontWeight: "500", marginTop: 2 },
  actionsRow: { flexDirection: "row", gap: spacing.md },
  ctaPrimary: {
    flex: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: radius.md,
    ...shadow.card,
  },
  ctaPrimaryText: { color: colors.textInverse, fontWeight: "700", fontSize: 14.5 },
  ctaSecondary: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    paddingVertical: 14,
    borderRadius: radius.md,
  },
  ctaSecondaryText: { color: colors.primaryDark, fontWeight: "700", fontSize: 14.5 },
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
  },
  panelTitle: { fontSize: 15.5, fontWeight: "700", color: colors.text },
  panelSub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  pillBlue: {
    backgroundColor: colors.secondarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  pillBlueText: { color: colors.secondary, fontSize: 11, fontWeight: "700" },
  viewAll: { color: colors.primaryDark, fontWeight: "700", fontSize: 13 },
  emptyText: { fontSize: 13, color: colors.textMuted, lineHeight: 19 },
  recentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceMuted,
  },
  recentIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  recentClass: { fontSize: 14, fontWeight: "700", color: colors.text },
  recentMeta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  recentConf: { fontSize: 13.5, fontWeight: "800", color: colors.text },
  badgeNormal: { fontSize: 11, fontWeight: "600", color: colors.success, marginTop: 1 },
  badgeUncertain: { fontSize: 11, fontWeight: "600", color: colors.warning, marginTop: 1 },
});
