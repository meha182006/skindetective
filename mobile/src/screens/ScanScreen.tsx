import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import * as ImagePicker from "expo-image-picker";
import React, { useState } from "react";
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
import { SafeAreaView } from "react-native-safe-area-context";

import { ApiError, dermaApi } from "../api";
import { DisclaimerBanner } from "../components/DisclaimerBanner";
import { LiveSyncBadge } from "../components/LiveSyncBadge";
import { QualityMetricsCard } from "../components/QualityMetricsCard";
import { useAuth } from "../context/AuthContext";
import { useRealtime } from "../context/RealtimeContext";
import { RootStackParamList } from "../navigation/types";
import { colors, radius, shadow, spacing } from "../theme";
import { QualityMetrics, SYMPTOM_OPTIONS } from "../types";

interface PickedImage {
  uri: string;
  width: number;
  height: number;
  fileSize?: number;
  fileName?: string | null;
  mimeType?: string | null;
}

const CAPTURE_TIPS: Array<{
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  desc: string;
}> = [
  { icon: "sunny-outline", title: "Natural Lighting", desc: "Soft daylight avoids harsh shadows & glare." },
  { icon: "scan-outline", title: "Center the Lesion", desc: "Fill ~40% of the frame, steady hand." },
  { icon: "aperture-outline", title: "Sharp Focus", desc: "Tap the screen to lock focus before snapping." },
  { icon: "resize-outline", title: "Clear Distance", desc: "Keep 10–15 cm away for crisp surface detail." },
];

