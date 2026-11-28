import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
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
import EmptyState from "@/components/EmptyState";
import { useNotes } from "@/context/NotesContext";
import { useColors } from "@/hooks/useColors";

const RANK_MEDALS: Record<number, string> = { 1: "🥇", 2: "🥈", 3: "🥉" };
const RANK_COLORS = ["#f59e0b", "#9ca3af", "#b45309"];

export default function LeaderboardScreen() {
  const colors   = useColors();
  const insets   = useSafeAreaInsets();
  const { getLeaderboardData } = useNotes();

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const entries = getLeaderboardData();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View
        style={[
          styles.header,
          { paddingTop: topPad + 12, backgroundColor: colors.primary },
        ]}
      >
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Leaderboard</Text>
          <Text style={styles.headerSub}>Top note contributors</Text>
        </View>
        <View style={styles.trophyWrap}>
          <Text style={styles.trophy}>🏆</Text>
        </View>
      </View>

      {/* How to earn points hint */}
      <View style={[styles.hint, { backgroundColor: colors.secondary, borderColor: colors.primary + "30" }]}>
        <Feather name="info" size={14} color={colors.primary} />
        <Text style={[styles.hintText, { color: colors.primary }]}>
          Upload notes → get approved by admin → earn 10 points each!
        </Text>
      </View>

      {entries.length === 0 ? (
        <EmptyState
          icon="award"
          title="No contributors yet"
          subtitle="Upload a note and get it approved to appear here"
        />
      ) : (
        <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
          {entries.map((entry, idx) => {
            const isTop3 = idx < 3;
            const rankColor = RANK_COLORS[idx] ?? colors.mutedForeground;
            return (
              <View
                key={entry.userId}
                style={[
                  styles.row,
                  {
                    backgroundColor: isTop3 ? rankColor + "10" : colors.card,
                    borderColor:     isTop3 ? rankColor + "40" : colors.border,
                  },
                ]}
              >
                {/* Rank */}
                <View style={[styles.rankWrap, { backgroundColor: isTop3 ? rankColor + "20" : colors.muted }]}>
                  {RANK_MEDALS[entry.rank] ? (
                    <Text style={styles.medal}>{RANK_MEDALS[entry.rank]}</Text>
                  ) : (
                    <Text style={[styles.rankNum, { color: rankColor }]}>#{entry.rank}</Text>
                  )}
                </View>

                {/* Avatar + Name */}
                <View style={[styles.avatar, { backgroundColor: colors.primary + "20" }]}>
                  <Text style={[styles.avatarText, { color: colors.primary }]}>
                    {entry.name.charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={styles.nameCol}>
                  <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={1}>
                    {entry.name}
                  </Text>
                  <Text style={[styles.notesLabel, { color: colors.mutedForeground }]}>
                    {entry.approvedNotes} note{entry.approvedNotes !== 1 ? "s" : ""} approved
                  </Text>
                </View>

                {/* Points */}
                <View style={[styles.pointsBadge, { backgroundColor: colors.primary }]}>
                  <Text style={styles.pointsText}>{entry.points}</Text>
                  <Text style={styles.pointsLabel}>pts</Text>
                </View>
              </View>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container:   { flex: 1 },
  header: {
    flexDirection: "row", alignItems: "center",
    gap: 12, paddingHorizontal: 16, paddingBottom: 18,
  },
  backBtn:     { padding: 4 },
  headerTitle: { fontSize: 20, fontWeight: "800", color: "#fff" },
  headerSub:   { fontSize: 13, color: "rgba(255,255,255,0.75)" },
  trophyWrap:  { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  trophy:      { fontSize: 28 },
  hint: {
    flexDirection: "row", alignItems: "center", gap: 8,
    marginHorizontal: 16, marginTop: 14, marginBottom: 4,
    padding: 12, borderRadius: 12, borderWidth: 1,
  },
  hintText:    { fontSize: 12, flex: 1, lineHeight: 17 },
  list:        { padding: 16, gap: 10 },
  row: {
    flexDirection: "row", alignItems: "center",
    gap: 12, borderRadius: 14, borderWidth: 1, padding: 14,
  },
  rankWrap: {
    width: 36, height: 36, borderRadius: 10,
    alignItems: "center", justifyContent: "center",
  },
  medal:       { fontSize: 20 },
  rankNum:     { fontSize: 14, fontWeight: "800" },
  avatar: {
    width: 38, height: 38, borderRadius: 19,
    alignItems: "center", justifyContent: "center",
  },
  avatarText:  { fontSize: 16, fontWeight: "800" },
  nameCol:     { flex: 1 },
  name:        { fontSize: 15, fontWeight: "700" },
  notesLabel:  { fontSize: 12, marginTop: 1 },
  pointsBadge: {
    paddingHorizontal: 10, paddingVertical: 6,
    borderRadius: 10, alignItems: "center",
  },
  pointsText:  { color: "#fff", fontSize: 16, fontWeight: "800" },
  pointsLabel: { color: "rgba(255,255,255,0.8)", fontSize: 10, fontWeight: "600" },
});
