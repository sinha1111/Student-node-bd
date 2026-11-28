import React from "react";
import {
  FlatList,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import EmptyState from "@/components/EmptyState";
import NoteCard from "@/components/NoteCard";
import { useNotes } from "@/context/NotesContext";
import { useColors } from "@/hooks/useColors";

export default function FavoritesScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { getFavoriteNotes } = useNotes();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const favoriteNotes = getFavoriteNotes();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>Saved Notes</Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          {favoriteNotes.length} saved note{favoriteNotes.length !== 1 ? "s" : ""}
        </Text>
      </View>

      {favoriteNotes.length === 0 ? (
        <EmptyState
          icon="heart"
          title="No saved notes yet"
          subtitle="Tap the heart icon on any note to save it for offline access"
        />
      ) : (
        <FlatList
          data={favoriteNotes}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => <NoteCard note={item} />}
          contentContainerStyle={[styles.list, { paddingBottom: Platform.OS === "web" ? 16 : insets.bottom + 160 }]}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    gap: 4,
  },
  title: { fontSize: 24, fontWeight: "800" },
  subtitle: { fontSize: 14 },
  list: {
    padding: 16,
  },
});