export function ScanScreen() {
  const { serverUrl, token } = useAuth();
  const { notifyLocalChange } = useRealtime();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const [image, setImage] = useState<PickedImage | null>(null);
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [serverQualityError, setServerQualityError] = useState<QualityMetrics | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const pickFromCamera = async () => {
    setErrorMsg(null);
    setServerQualityError(null);
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        "Camera permission needed",
        "Enable camera access in your device settings to capture images for educational analysis."
      );
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.9,
    });
    if (!result.canceled && result.assets[0]) {
      const a = result.assets[0];
      setImage({
        uri: a.uri,
        width: a.width,
        height: a.height,
        fileSize: a.fileSize,
        fileName: a.fileName,
        mimeType: a.mimeType,
      });
    }
  };

  const pickFromLibrary = async () => {
    setErrorMsg(null);
    setServerQualityError(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        "Photo library permission needed",
        "Enable photo library access so you can select sample or dermoscopy images."
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.9,
    });
    if (!result.canceled && result.assets[0]) {
      const a = result.assets[0];
      setImage({
        uri: a.uri,
        width: a.width,
        height: a.height,
        fileSize: a.fileSize,
        fileName: a.fileName,
        mimeType: a.mimeType,
      });
    }
  };

  const toggleSymptom = (item: string) => {
    setSymptoms((prev) =>
      prev.includes(item) ? prev.filter((s) => s !== item) : [...prev, item]
    );
  };

  const preCheck: QualityMetrics | null = image
    ? (() => {
        const problems: string[] = [];
        const warnings: string[] = [];
        if (Math.min(image.width, image.height) < 100) {
          problems.push("Resolution is too small (minimum 100×100 px). Please retake closer.");
        } else if (Math.min(image.width, image.height) < 224) {
          warnings.push("Image is smaller than 224×224 px; a higher-resolution photo improves quality.");
        }
        if (image.fileSize && image.fileSize > 8 * 1024 * 1024) {
          problems.push("File exceeds the 8 MB upload limit.");
        }
        return {
          width: image.width,
          height: image.height,
          problems,
          warnings,
          ok: problems.length === 0,
        };
      })()
    : null;

  const handleAnalyze = async () => {
    if (!image || !token) return;
    if (preCheck && !preCheck.ok) {
      setErrorMsg("Please resolve the image quality issues above before analyzing.");
      return;
    }
    setUploading(true);
    setErrorMsg(null);
    setServerQualityError(null);
    try {
      const res = await dermaApi.uploadAnalysis(serverUrl, token, image, symptoms);
      notifyLocalChange();
      setImage(null);
      setSymptoms([]);
      navigation.navigate("Result", {
        analysisId: res.analysis.id,
        initialRecord: res.analysis,
      });
    } catch (err) {
      if (err instanceof ApiError && err.quality) {
        setServerQualityError(err.quality);
      }
      setErrorMsg(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Guided Skin Scan</Text>
            <Text style={styles.subtitle}>
              Pre-capture coaching + automated quality checks before AI analysis
            </Text>
          </View>
          <LiveSyncBadge />
        </View>

        <DisclaimerBanner />

        {/* Clinical 3-step guide */}
        <View style={styles.stepBar}>
          <View style={styles.stepItem}>
            <View style={[styles.stepDot, image ? styles.stepDotDone : styles.stepDotActive]}>
              <Text style={styles.stepNum}>1</Text>
            </View>
            <Text style={styles.stepText}>Capture</Text>
          </View>
          <View style={styles.stepLine} />
          <View style={styles.stepItem}>
            <View style={[styles.stepDot, preCheck?.ok ? styles.stepDotDone : undefined]}>
              <Text style={[styles.stepNum, !preCheck?.ok && { color: colors.textMuted }]}>2</Text>
            </View>
            <Text style={styles.stepText}>Quality</Text>
          </View>
          <View style={styles.stepLine} />
          <View style={styles.stepItem}>
            <View style={styles.stepDot}>
              <Text style={[styles.stepNum, { color: colors.textMuted }]}>3</Text>
            </View>
            <Text style={styles.stepText}>AI Report</Text>
          </View>
        </View>

        {/* Capture tips */}
        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>Capture Best Practices</Text>
          <View style={styles.tipsGrid}>
            {CAPTURE_TIPS.map((tip) => (
              <View key={tip.title} style={styles.tipCard}>
                <View style={styles.tipIcon}>
                  <Ionicons name={tip.icon} size={18} color={colors.primaryDark} />
                </View>
                <Text style={styles.tipTitle}>{tip.title}</Text>
                <Text style={styles.tipDesc}>{tip.desc}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Image preview / picker */}
        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>Select or Capture Image</Text>

          {image ? (
            <View style={styles.previewWrap}>
              <Image source={{ uri: image.uri }} style={styles.previewImg} />
              <View style={styles.reticle} pointerEvents="none" />
              <TouchableOpacity
                onPress={() => {
                  setImage(null);
                  setErrorMsg(null);
                  setServerQualityError(null);
                }}
                style={styles.removeBtn}
              >
                <Ionicons name="close" size={18} color={colors.textInverse} />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.dropZone}>
              <View style={styles.dropIcon}>
                <Ionicons name="camera-outline" size={32} color={colors.primary} />
              </View>
              <Text style={styles.dropTitle}>Ready for an educational scan</Text>
              <Text style={styles.dropSub}>JPG or PNG · max 8 MB · square crop recommended</Text>
            </View>
          )}

          <View style={styles.pickerRow}>
            <TouchableOpacity style={styles.pickBtnPrimary} onPress={pickFromCamera}>
              <Ionicons name="camera" size={18} color={colors.textInverse} />
              <Text style={styles.pickBtnPrimaryText}>Take Photo</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.pickBtnSecondary} onPress={pickFromLibrary}>
              <Ionicons name="images-outline" size={18} color={colors.primaryDark} />
              <Text style={styles.pickBtnSecondaryText}>Gallery</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* On-device pre-check */}
        {preCheck && !serverQualityError ? (
          <QualityMetricsCard quality={preCheck} title="On-Device Pre-Check" />
        ) : null}

        {/* Server OpenCV quality rejection */}
        {serverQualityError ? (
          <QualityMetricsCard quality={serverQualityError} title="Server Quality Feedback (OpenCV)" />
        ) : null}

        {errorMsg ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={18} color={colors.danger} />
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        {/* Optional educational symptom tags */}
        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>Optional Educational Context</Text>
          <Text style={styles.sectionSub}>
            Note any observed characteristics stored alongside your demo analysis record.
          </Text>
          <View style={styles.chipWrap}>
            {SYMPTOM_OPTIONS.map((item) => {
              const selected = symptoms.includes(item);
              return (
                <TouchableOpacity
                  key={item}
                  onPress={() => toggleSymptom(item)}
                  style={[styles.chip, selected && styles.chipSelected]}
                >
                  <Ionicons
                    name={selected ? "checkmark-circle" : "add-circle-outline"}
                    size={15}
                    color={selected ? colors.primaryDark : colors.textMuted}
                  />
                  <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                    {item}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Analyze CTA */}
        <TouchableOpacity
          onPress={handleAnalyze}
          disabled={!image || uploading}
          style={[
            styles.analyzeBtn,
            (!image || uploading) && { opacity: 0.55 },
          ]}
        >
          {uploading ? (
            <>
              <ActivityIndicator color={colors.textInverse} />
              <Text style={styles.analyzeText}>Running Quality Check & AI Model…</Text>
            </>
          ) : (
            <>
              <Ionicons name="sparkles-outline" size={20} color={colors.textInverse} />
              <Text style={styles.analyzeText}>Analyze & Sync to Database</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 32 },
  headerRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  stepBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 10,
    paddingHorizontal: spacing.lg,
    ...shadow.card,
  },
  stepItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  stepDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  stepDotActive: { backgroundColor: colors.secondary },
  stepDotDone: { backgroundColor: colors.primary },
  stepNum: { fontSize: 11, fontWeight: "800", color: colors.textInverse },
  stepText: { fontSize: 12, fontWeight: "700", color: colors.textSecondary },
  stepLine: { flex: 1, height: 1.5, backgroundColor: colors.border, marginHorizontal: 8 },
  title: { fontSize: 22, fontWeight: "800", color: colors.text },
  subtitle: { fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: colors.text },
  sectionSub: { fontSize: 12, color: colors.textMuted, marginTop: 2, marginBottom: spacing.md },
  tipsGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: spacing.sm, marginTop: spacing.md },
  tipCard: {
    width: "48.6%",
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  tipIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  tipTitle: { fontSize: 12.5, fontWeight: "700", color: colors.text },
  tipDesc: { fontSize: 11.5, color: colors.textSecondary, marginTop: 2, lineHeight: 15 },
  dropZone: {
    marginTop: spacing.md,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: colors.primaryBorder,
    borderRadius: radius.lg,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 32,
    paddingHorizontal: spacing.lg,
  },
  dropIcon: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
    ...shadow.card,
  },
  dropTitle: { fontSize: 15, fontWeight: "700", color: colors.primaryDark },
  dropSub: { fontSize: 12, color: colors.textSecondary, marginTop: 4, textAlign: "center" },
  previewWrap: {
    marginTop: spacing.md,
    position: "relative",
    borderRadius: radius.lg,
    overflow: "hidden",
    backgroundColor: colors.surfaceMuted,
    aspectRatio: 1,
  },
  previewImg: { width: "100%", height: "100%" },
  reticle: {
    position: "absolute",
    top: "20%",
    left: "20%",
    right: "20%",
    bottom: "20%",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.75)",
    borderStyle: "dashed",
    borderRadius: radius.lg,
  },
  removeBtn: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(15,23,42,0.7)",
    alignItems: "center",
    justifyContent: "center",
  },
  pickerRow: { flexDirection: "row", gap: spacing.md, marginTop: spacing.md },
  pickBtnPrimary: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.primary,
    paddingVertical: 12,
    borderRadius: radius.md,
  },
  pickBtnPrimaryText: { color: colors.textInverse, fontWeight: "700", fontSize: 14 },
  pickBtnSecondary: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    paddingVertical: 12,
    borderRadius: radius.md,
  },
  pickBtnSecondaryText: { color: colors.primaryDark, fontWeight: "700", fontSize: 14 },
  errorBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
  },
  errorText: { flex: 1, fontSize: 12.5, color: "#FECDD3", lineHeight: 17 },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bg,
  },
  chipSelected: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  chipText: { fontSize: 12.5, color: colors.textSecondary, fontWeight: "500" },
  chipTextSelected: { color: colors.primaryDark, fontWeight: "700" },
  analyzeBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: colors.secondary,
    paddingVertical: 15,
    borderRadius: radius.md,
    ...shadow.card,
  },
  analyzeText: { color: colors.textInverse, fontSize: 15, fontWeight: "700" },
});
