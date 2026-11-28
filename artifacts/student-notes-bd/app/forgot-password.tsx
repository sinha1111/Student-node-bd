import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import { Linking, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CONTACT_EMAIL } from "@/constants/links";
import { useColors } from "@/hooks/useColors";

export default function ForgotPasswordScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  function contactSupport() {
    const subject = encodeURIComponent("Student Notes BD - Password reset request");
    const body = encodeURIComponent(
      "Hello, I forgot my password.\n\nRegistered email: \nName: \n",
    );
    Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`).catch(() => {});
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.container, { paddingTop: topPad + 20 }]}
    >
      <TouchableOpacity style={styles.back} onPress={() => router.back()}>
        <Feather name="arrow-left" size={22} color={colors.foreground} />
      </TouchableOpacity>

      <View style={styles.header}>
        <View style={[styles.iconWrap, { backgroundColor: colors.primary + "15" }]}>
          <Feather name="unlock" size={32} color={colors.primary} />
        </View>
        <Text style={[styles.title, { color: colors.foreground }]}>Forgot Password?</Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          Automatic password reset is not available yet. Send us an email from your registered
          address and we will help you recover your account.
        </Text>
      </View>

      <TouchableOpacity
        style={[styles.btn, { backgroundColor: colors.primary }]}
        onPress={contactSupport}
        activeOpacity={0.85}
      >
        <Feather name="mail" size={18} color="#fff" />
        <Text style={styles.btnText}>Email Support</Text>
      </TouchableOpacity>
      <Text style={[styles.email, { color: colors.mutedForeground }]}>{CONTACT_EMAIL}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 40 },
  back:      { marginBottom: 24, alignSelf: "flex-start" },
  header:    { alignItems: "center", marginBottom: 32 },
  iconWrap:  { width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center", marginBottom: 16 },
  title:     { fontSize: 24, fontWeight: "700", marginBottom: 8 },
  subtitle:  { fontSize: 14, lineHeight: 21, textAlign: "center" },
  btn:       { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 50, borderRadius: 14 },
  btnText:   { color: "#fff", fontSize: 16, fontWeight: "600" },
  email:     { textAlign: "center", marginTop: 12, fontSize: 13 },
});
