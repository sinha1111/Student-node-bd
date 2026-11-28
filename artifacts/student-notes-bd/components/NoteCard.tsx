import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useNotes, type Note } from "@/context/NotesContext";
import { useColors } from "@/hooks/useColors";

interface NoteCardProps {
  note: Note;
}

const CLASS_COLORS: Record<string, string> = {
  SSC: "#3b82f6",
  HSC: "#8b5cf6",
  Admission: "#f59e0b",
};

const SUBJECT_ICONS: Record<string, keyof typeof Feather.glyphMap> = {
  Math: "grid",
  Physics: "zap",
  Chemistry: "droplet",
  Biology: "heart",
  English: "book-open",
  ICT: "monitor",
  "General Knowledge": "globe",
  "Bangladesh Studies": "flag",
};

/** Returns "2 days ago", "Today", etc. from a YYYY-MM-DD or ISO string */
function timeAgo(dateStr: string): string {
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return dateStr;
  const now  = new Date();
  const diff = Math.floor((now.getTime() - date.getTime()) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  if (diff < 7)  return `${diff} days ago`;
  if (diff < 30) return `${Math.floor(diff / 7)} wk ago`;
  if (diff < 365) return `${Math.floor(diff / 30)} mo ago`;
  return `${Math.floor(diff / 365)} yr ago`;
}

export default function NoteCard({ note }: NoteCardProps) {
  const colors     = useColors();
  const { toggleFavorite, isFavorite } = useNotes();
  const fav        = isFavorite(note.id);
  const classColor = CLASS_COLORS[note.class] || colors.primary;
  const icon       = SUBJECT_ICONS[note.subject] ?? "file-text";

  async function handleFavorite() {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    toggleFavorite(note.id);
  }

  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.93 : 1 },
      ]}
      onPress={() => router.push({ pathname: "/note/[id]", params: { id: note.id } })}
    >
      {/* Top row: subject icon  +  class chip  +  heart */}
      <View style={styles.cardHeader}>
        <View style={[styles.iconWrap, { backgroundColor: classColor + "18" }]}>
          <Feather name={icon} size={20} color={classColor} />
        </View>
        <View style={styles.badges}>
          <View style={[styles.badge, { backgroundColor: classColor + "18" }]}>
            <Text style={[styles.badgeText, { color: classColor }]}>{note.class}</Text>
          </View>
          <TouchableOpacity onPress={handleFavorite} hitSlop={8} style={styles.favBtn}>
            <Feather name="heart" size={18} color={fav ? "#ef4444" : colors.mutedForeground} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Title */}
      <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={2}>
        {note.title}
      </Text>

      {/* Description */}
      <Text style={[styles.desc, { color: colors.mutedForeground }]} numberOfLines={2}>
        {note.description}
      </Text>

      {/* Footer: subject chip  +  uploader  +  date */}
      <View style={styles.footer}>
        <View style={[styles.subjectChip, { backgroundColor: colors.secondary }]}>
          <Text style={[styles.subjectText, { color: colors.primary }]}>{note.subject}</Text>
        </View>
        <View style={styles.meta}>
          <Feather name="user" size={11} color={colors.mutedForeground} />
          <Text style={[styles.metaText, { color: colors.mutedForeground }]} numberOfLines={1}>
            {note.uploader_name}
          </Text>
          <Text style={[styles.dot, { color: colors.mutedForeground }]}>·</Text>
          <Feather name="clock" size={11} color={colors.mutedForeground} />
          <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
            {timeAgo(note.created_at)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
    gap: 8,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  iconWrap: {
    width: 38, height: 38, borderRadius: 10,
    alignItems: "center", justifyContent: "center",
  },
  badges: { flexDirection: "row", alignItems: "center", gap: 8 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  badgeText: { fontSize: 12, fontWeight: "600" },
  favBtn: { padding: 4 },
  title: { fontSize: 15, fontWeight: "700", lineHeight: 21 },
  desc:  { fontSize: 13, lineHeight: 18 },
  footer: {
    flexDirection: "row", alignItems: "center",
    justifyContent: "space-between", marginTop: 4,
  },
  subjectChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  subjectText: { fontSize: 12, fontWeight: "600" },
  meta: {
    flexDirection: "row", alignItems: "center",
    gap: 3, flex: 1, justifyContent: "flex-end",
  },
  metaText: { fontSize: 11, maxWidth: 80 },
  dot:      { fontSize: 11 },
});
