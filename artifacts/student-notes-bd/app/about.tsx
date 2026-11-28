import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { Linking } from "react-native";
import React from "react";
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { PRIVACY_POLICY_URL } from "@/constants/links";

const CONTACT_EMAIL = "sksinha994811@gmail.com";
const APP_VERSION   = "1.0.0";

export default function AboutScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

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
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>About</Text>
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* App logo + name */}
        <View style={styles.heroWrap}>
          <View style={[styles.logo, { backgroundColor: colors.primary }]}>
            <Feather name="book-open" size={40} color="#fff" />
          </View>
          <Text style={[styles.appName, { color: colors.foreground }]}>Student Notes BD</Text>
          <View style={[styles.versionBadge, { backgroundColor: colors.secondary }]}>
            <Text style={[styles.versionText, { color: colors.mutedForeground }]}>
              Version {APP_VERSION}
            </Text>
          </View>
        </View>

        {/* Description */}
        <View style={[styles.descCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.descText, { color: colors.mutedForeground }]}>
            Student Notes BD হলো বাংলাদেশি শিক্ষার্থীদের জন্য একটি কমিউনিটি-চালিত নোট শেয়ারিং প্ল্যাটফর্ম।
            {"\n\n"}SSC, HSC ও ভর্তি পরীক্ষার প্রস্তুতিতে সেরা নোট আপলোড করুন, অ্যাডমিন অনুমোদনের পর তা সবার জন্য উন্মুক্ত হবে এবং আপনি পয়েন্ট অর্জন করবেন।
            {"\n\n"}লিডারবোর্ডে সেরা কন্ট্রিবিউটরদের দেখুন এবং প্রিয় নোট সেভ করে রাখুন।
          </Text>
        </View>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        {/* Privacy Policy */}
        <TouchableOpacity
          style={[styles.linkRow, { backgroundColor: colors.card, borderColor: colors.border }]}
          onPress={() => Linking.openURL(PRIVACY_POLICY_URL)}
          activeOpacity={0.7}
        >
          <View style={[styles.linkIcon, { backgroundColor: colors.primary + "15" }]}>
            <Feather name="shield" size={20} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.linkLabel, { color: colors.foreground }]}>Privacy Policy</Text>
            <Text style={[styles.linkSub, { color: colors.mutedForeground }]} numberOfLines={1}>
              app-privacy-center.blogspot.com
            </Text>
          </View>
          <Feather name="external-link" size={16} color={colors.mutedForeground} />
        </TouchableOpacity>

        {/* Contact */}
        <View
          style={[styles.linkRow, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <View style={[styles.linkIcon, { backgroundColor: colors.primary + "15" }]}>
            <Feather name="mail" size={20} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.linkLabel, { color: colors.foreground }]}>Contact Us</Text>
            <Text style={[styles.linkSub, { color: colors.mutedForeground }]}>{CONTACT_EMAIL}</Text>
          </View>
        </View>

        {/* Data Deletion */}
        <TouchableOpacity
          style={[styles.linkRow, { backgroundColor: colors.card, borderColor: colors.border }]}
          onPress={() => router.push("/delete-data")}
          activeOpacity={0.7}
        >
          <View style={[styles.linkIcon, { backgroundColor: "#fef2f2" }]}>
            <Feather name="trash-2" size={20} color="#dc2626" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.linkLabel, { color: colors.foreground }]}>Delete My Data</Text>
            <Text style={[styles.linkSub, { color: colors.mutedForeground }]}>
              Permanently remove your account and data
            </Text>
          </View>
          <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
        </TouchableOpacity>

        {/* Footer */}
        <Text style={[styles.footer, { color: colors.mutedForeground }]}>
          Student Notes BD। সমস্ত অধিকার সংরক্ষিত।
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row", alignItems: "center",
    gap: 12, paddingHorizontal: 16, paddingBottom: 16, borderBottomWidth: 1,
  },
  backBtn:     { padding: 4 },
  headerTitle: { fontSize: 20, fontWeight: "800" },
  content:     { padding: 24, gap: 12 },
  heroWrap: { alignItems: "center", gap: 12, paddingVertical: 24 },
  logo: {
    width: 88, height: 88, borderRadius: 24,
    alignItems: "center", justifyContent: "center",
  },
  appName:      { fontSize: 24, fontWeight: "800" },
  versionBadge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20 },
  versionText:  { fontSize: 13 },
  descCard: { borderRadius: 14, borderWidth: 1, padding: 16 },
  descText: { fontSize: 14, lineHeight: 22 },
  divider:  { height: 1, marginVertical: 4 },
  linkRow: {
    flexDirection: "row", alignItems: "center", gap: 14,
    padding: 16, borderRadius: 14, borderWidth: 1,
  },
  linkIcon: {
    width: 44, height: 44, borderRadius: 12,
    alignItems: "center", justifyContent: "center",
  },
  linkLabel: { fontSize: 15, fontWeight: "600" },
  linkSub:   { fontSize: 12, marginTop: 2 },
  footer:    { textAlign: "center", fontSize: 12, marginTop: 16 },
});
