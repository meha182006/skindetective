import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { buildMediaUrl, dermaApi } from "../api";
import { DisclaimerBanner } from "../components/DisclaimerBanner";
import { LiveSyncBadge } from "../components/LiveSyncBadge";
import { useAuth } from "../context/AuthContext";
import { useRealtime } from "../context/RealtimeContext";
import { RootStackParamList } from "../navigation/types";
import { colors, radius, shadow, spacing } from "../theme";
import { AnalysisRecord } from "../types";

export function HistoryScreen() {
  const { serverUrl, token } = useAuth();
  const { subscribeAnalysisCreated, subscribeAnalysisDeleted } = useRealtime();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const [items, setItems] = useState<AnalysisRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState("");
  const [onlyUncertain, setOnlyUncertain] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = useCallback(async (isRefresh = false) => {
    if (!token) return;
    if (isRefresh) setRefreshing(true);
    setError(null);
    try {
      const res = await dermaApi.listAnalyses(serverUrl, token);
      setItems(res.analyses);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load history.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [serverUrl, token]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    const u1 = subscribeAnalysisCreated((record) => {
      setItems((prev) => {
        if (prev.some((x) => x.id === record.id)) return prev;
        return [
          {
            ...record,
            image_url: record.image_url || `/analysis/image/${record.id}`,
            gradcam_url: record.gradcam_url || (record.has_gradcam ? `/analysis/gradcam/${record.id}` : null),
          },
          ...prev,
        ];
      });
    });
    const u2 = subscribeAnalysisDeleted(({ id }) => {
      setItems((prev) => prev.filter((x) => x.id !== id));
    });
    return () => {
      u1();
      u2();
    };
  }, [subscribeAnalysisCreated, subscribeAnalysisDeleted]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (onlyUncertain && !item.is_uncertain) return false;
      if (!q) return true;
      return (
        item.predicted_class.toLowerCase().includes(q) ||
        String(item.id).includes(q)
      );
    });
  }, [items, query, onlyUncertain]);

  const confirmDelete = (item: AnalysisRecord) => {
    if (!token) return;
    Alert.alert(
      "Delete Scan",
      `Delete analysis #${item.id} (${item.predicted_class}) from both app and website?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await dermaApi.deleteAnalysis(serverUrl, token, item.id);
              setItems((prev) => prev.filter((x) => x.id !== item.id));
            } catch (err) {
              Alert.alert("Error", err instanceof Error ? err.message : "Delete failed.");
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Scan History</Text>
            <Text style={styles.sub}>
              {items.length} saved · live-synced with web portal
            </Text>
          </View>
          <LiveSyncBadge />
        </View>

        <DisclaimerBanner compact />

        <View style={styles.searchRow}>
          <View style={styles.searchWrap}>
            <Ionicons name="search-outline" size={17} color={colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Filter by condition or #ID…"
              placeholderTextColor={colors.textMuted}
              style={styles.searchInput}
            />
          </View>
          <TouchableOpacity
            onPress={() => setOnlyUncertain((v) => !v)}
            style={[styles.filterBtn, onlyUncertain && styles.filterBtnActive]}
          >
            <Ionicons
              name="help-circle-outline"
              size={16}
              color={onlyUncertain ? colors.warning : colors.textMuted}
            />
          </TouchableOpacity>
        </View>
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadHistory(true)}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="albums-outline" size={44} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>No matching scans</Text>
              <Text style={styles.emptySub}>
                {items.length === 0
                  ? "Scans taken on the mobile app or website appear here instantaneously."
                  : "Try clearing your search or filter."}
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const thumbUri = buildMediaUrl(
              serverUrl,
              item.image_url || `/analysis/image/${item.id}`,
              token
            );
            const pct = (item.confidence * 100).toFixed(1);
            return (
              <TouchableOpacity
                style={styles.card}
                onPress={() =>
                  navigation.navigate("Result", {
                    analysisId: item.id,
                    initialRecord: item,
                  })
                }
              >
                {thumbUri ? (
                  <Image source={{ uri: thumbUri }} style={styles.thumb} />
                ) : (
                  <View style={[styles.thumb, styles.thumbFallback]}>
                    <Ionicons name="image-outline" size={20} color={colors.textMuted} />
                  </View>
                )}

                <View style={styles.cardBody}>
                  <View style={styles.cardTop}>
                    <Text style={styles.className} numberOfLines={1}>
                      {item.predicted_class}
                    </Text>
                    <TouchableOpacity
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      onPress={() => confirmDelete(item)}
                    >
                      <Ionicons name="trash-outline" size={17} color={colors.textMuted} />
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.meta}>
                    #{item.id} · {item.created_at || "Just now"}
                  </Text>

                  <View style={styles.confRow}>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          {
                            width: `${Math.max(4, Math.round(item.confidence * 100))}%`,
                            backgroundColor: item.is_uncertain
                              ? colors.warning
                              : colors.primary,
                          },
                        ]}
                      />
                    </View>
                    <Text style={styles.pct}>{pct}%</Text>
                  </View>

                  {item.is_uncertain ? (
                    <Text style={styles.uncertainTag}>Inconclusive</Text>
                  ) : null}
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { padding: spacing.lg, paddingBottom: spacing.sm, gap: spacing.md },
  headerRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  title: { fontSize: 22, fontWeight: "800", color: colors.text },
  sub: { fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  searchRow: { flexDirection: "row", gap: spacing.sm },
  searchWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
  },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 14, color: colors.text },
  filterBtn: {
    width: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  filterBtnActive: {
    backgroundColor: colors.warningSoft,
    borderColor: colors.warningBorder,
  },
  errorBox: {
    marginHorizontal: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
  },
  errorText: { fontSize: 12.5, color: "#991B1B" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  list: { padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.md, paddingBottom: 32 },
  card: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  thumb: {
    width: 74,
    height: 74,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  thumbFallback: { alignItems: "center", justifyContent: "center" },
  cardBody: { flex: 1, justifyContent: "center" },
  cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  className: { flex: 1, fontSize: 15, fontWeight: "700", color: colors.text },
  meta: { fontSize: 11.5, color: colors.textMuted, marginTop: 2 },
  confRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 },
  barTrack: {
    flex: 1,
    height: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    overflow: "hidden",
  },
  barFill: { height: "100%", borderRadius: radius.pill },
  pct: { fontSize: 12.5, fontWeight: "800", color: colors.text },
  uncertainTag: {
    marginTop: 4,
    fontSize: 11,
    fontWeight: "700",
    color: colors.warning,
  },
  empty: { alignItems: "center", paddingVertical: 64, paddingHorizontal: spacing.xl, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: "700", color: colors.text },
  emptySub: { fontSize: 13, color: colors.textMuted, textAlign: "center", lineHeight: 19 },
});
