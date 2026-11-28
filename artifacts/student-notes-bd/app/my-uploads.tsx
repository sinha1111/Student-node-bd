import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import EmptyState from "@/components/EmptyState";
import { useAuth } from "@/context/AuthContext";
import { useNotes, type Note } from "@/context/NotesContext";
import { useColors } from "@/hooks/useColors";
import { confirmDestructiveAction, showMessage } from "@/utils/confirm";

const STATUS_CONFIG = {
  pending:  { label: "Pending",  color: "#f59e0b", bg: "#fef3c7", icon: "clock"       as const },
  approved: { label: "Approved", color: "#16a34a", bg: "#f0fdf4", icon: "check-circle" as const },
  rejected: { label: "Rejected", color: "#dc2626", bg: "#fef2f2", icon: "x-circle"     as const },
};

function UploadItem({ note, onDelete }: { note: Note; onDelete: (note: Note) => void }) {
  const colors = useColors();
  const cfg    = STATUS_CONFIG[note.status];

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      {/* Status badge */}
      <View style={styles.cardTopRow}>
        <View style={[styles.statusBadge, { backgroundColor: cfg.bg }]}>
          <Feather name={cfg.icon} size={12} color={cfg.color} />
          <Text style={[styles.statusText, { color: cfg.color }]}>{cfg.label}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Delete ${note.title}`}
          hitSlop={8}
          onPress={() => onDelete(note)}
          style={({ pressed }) => [styles.deleteBtn, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Feather name="trash-2" size={16} color="#dc2626" />
        </Pressable>
      </View>

      <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={2}>
        {note.title}
      </Text>

      <View style={styles.metaRow}>
        <View style={[styles.chip, { backgroundColor: colors.secondary }]}>
          <Text style={[styles.chipText, { color: colors.primary }]}>{note.class}</Text>
        </View>
        <View style={[styles.chip, { backgroundColor: colors.muted }]}>
          <Text style={[styles.chipText, { color: colors.foreground }]}>{note.subject}</Text>
        </View>
        <Text style={[styles.date, { color: colors.mutedForeground }]}>{note.created_at}</Text>
      </View>

      {note.status === "rejected" && (
        <View style={[styles.rejectedNote, { backgroundColor: "#fef2f2", borderColor: "#fecaca" }]}>
          <Feather name="alert-circle" size={12} color="#dc2626" />
          <Text style={styles.rejectedText}>
            This note was rejected. You can upload an improved version.
          </Text>
        </View>
      )}

      {note.status === "approved" && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open ${note.title}`}
          onPress={() => router.push({ pathname: "/note/[id]", params: { id: note.id } })}
          style={({ pressed }) => [styles.openRow, { opacity: pressed ? 0.65 : 1 }]}
        >
          <Text style={[styles.openHint, { color: colors.mutedForeground }]}>Tap to view</Text>
          <Feather name="arrow-right" size={14} color={colors.mutedForeground} />
        </Pressable>
      )}
    </View>
  );
}

export default function MyUploadsScreen() {
  const colors   = useColors();
  const insets   = useSafeAreaInsets();
  const { user } = useAuth();
  const { getUserUploads, deleteNote } = useNotes();

  const topPad  = Platform.OS === "web" ? 67 : insets.top;
  const uploads = user ? getUserUploads(user.id) : [];

  const approved = uploads.filter((n) => n.status === "approved").length;
  const pending  = uploads.filter((n) => n.status === "pending").length;
  const rejected = uploads.filter((n) => n.status === "rejected").length;

  function handleDelete(note: Note) {
    confirmDestructiveAction(
      "Delete note?",
      `"${note.title}" permanently delete করবেন?`,
      async () => {
        try {
          await deleteNote(note.id);
        } catch (error) {
          showMessage("Delete failed", error instanceof Error ? error.message : "আবার চেষ্টা করুন।");
        }
      },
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
        <TouchableOpacity onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>My Uploads</Text>
          <Text style={[styles.headerSub, { color: colors.mutedForeground }]}>
            {uploads.length} note{uploads.length !== 1 ? "s" : ""} submitted
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.uploadBtn, { backgroundColor: colors.primary }]}
          onPress={() => router.push("/(tabs)/upload")}
        >
          <Feather name="plus" size={16} color="#fff" />
          <Text style={styles.uploadBtnText}>Upload</Text>
        </TouchableOpacity>
      </View>

      {/* Stats row */}
      {uploads.length > 0 && (
        <View style={[styles.statsRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.stat}>
            <Text style={[styles.statNum, { color: "#16a34a" }]}>{approved}</Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Approved</Text>
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <View style={styles.stat}>
            <Text style={[styles.statNum, { color: "#f59e0b" }]}>{pending}</Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Pending</Text>
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <View style={styles.stat}>
            <Text style={[styles.statNum, { color: "#dc2626" }]}>{rejected}</Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Rejected</Text>
          </View>
        </View>
      )}

      {!user ? (
        <EmptyState icon="lock" title="Sign in required" subtitle="Please sign in to see your uploads" />
      ) : uploads.length === 0 ? (
        <EmptyState
          icon="upload"
          title="No uploads yet"
          subtitle="Share your notes with fellow students!"
          actionLabel="Upload a Note"
          onAction={() => router.push("/(tabs)/upload")}
        />
      ) : (
        <FlatList
          data={uploads}
          keyExtractor={(item) => String(item.id)}
           renderItem={({ item }) => <UploadItem note={item} onDelete={handleDelete} />}
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 100 }]}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row", alignItems: "center",
    gap: 12, paddingHorizontal: 16, paddingBottom: 16, borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 20, fontWeight: "800" },
  headerSub:   { fontSize: 13 },
  uploadBtn: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10,
  },
  uploadBtnText: { color: "#fff", fontSize: 13, fontWeight: "700" },
  statsRow: {
    flexDirection: "row", margin: 16, borderRadius: 14,
    borderWidth: 1, padding: 16,
  },
  stat:      { flex: 1, alignItems: "center", gap: 2 },
  statNum:   { fontSize: 20, fontWeight: "800" },
  statLabel: { fontSize: 12 },
  divider:   { width: 1, marginHorizontal: 8 },
  list:      { padding: 16, gap: 12 },
  card: {
    borderRadius: 14, borderWidth: 1, padding: 16, gap: 10,
  },
  cardTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  deleteBtn: { padding: 4 },
  statusBadge: {
    flexDirection: "row", alignItems: "center", gap: 5,
    alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 20,
  },
  statusText: { fontSize: 12, fontWeight: "700" },
  title:      { fontSize: 15, fontWeight: "700", lineHeight: 20 },
  metaRow:    { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 16 },
  chipText:   { fontSize: 12, fontWeight: "600" },
  date:       { fontSize: 12, marginLeft: "auto" },
  rejectedNote: {
    flexDirection: "row", alignItems: "flex-start", gap: 6,
    padding: 10, borderRadius: 8, borderWidth: 1,
  },
  rejectedText: { color: "#dc2626", fontSize: 12, flex: 1, lineHeight: 17 },
  openRow: { flexDirection: "row", alignItems: "center", gap: 4, justifyContent: "flex-end" },
  openHint: { fontSize: 12 },
});
