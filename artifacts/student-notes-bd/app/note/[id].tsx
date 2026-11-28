import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as WebBrowser from "expo-web-browser";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNotes } from "@/context/NotesContext";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";
import { confirmDestructiveAction, showMessage } from "@/utils/confirm";

const CLASS_COLORS: Record<string, string> = {
  SSC: "#3b82f6",
  HSC: "#8b5cf6",
  Admission: "#f59e0b",
};

const API_BASE = process.env.EXPO_PUBLIC_API_URL || "";

function resolvePdfUrl(fileUrl: string): string {
  const raw = fileUrl.trim();
  if (!raw) throw new Error("PDF link is missing");

  let apiOrigin = "";
  try {
    apiOrigin = new URL(API_BASE).origin;
  } catch {
    // The API base is optional in demo mode; keep valid absolute URLs usable.
  }

  try {
    const url = new URL(raw);
    if (apiOrigin && ["localhost", "127.0.0.1", "0.0.0.0", "::1"].includes(url.hostname)) {
      const publicUrl = new URL(apiOrigin);
      url.protocol = publicUrl.protocol;
      url.host = publicUrl.host;
    }
    return url.toString();
  } catch {
    if (apiOrigin && raw.startsWith("uploads/")) {
      return `${apiOrigin}/api/files/${raw.slice("uploads/".length)}`;
    }
    if (apiOrigin && raw.startsWith("/")) return `${apiOrigin}${raw}`;
    throw new Error("Invalid PDF link");
  }
}

