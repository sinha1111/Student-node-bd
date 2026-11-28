import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useEffect } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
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

function PendingNoteItem({ note, onApprove, onReject }: { note: Note; onApprove: () => void; onReject: () => void }) {
  const colors = useColors();
  return (
    <View style={[styles.noteItem, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.noteHeader}>
        <View style={[styles.classChip, { backgroundColor: colors.primary + "18" }]}>
          <Text style={[styles.classText, { color: colors.primary }]}>{note.class}</Text>
        </View>
        <View style={[styles.classChip, { backgroundColor: "#f59e0b18" }]}>
          <Text style={[styles.classText, { color: "#f59e0b" }]}>Pending</Text>
        </View>
      </View>
      <Text style={[styles.noteTitle, { color: colors.foreground }]}>{note.title}</Text>
      <Text style={[styles.noteMeta, { color: colors.mutedForeground }]}>
        {note.subject} • by {note.uploader_name} • {note.created_at}
      </Text>
      <Text style={[styles.noteDesc, { color: colors.mutedForeground }]} numberOfLines={2}>
        {note.description}
      </Text>
      <View style={styles.actions}>
        <Pressable
          style={({ pressed }) => [styles.rejectBtn, { borderColor: "#ef4444", opacity: pressed ? 0.7 : 1 }]}
          onPress={onReject}
        >
          <Feather name="x" size={16} color="#ef4444" />
          <Text style={styles.rejectText}>Reject</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.approveBtn, { backgroundColor: "#22c55e", opacity: pressed ? 0.7 : 1, flex: 1 }]}
          onPress={onApprove}
        >
          <Feather name="check" size={16} color="#fff" />
          <Text style={styles.approveText}>Approve</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function AdminScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { pendingNotes, fetchPendingNotes, approveNote, rejectNote } = useNotes();
  const [loading, setLoading] = React.useState(false);

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  useEffect(() => {
    if (user) {
      setLoading(true);
      fetchPendingNotes().finally(() => setLoading(false));
    }
  }, [user]);

  if (!user || user.role !== "admin") {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <EmptyState icon="lock" title="Admin Access Only" subtitle="You need admin privileges to access this panel" />
      </View>
    );
  }

  async function handleApprove(id: number) {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await approveNote(id);
    Alert.alert("Approved", "Note has been approved and published.");
  }

  async function handleReject(id: number) {
    Alert.alert("Reject Note", "Are you sure you want to reject this note?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Reject",
        style: "destructive",
        onPress: async () => {
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          await rejectNote(id);
        },
      },
    ]);
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, backgroundColor: colors.card, borderColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.foreground }]}>Admin Panel</Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
            {pendingNotes.length} note{pendingNotes.length !== 1 ? "s" : ""} awaiting review
          </Text>
        </View>
        <View style={[styles.adminBadge, { backgroundColor: "#fef9c3" }]}>
          <Feather name="shield" size={14} color="#ca8a04" />
          <Text style={styles.adminBadgeText}>Admin</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : pendingNotes.length === 0 ? (
        <EmptyState
          icon="check-circle"
          title="All caught up!"
          subtitle="No notes are pending review"
        />
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {pendingNotes.map((note) => (
            <PendingNoteItem
              key={note.id}
              note={note}
              onApprove={() => handleApprove(note.id)}
              onReject={() => handleReject(note.id)}
            />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  title: { fontSize: 20, fontWeight: "800" },
  subtitle: { fontSize: 13 },
  adminBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  adminBadgeText: { color: "#ca8a04", fontSize: 12, fontWeight: "700" },
  loader: { flex: 1, alignItems: "center", justifyContent: "center" },
  list: { padding: 16, gap: 14 },
  noteItem: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  noteHeader: { flexDirection: "row", gap: 8 },
  classChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  classText: { fontSize: 12, fontWeight: "700" },
  noteTitle: { fontSize: 16, fontWeight: "700" },
  noteMeta: { fontSize: 13 },
  noteDesc: { fontSize: 13, lineHeight: 18 },
  actions: { flexDirection: "row", gap: 10, marginTop: 4 },
  rejectBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  rejectText: { color: "#ef4444", fontWeight: "600", fontSize: 14 },
  approveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 10,
    paddingVertical: 10,
  },
  approveText: { color: "#fff", fontWeight: "600", fontSize: 14 },
});
