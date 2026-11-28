import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React from "react";
import {
  Modal,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";
import { useNotes } from "@/context/NotesContext";
import { useColors } from "@/hooks/useColors";

interface MenuItemProps {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  sublabel?: string;
  onPress: () => void;
  danger?: boolean;
  badge?: string | number;
  badgeColor?: string;
}

function MenuItem({ icon, label, sublabel, onPress, danger, badge, badgeColor }: MenuItemProps) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.menuItem,
        { borderColor: colors.border, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <View style={[styles.menuIcon, { backgroundColor: danger ? "#fef2f2" : colors.muted }]}>
        <Feather name={icon} size={18} color={danger ? "#ef4444" : colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.menuLabel, { color: danger ? "#ef4444" : colors.foreground }]}>
          {label}
        </Text>
        {sublabel ? (
          <Text style={[styles.menuSub, { color: colors.mutedForeground }]}>{sublabel}</Text>
        ) : null}
      </View>
      {badge !== undefined ? (
        <View style={[styles.badge, { backgroundColor: badgeColor ?? colors.primary }]}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ) : (
        <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
      )}
    </Pressable>
  );
}

export default function ProfileScreen() {
  const colors  = useColors();
  const insets  = useSafeAreaInsets();
  const { user, logout }  = useAuth();
  const { favorites, getUserUploads, getUserPoints } = useNotes();
  const [showLogoutConfirm, setShowLogoutConfirm] = React.useState(false);

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const myUploads = user ? getUserUploads(user.id) : [];
  // Use server-provided points from user object; fallback to local points map
  const myPoints  = user ? (user.points ?? getUserPoints(user.id)) : 0;
  const approved  = myUploads.filter((n) => n.status === "approved").length;
  const pending   = myUploads.filter((n) => n.status === "pending").length;

  function handleLogout() {
    setShowLogoutConfirm(true);
  }

  async function confirmLogout() {
    setShowLogoutConfirm(false);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    await logout();
    router.replace("/login");
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>

        {/* ── Profile header ────────────────────────────────────────────── */}
        <View style={[styles.profileHeader, { paddingTop: topPad + 20, backgroundColor: colors.primary }]}>
          <View style={styles.avatarWrap}>
            {user?.avatarUrl ? (
              <Image source={{ uri: user.avatarUrl }} style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarText}>{user ? user.name.charAt(0).toUpperCase() : "G"}</Text>
            )}
          </View>
          <Text style={styles.profileName}>{user ? user.name : "Guest"}</Text>
          <Text style={styles.profileEmail}>
            {user ? user.email : "Sign in for full access"}
          </Text>
          {user?.role === "admin" && (
            <View style={styles.adminTag}>
              <Feather name="shield" size={12} color="#fbbf24" />
              <Text style={styles.adminTagText}>Admin</Text>
            </View>
          )}
        </View>

        {/* ── Stats row ─────────────────────────────────────────────────── */}
        {user ? (
          <View style={[styles.statsRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <TouchableOpacity style={styles.stat} onPress={() => router.push("/(tabs)/favorites")}>
              <Text style={[styles.statNum, { color: colors.foreground }]}>{favorites.length}</Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Saved</Text>
            </TouchableOpacity>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <TouchableOpacity style={styles.stat} onPress={() => router.push("/my-uploads")}>
              <Text style={[styles.statNum, { color: colors.foreground }]}>{myUploads.length}</Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Uploads</Text>
            </TouchableOpacity>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <TouchableOpacity style={styles.stat} onPress={() => router.push("/leaderboard")}>
              <Text style={[styles.statNum, { color: "#f59e0b" }]}>{myPoints}</Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Points</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={[styles.statsRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.stat}>
              <Text style={[styles.statNum, { color: colors.foreground }]}>18+</Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Notes</Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <View style={styles.stat}>
              <Text style={[styles.statNum, { color: colors.foreground }]}>3</Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Classes</Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <View style={styles.stat}>
              <Text style={[styles.statNum, { color: colors.foreground }]}>8</Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Subjects</Text>
            </View>
          </View>
        )}

        {/* ── Points progress bar (shown when user has points) ─────────── */}
        {user && myPoints > 0 && (
          <View style={[styles.pointsCard, { backgroundColor: "#fef3c7", borderColor: "#fcd34d" }]}>
            <View style={styles.pointsRow}>
              <View style={styles.pointsLeft}>
                <Text style={styles.pointsIcon}>⭐</Text>
                <View>
                  <Text style={styles.pointsTitle}>{myPoints} Points Earned</Text>
                  <Text style={styles.pointsSub}>{approved} note{approved !== 1 ? "s" : ""} approved</Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.lbBtn}
                onPress={() => router.push("/leaderboard")}
              >
                <Text style={styles.lbBtnText}>Leaderboard</Text>
                <Feather name="arrow-right" size={12} color="#d97706" />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ── Account menu ──────────────────────────────────────────────── */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>ACCOUNT</Text>
          {!user ? (
            <>
              <MenuItem icon="log-in"    label="Sign In"        onPress={() => router.push("/login")} />
              <MenuItem icon="user-plus" label="Create Account" onPress={() => router.push("/register")} />
            </>
          ) : (
            <>
              <MenuItem
                icon="edit-2" label="Edit Profile"
                sublabel="Change name or password"
                onPress={() => router.push("/edit-profile")}
              />
              <MenuItem
                icon="heart" label="Saved Notes"
                badge={favorites.length || undefined}
                onPress={() => router.push("/(tabs)/favorites")}
              />
              <MenuItem
                icon="upload" label="My Uploads"
                sublabel={pending > 0 ? `${pending} pending review` : `${approved} approved`}
                badge={pending > 0 ? pending : undefined}
                badgeColor="#f59e0b"
                onPress={() => router.push("/my-uploads")}
              />
              <MenuItem
                icon="award" label="Leaderboard"
                sublabel="Top note contributors"
                onPress={() => router.push("/leaderboard")}
              />
              {user.role === "admin" && (
                <MenuItem icon="shield" label="Admin Panel" onPress={() => router.push("/admin")} />
              )}
              <MenuItem icon="log-out" label="Sign Out" onPress={handleLogout} danger />
            </>
          )}
        </View>

        {/* ── Legal & About ─────────────────────────────────────────────── */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>LEGAL & ABOUT</Text>
          <MenuItem
            icon="info"
            label="About"
            sublabel="App info & Privacy Policy"
            onPress={() => router.push("/about")}
          />
          {user && (
            <MenuItem
              icon="trash-2"
              label="Delete My Data"
              sublabel="Permanently remove all your data"
              onPress={() => router.push("/delete-data")}
              danger
            />
          )}
        </View>

        {/* Spacer — guarantees content clears the bottom tab bar on all devices */}
        <View style={{ height: 120 }} />

      </ScrollView>

      <Modal
        visible={showLogoutConfirm}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLogoutConfirm(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.confirmCard, { backgroundColor: colors.card }]}>
            <View style={[styles.confirmIcon, { backgroundColor: "#fef2f2" }]}>
              <Feather name="log-out" size={22} color="#ef4444" />
            </View>
            <Text style={[styles.confirmTitle, { color: colors.foreground }]}>Sign out?</Text>
            <Text style={[styles.confirmMessage, { color: colors.mutedForeground }]}>
              Are you sure you want to sign out of your account?
            </Text>
            <View style={styles.confirmActions}>
              <Pressable
                style={[styles.cancelButton, { borderColor: colors.border }]}
                onPress={() => setShowLogoutConfirm(false)}
              >
                <Text style={[styles.cancelButtonText, { color: colors.foreground }]}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.confirmButton} onPress={confirmLogout}>
                <Text style={styles.confirmButtonText}>Sign Out</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container:   { flex: 1 },
  scrollContent: { flexGrow: 1 },
  profileHeader: {
    alignItems: "center", paddingHorizontal: 16, paddingBottom: 28, gap: 6,
  },
  avatarWrap: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: "rgba(255,255,255,0.25)",
    alignItems: "center", justifyContent: "center", marginBottom: 4,
  },
  avatarImage: { width: 72, height: 72, borderRadius: 36 },
  avatarText:   { fontSize: 28, fontWeight: "800", color: "#fff" },
  profileName:  { fontSize: 20, fontWeight: "800", color: "#fff" },
  profileEmail: { fontSize: 13, color: "rgba(255,255,255,0.8)" },
  adminTag: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: "rgba(0,0,0,0.2)",
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20,
  },
  adminTagText: { color: "#fbbf24", fontSize: 12, fontWeight: "700" },
  statsRow: {
    flexDirection: "row", margin: 16, borderRadius: 14, borderWidth: 1, padding: 16,
  },
  stat:         { flex: 1, alignItems: "center", gap: 2 },
  statNum:      { fontSize: 18, fontWeight: "800" },
  statLabel:    { fontSize: 12 },
  statDivider:  { width: 1, marginHorizontal: 8 },
  pointsCard: {
    marginHorizontal: 16, marginBottom: 8,
    borderRadius: 14, borderWidth: 1, padding: 14,
  },
  pointsRow:    { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  pointsLeft:   { flexDirection: "row", alignItems: "center", gap: 10 },
  pointsIcon:   { fontSize: 24 },
  pointsTitle:  { fontSize: 15, fontWeight: "700", color: "#92400e" },
  pointsSub:    { fontSize: 12, color: "#b45309", marginTop: 1 },
  lbBtn: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: "#fcd34d", paddingHorizontal: 10,
    paddingVertical: 6, borderRadius: 10,
  },
  lbBtnText:    { color: "#d97706", fontSize: 12, fontWeight: "700" },
  section:      { paddingHorizontal: 16, marginBottom: 8 },
  sectionTitle: { fontSize: 12, fontWeight: "700", letterSpacing: 0.8, marginBottom: 8 },
  menuItem: {
    flexDirection: "row", alignItems: "center",
    gap: 12, paddingVertical: 14, borderBottomWidth: 1,
  },
  menuIcon: {
    width: 36, height: 36, borderRadius: 10,
    alignItems: "center", justifyContent: "center",
  },
  menuLabel:    { fontSize: 15, fontWeight: "500" },
  menuSub:      { fontSize: 12, marginTop: 1 },
  badge:        { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12 },
  badgeText:    { color: "#fff", fontSize: 12, fontWeight: "700" },
  modalBackdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  confirmCard: {
    width: "100%",
    maxWidth: 360,
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
  },
  confirmIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  confirmTitle: { fontSize: 20, fontWeight: "800", marginBottom: 8 },
  confirmMessage: { fontSize: 14, lineHeight: 20, textAlign: "center", marginBottom: 22 },
  confirmActions: { flexDirection: "row", width: "100%", gap: 10 },
  cancelButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 12,
  },
  cancelButtonText: { fontSize: 14, fontWeight: "700" },
  confirmButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: "#ef4444",
  },
  confirmButtonText: { color: "#fff", fontSize: 14, fontWeight: "700" },
});