export default function NoteDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { allApprovedNotes, pendingNotes, toggleFavorite, isFavorite, deleteNote } = useNotes();
  const { user } = useAuth();
  const [viewingPdf, setViewingPdf] = useState(false);

  const note = [...allApprovedNotes, ...pendingNotes].find((n) => n.id === Number(id));
  const fav = note ? isFavorite(note.id) : false;
  const classColor = note ? (CLASS_COLORS[note.class] || colors.primary) : colors.primary;

  useEffect(() => {
    if (note) {
      navigation.setOptions({ title: note.title });
    }
  }, [note, navigation]);

  if (!note) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Feather name="file-text" size={48} color={colors.mutedForeground} />
        <Text style={[styles.notFoundText, { color: colors.mutedForeground }]}>Note not found</Text>
      </View>
    );
  }

  async function handleFavorite() {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    toggleFavorite(note!.id);
  }

  async function handleOpenLegacyPDF() {
    try {
      const pdfUrl = resolvePdfUrl(note!.file_url);
      await WebBrowser.openBrowserAsync(pdfUrl);
    } catch {
      try {
        const pdfUrl = resolvePdfUrl(note!.file_url);
        if (await Linking.canOpenURL(pdfUrl)) {
          await Linking.openURL(pdfUrl);
          return;
        }
      } catch {
        // Show one clear message after both mobile opening options fail.
      }
      showMessage("Error", "Unable to open PDF. Please try again.");
    }
  }

  function handleDelete() {
    confirmDestructiveAction(
      "Delete post?",
      `"${note!.title}" permanently delete করবেন?`,
      async () => {
        try {
          await deleteNote(note!.id);
          router.back();
        } catch (error) {
          showMessage("Delete failed", error instanceof Error ? error.message : "আবার চেষ্টা করুন।");
        }
      },
    );
  }

  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom + 16;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ paddingBottom: bottomPad + 80 }}>
        {/* Class & subject header */}
        <View style={[styles.heroBanner, { backgroundColor: classColor + "12", borderColor: classColor + "30" }]}>
          <View style={styles.classRow}>
            <View style={[styles.classChip, { backgroundColor: classColor }]}>
              <Text style={styles.classChipText}>{note.class}</Text>
            </View>
            <View style={[styles.subjectChip, { backgroundColor: colors.secondary }]}>
              <Text style={[styles.subjectChipText, { color: colors.primary }]}>{note.subject}</Text>
            </View>
          </View>
          <Text style={[styles.noteTitle, { color: colors.foreground }]}>{note.title}</Text>
          <View style={styles.metaRow}>
            <Feather name="user" size={13} color={colors.mutedForeground} />
            <Text style={[styles.metaText, { color: colors.mutedForeground }]}>{note.uploader_name}</Text>
            <Feather name="calendar" size={13} color={colors.mutedForeground} />
            <Text style={[styles.metaText, { color: colors.mutedForeground }]}>{note.created_at}</Text>
          </View>
        </View>

        {/* Description */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Description</Text>
          <Text style={[styles.desc, { color: colors.mutedForeground }]}>{note.description}</Text>
        </View>

        {/* Note content — new notes are read directly inside the app */}
        {(note.content ?? "").trim() ? (
          <View style={styles.section}>
            <View style={styles.contentHeading}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Note Content</Text>
              <View style={[styles.readBadge, { backgroundColor: colors.secondary }]}>
                <Feather name="book-open" size={13} color={colors.primary} />
                <Text style={[styles.readBadgeText, { color: colors.primary }]}>Read here</Text>
              </View>
            </View>
            <View style={[styles.contentCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.contentText, { color: colors.foreground }]}>{note.content}</Text>
            </View>
          </View>
        ) : note.file_url ? (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Attached PDF</Text>
            <Pressable
              style={({ pressed }) => [
                styles.pdfBox,
                { backgroundColor: colors.secondary, borderColor: colors.primary + "40", opacity: pressed ? 0.85 : 1 },
              ]}
              onPress={handleOpenLegacyPDF}
            >
              <View style={[styles.pdfIconWrap, { backgroundColor: colors.primary + "15" }]}>
                <Feather name="file-text" size={36} color={colors.primary} />
              </View>
              <Text style={[styles.pdfTitle, { color: colors.foreground }]}>Older PDF Note</Text>
              <Text style={[styles.pdfSub, { color: colors.mutedForeground }]}>
                Tap here to open the attached PDF
              </Text>
              <View style={[styles.pdfOpenBtn, { backgroundColor: colors.primary }]}>
                <Feather name="external-link" size={14} color="#fff" />
                <Text style={styles.pdfOpenText}>Open PDF</Text>
              </View>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>

      {/* Bottom action bar */}
      <View
        style={[
          styles.actionBar,
          { backgroundColor: colors.card, borderColor: colors.border, paddingBottom: bottomPad },
        ]}
      >
        <TouchableOpacity
          style={[styles.favAction, { borderColor: fav ? "#ef4444" : colors.border }]}
          onPress={handleFavorite}
        >
          <Feather name="heart" size={20} color={fav ? "#ef4444" : colors.mutedForeground} />
          <Text style={[styles.favText, { color: fav ? "#ef4444" : colors.mutedForeground }]}>
            {fav ? "Saved" : "Save"}
          </Text>
        </TouchableOpacity>

        {note.file_url && (
        <Pressable
          style={({ pressed }) => [
            styles.openBtn,
            { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1, flex: 1 },
          ]}
          onPress={handleOpenLegacyPDF}
        >
          <Feather name="external-link" size={18} color="#fff" />
          <Text style={styles.openBtnText}>Open PDF</Text>
        </Pressable>
        )}
        {user && (user.id === note.uploader_id || user.role === "admin") && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Delete post"
            onPress={handleDelete}
            style={({ pressed }) => [
              styles.deleteAction,
              { borderColor: "#fecaca", backgroundColor: "#fef2f2", opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Feather name="trash-2" size={19} color="#dc2626" />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  notFoundText: { fontSize: 16 },
  heroBanner: {
    margin: 16,
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    gap: 10,
  },
  classRow: { flexDirection: "row", gap: 8 },
  classChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
  },
  classChipText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  subjectChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
  },
  subjectChipText: { fontSize: 12, fontWeight: "600" },
  noteTitle: { fontSize: 20, fontWeight: "800", lineHeight: 27 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  metaText: { fontSize: 13 },
  section: { paddingHorizontal: 16, paddingBottom: 20, gap: 10 },
  sectionTitle: { fontSize: 16, fontWeight: "700" },
  desc: { fontSize: 15, lineHeight: 22 },
  contentHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  readBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 20,
  },
  readBadgeText: { fontSize: 12, fontWeight: "700" },
  contentCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
  },
  contentText: { fontSize: 16, lineHeight: 27 },
  pdfBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 28,
    alignItems: "center",
    gap: 10,
  },
  pdfIconWrap: {
    width: 64, height: 64, borderRadius: 16,
    alignItems: "center", justifyContent: "center", marginBottom: 4,
  },
  pdfTitle: { fontSize: 16, fontWeight: "700" },
  pdfSub: { fontSize: 13, textAlign: "center" },
  pdfOpenBtn: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 20, paddingVertical: 10, borderRadius: 10, marginTop: 4,
  },
  pdfOpenText: { color: "#fff", fontSize: 14, fontWeight: "700" },
  actionBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
    flexDirection: "row",
    gap: 12,
  },
  favAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  favText: { fontSize: 14, fontWeight: "600" },
  deleteAction: {
    width: 50,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: 12,
  },
  openBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 12,
    paddingVertical: 13,
  },
  openBtnText: { color: "#fff", fontSize: 15, fontWeight: "700" },
});
