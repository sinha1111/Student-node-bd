import { Feather } from "@expo/vector-icons";
import React from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";

export default function OfflineGate({ children }: { children: React.ReactNode }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { isConnected, isChecking, refresh } = useNetworkStatus();

  if (isChecking) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (isConnected) return <>{children}</>;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.background,
          paddingTop: Platform.OS === "web" ? 67 : insets.top + 24,
          paddingBottom: Platform.OS === "web" ? 34 : insets.bottom + 24,
        },
      ]}
    >
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={[styles.iconWrap, { backgroundColor: colors.secondary }]}>
          <Feather name="wifi-off" size={42} color={colors.primary} />
        </View>
        <Text style={[styles.eyebrow, { color: colors.primary }]}>Student Notes BD</Text>
        <Text style={[styles.title, { color: colors.foreground }]}>ইন্টারনেট সংযোগ প্রয়োজন</Text>
        <Text style={[styles.message, { color: colors.mutedForeground }]}>
          Notes দেখতে এবং নতুন note publish করতে Mobile Data অথবা Wi‑Fi চালু করুন।
        </Text>

        <View style={styles.steps}>
          <View style={styles.step}>
            <View style={[styles.stepIcon, { backgroundColor: colors.secondary }]}>
              <Text style={[styles.stepNumber, { color: colors.primary }]}>১</Text>
            </View>
            <Text style={[styles.stepText, { color: colors.foreground }]}>Mobile Data বা Wi‑Fi চালু করুন</Text>
          </View>
          <View style={styles.step}>
            <View style={[styles.stepIcon, { backgroundColor: colors.secondary }]}>
              <Text style={[styles.stepNumber, { color: colors.primary }]}>২</Text>
            </View>
            <Text style={[styles.stepText, { color: colors.foreground }]}>তারপর নিচের button চাপুন</Text>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Check internet connection again"
          onPress={() => void refresh()}
          style={({ pressed }) => [
            styles.retryButton,
            { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <Feather name="refresh-cw" size={17} color="#fff" />
          <Text style={styles.retryText}>আবার চেষ্টা করুন</Text>
        </Pressable>
        <Text style={[styles.footer, { color: colors.mutedForeground }]}>
          Connection ফিরে এলে app নিজে থেকেই চালু হবে।
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  card: {
    width: "100%",
    maxWidth: 390,
    alignItems: "center",
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 22,
    paddingVertical: 28,
  },
  iconWrap: {
    width: 92,
    height: 92,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 22,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.4,
    marginBottom: 8,
  },
  title: { fontSize: 22, fontWeight: "800", textAlign: "center" },
  message: {
    maxWidth: 330,
    fontSize: 15,
    lineHeight: 23,
    textAlign: "center",
    marginTop: 10,
  },
  steps: {
    width: "100%",
    gap: 10,
    marginTop: 22,
    marginBottom: 2,
  },
  step: { flexDirection: "row", alignItems: "center", gap: 10 },
  stepIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumber: { fontSize: 13, fontWeight: "800" },
  stepText: { flex: 1, fontSize: 14, lineHeight: 20 },
  retryButton: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 13,
    marginTop: 24,
  },
  retryText: { color: "#fff", fontSize: 15, fontWeight: "700" },
  footer: { fontSize: 12, textAlign: "center", marginTop: 14 },
});