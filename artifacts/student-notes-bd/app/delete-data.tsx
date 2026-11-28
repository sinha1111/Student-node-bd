import { Feather } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { hashPassword, safeDecryptObject, encryptObject } from "@/utils/crypto";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";
import { openPrivacyPolicy } from "@/constants/links";
import { IS_DEMO, rpc } from "@/constants/supabase";


// All storage keys that belong to this user
const ALL_ASYNC_KEYS = [
  "user",
  "user_enc",
  "favorites",
  "uploaded_notes",
  "pending_notes",
  "user_points",
  "login_attempts_enc",
];
const SECURE_SESSION_KEY     = "snbd_user_session";
const SECURE_SESSION_WEB_KEY = "snbd_user_session_web_enc";

interface DeleteItemProps {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  desc: string;
}
function DeleteItem({ icon, label, desc }: DeleteItemProps) {
  const colors = useColors();
  return (
    <View style={styles.deleteItem}>
      <View style={[styles.deleteIcon, { backgroundColor: "#fef2f2" }]}>
        <Feather name={icon} size={16} color="#dc2626" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.deleteLabel, { color: colors.foreground }]}>{label}</Text>
        <Text style={[styles.deleteDesc,  { color: colors.mutedForeground }]}>{desc}</Text>
      </View>
    </View>
  );
}

