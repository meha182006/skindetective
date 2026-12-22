import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { colors, radius, spacing } from "../theme";
import { EDUCATIONAL_DISCLAIMER } from "../types";

interface Props {
  compact?: boolean;
  text?: string;
}

export function DisclaimerBanner({ compact = false, text }: Props) {
  return (
    <View style={[styles.container, compact && styles.compact]}>
      <Ionicons
        name="shield-checkmark-outline"
        size={compact ? 16 : 20}
        color={colors.warning}
        style={styles.icon}
      />
      <View style={styles.textWrap}>
        {!compact && <Text style={styles.title}>Educational Demonstration Only</Text>}
        <Text style={[styles.body, compact && styles.bodyCompact]}>
          {text || EDUCATIONAL_DISCLAIMER}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  compact: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  icon: {
    marginRight: spacing.sm,
    marginTop: 1,
  },
  textWrap: {
    flex: 1,
  },
  title: {
    fontSize: 11.5,
    fontWeight: "800",
    color: "#FCD34D",
    marginBottom: 2,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  body: {
    fontSize: 12,
    lineHeight: 17,
    color: "#FDE68A",
  },
  bodyCompact: {
    fontSize: 11.5,
    lineHeight: 16,
  },
});