export default function DeleteDataScreen() {
  const colors  = useColors();
  const insets  = useSafeAreaInsets();
  const { user, logout } = useAuth();

  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [step,     setStep]     = useState<"confirm" | "done">("confirm");
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState("");

  // Track the logout timer so we can cancel it on unmount
  const logoutTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (logoutTimer.current) clearTimeout(logoutTimer.current);
    };
  }, []);

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  async function handleDelete() {
    if (!password.trim()) { setError("Please enter your password to confirm"); return; }
    setLoading(true); setError("");

    try {
      if (!IS_DEMO && user?.token) {
        // ── Server: verify password + delete the account and ALL its data ──
        await rpc("delete_account", { p_token: user.token, p_password: password });
      } else {
        // ── Demo/offline: verify password locally ──
        const raw = await AsyncStorage.getItem("local_accounts_enc");
        const accounts: Array<{ id: number; email: string; passwordHash: string }> =
          raw ? (safeDecryptObject<Array<{ id: number; email: string; passwordHash: string }>>(raw) ?? []) : [];
        const acct = accounts.find((a) => a.id === user?.id);
        if (acct) {
          const inputHash = await hashPassword(password);
          if (acct.passwordHash !== inputHash) {
            throw new Error("Incorrect password. Please try again.");
          }
        }
        const filtered = accounts.filter((a) => a.id !== user?.id);
        await AsyncStorage.setItem("local_accounts_enc", encryptObject(filtered));
      }

      // Always clear local storage / session
      await AsyncStorage.multiRemove(ALL_ASYNC_KEYS);
      try { await SecureStore.deleteItemAsync(SECURE_SESSION_KEY); } catch {}
      await AsyncStorage.removeItem(SECURE_SESSION_WEB_KEY);
      if (user?.id) {
        await AsyncStorage.multiRemove([`favorites_${user.id}`, `uploads_${user.id}`]);
      }

      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setStep("done");

      logoutTimer.current = setTimeout(async () => {
        logoutTimer.current = null;
        await logout();
      }, 2500);
    } catch (e: any) {
      setError(e.message || "Failed to delete data. Please try again.");
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setLoading(false);
    }
  }

  if (step === "done") {
    return (
      <View style={[styles.doneContainer, { backgroundColor: colors.background }]}>
        <View style={[styles.doneIcon, { backgroundColor: "#f0fdf4" }]}>
          <Feather name="check-circle" size={48} color="#22c55e" />
        </View>
        <Text style={[styles.doneTitle, { color: colors.foreground }]}>Data Deleted</Text>
        <Text style={[styles.doneSub, { color: colors.mutedForeground }]}>
          সমস্ত ডেটা মুছে ফেলা হয়েছে।{"\n"}Logging you out...
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View
        style={[
          styles.header,
          { paddingTop: topPad + 12, backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: "#dc2626" }]}>Delete My Data</Text>
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Warning banner */}
        <View style={[styles.warningBox, { backgroundColor: "#fef2f2", borderColor: "#fecaca" }]}>
          <Feather name="alert-triangle" size={20} color="#dc2626" />
          <View style={{ flex: 1 }}>
            <Text style={styles.warningTitle}>স্থায়ী মুছে ফেলা</Text>
            <Text style={styles.warningDesc}>
              এই কাজ পূর্বাবস্থায় ফেরানো সম্ভব নয়। আপনার সমস্ত ডেটা স্থায়ীভাবে মুছে যাবে।
            </Text>
          </View>
        </View>

        {/* What will be deleted */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.foreground }]}>যা মুছে যাবে</Text>
          <DeleteItem icon="user"   label="আপনার অ্যাকাউন্ট"  desc="নাম, ইমেইল এবং সমস্ত লগইন তথ্য" />
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <DeleteItem icon="upload" label="আপলোড করা নোট"      desc="আপনার সমস্ত আপলোড (pending ও approved)" />
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <DeleteItem icon="heart"  label="সংরক্ষিত নোট"       desc="আপনার সমস্ত Saved/Favorites" />
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <DeleteItem icon="award"  label="পয়েন্ট ও র‍্যাংকিং" desc="আপনার অর্জিত সমস্ত পয়েন্ট" />
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <DeleteItem icon="lock"   label="Session ও Token"     desc="সমস্ত login session এবং auth token" />
        </View>

        {/* Password confirmation */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.foreground }]}>নিশ্চিত করুন</Text>
          <Text style={[styles.confirmDesc, { color: colors.mutedForeground }]}>
            মুছে ফেলতে নিশ্চিত হতে আপনার পাসওয়ার্ড দিন:
          </Text>

          {error ? (
            <View style={[styles.errorBox, { backgroundColor: "#fef2f2", borderColor: "#fecaca" }]}>
              <Feather name="alert-circle" size={13} color="#ef4444" />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <View style={[styles.inputWrap, { borderColor: colors.input, backgroundColor: colors.muted }]}>
            <Feather name="lock" size={16} color={colors.mutedForeground} />
            <TextInput
              style={[styles.input, { color: colors.foreground }]}
              value={password}
              onChangeText={setPassword}
              placeholder="আপনার পাসওয়ার্ড"
              placeholderTextColor={colors.mutedForeground}
              secureTextEntry={!showPass}
            />
            <TouchableOpacity onPress={() => setShowPass(!showPass)}>
              <Feather name={showPass ? "eye-off" : "eye"} size={16} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>

          <Pressable
            style={({ pressed }) => [styles.deleteBtn, { opacity: pressed || loading ? 0.85 : 1 }]}
            onPress={handleDelete}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Feather name="trash-2" size={18} color="#fff" />
                <Text style={styles.deleteBtnText}>সমস্ত ডেটা মুছে ফেলুন</Text>
              </>
            )}
          </Pressable>

          <TouchableOpacity onPress={() => router.back()} style={styles.cancelBtn}>
            <Text style={[styles.cancelText, { color: colors.mutedForeground }]}>বাতিল করুন</Text>
          </TouchableOpacity>
        </View>

        {/* GDPR / privacy note */}
        <TouchableOpacity activeOpacity={0.7} onPress={openPrivacyPolicy} style={[styles.noteBox, { backgroundColor: colors.muted }]}>
          <Feather name="info" size={13} color={colors.mutedForeground} />
          <Text style={[styles.noteText, { color: colors.mutedForeground }]}>
            আপনার ডেটা মুছে ফেলার অধিকার রয়েছে। এটি আমাদের Privacy Policy এর সাথে সামঞ্জস্যপূর্ণ।
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container:     { flex: 1 },
  header: {
    flexDirection: "row", alignItems: "center",
    gap: 14, paddingHorizontal: 16, paddingBottom: 16, borderBottomWidth: 1,
  },
  backBtn:     { padding: 4 },
  headerTitle: { fontSize: 20, fontWeight: "800" },
  content:     { padding: 16, gap: 16 },
  warningBox: {
    flexDirection: "row", alignItems: "flex-start", gap: 12,
    padding: 16, borderRadius: 14, borderWidth: 1,
  },
  warningTitle: { fontSize: 15, fontWeight: "700", color: "#dc2626", marginBottom: 4 },
  warningDesc:  { fontSize: 13, color: "#991b1b", lineHeight: 18 },
  card: { borderRadius: 14, borderWidth: 1, padding: 18, gap: 14 },
  cardTitle: { fontSize: 16, fontWeight: "700" },
  deleteItem: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  deleteIcon: {
    width: 34, height: 34, borderRadius: 10,
    alignItems: "center", justifyContent: "center",
  },
  deleteLabel: { fontSize: 14, fontWeight: "600", marginBottom: 2 },
  deleteDesc:  { fontSize: 12, lineHeight: 16 },
  divider:     { height: 1 },
  confirmDesc: { fontSize: 14, lineHeight: 20 },
  errorBox: {
    flexDirection: "row", alignItems: "center", gap: 8,
    padding: 12, borderRadius: 10, borderWidth: 1,
  },
  errorText: { color: "#ef4444", fontSize: 13, flex: 1 },
  inputWrap: {
    flexDirection: "row", alignItems: "center", borderWidth: 1,
    borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, gap: 10,
  },
  input: { flex: 1, fontSize: 15, padding: 0 },
  deleteBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 10, borderRadius: 12, paddingVertical: 15,
    backgroundColor: "#dc2626",
  },
  deleteBtnText: { color: "#fff", fontSize: 15, fontWeight: "700" },
  cancelBtn:     { alignItems: "center", paddingVertical: 6 },
  cancelText:    { fontSize: 14, textDecorationLine: "underline" },
  noteBox: {
    flexDirection: "row", alignItems: "flex-start",
    gap: 8, padding: 12, borderRadius: 12,
  },
  noteText: { fontSize: 12, lineHeight: 18, flex: 1 },
  doneContainer: {
    flex: 1, alignItems: "center", justifyContent: "center", gap: 16, padding: 32,
  },
  doneIcon:  { width: 90, height: 90, borderRadius: 45, alignItems: "center", justifyContent: "center" },
  doneTitle: { fontSize: 24, fontWeight: "800" },
  doneSub:   { fontSize: 15, textAlign: "center", lineHeight: 22 },
});
