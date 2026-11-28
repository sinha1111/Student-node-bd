import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ClassFilter from "@/components/ClassFilter";
import EmptyState from "@/components/EmptyState";
import NoteCard from "@/components/NoteCard";
import SearchBar from "@/components/SearchBar";
import SubjectFilter from "@/components/SubjectFilter";
import { useAuth } from "@/context/AuthContext";
import { useNotes } from "@/context/NotesContext";
import { useDebounce } from "@/hooks/useDebounce";
import { useColors } from "@/hooks/useColors";

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { notes, isLoading, isLoadingMore, hasMore, totalCount, error, fetchNotes, loadMoreNotes } = useNotes();
  const { user } = useAuth();

  const [search, setSearch] = useState("");
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  // Debounce the search input — fires only after user stops typing for 400 ms
  const debouncedSearch = useDebounce(search, 400);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom + 140;

  // Re-fetch from page 1 whenever any filter changes (including debounced search)
  useEffect(() => {
    fetchNotes({
      class:   selectedClass   || undefined,
      subject: selectedSubject || undefined,
      search:  debouncedSearch || undefined,
    });
  }, [debouncedSearch, selectedClass, selectedSubject]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchNotes({
      class:   selectedClass   || undefined,
      subject: selectedSubject || undefined,
      search:  debouncedSearch || undefined,
    });
    setRefreshing(false);
  }, [selectedClass, selectedSubject, debouncedSearch]);

  // Triggered when the user scrolls within 10% of the bottom
  const onEndReached = useCallback(() => {
    if (!isLoadingMore && hasMore) loadMoreNotes();
  }, [isLoadingMore, hasMore, loadMoreNotes]);

  // ── Footer: pagination indicator ──────────────────────────────────────────
  const ListFooter = () => {
    if (isLoadingMore) {
      return (
        <View style={styles.footer}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={[styles.footerText, { color: colors.mutedForeground }]}>Loading more...</Text>
        </View>
      );
    }
    if (!hasMore && notes.length > 0) {
      return (
        <View style={styles.footer}>
          <View style={[styles.footerDivider, { backgroundColor: colors.border }]} />
          <Text style={[styles.footerText, { color: colors.mutedForeground }]}>All {totalCount} notes loaded</Text>
          <View style={[styles.footerDivider, { backgroundColor: colors.border }]} />
        </View>
      );
    }
    return null;
  };

  // ── Clear all filters ─────────────────────────────────────────────────────
  function clearFilters() {
    setSearch("");
    setSelectedClass("");
    setSelectedSubject("");
  }

  const hasActiveFilter = !!(search || selectedClass || selectedSubject);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* ── Sticky header ──────────────────────────────────────────────────── */}
      <View
        style={[
          styles.header,
          { paddingTop: topPad + 12, backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        {/* App title row */}
        <View style={styles.headerTop}>
          <View>
            <Text style={[styles.greeting, { color: colors.mutedForeground }]}>
              {user ? `Hello, ${user.name.split(" ")[0]}` : "Welcome"}
            </Text>
            <Text style={[styles.appTitle, { color: colors.foreground }]}>Student Notes BD</Text>
          </View>
          <View style={styles.headerActions}>
            {user?.role === "admin" && (
              <TouchableOpacity
                style={[styles.iconBtn, { backgroundColor: "#fef3c7" }]}
                onPress={() => router.push("/admin")}
              >
                <Feather name="shield" size={18} color="#d97706" />
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.iconBtn, { backgroundColor: colors.secondary }]}
              onPress={() => router.push(user ? "/profile" : "/login")}
            >
              <Feather name={user ? "user" : "log-in"} size={18} color={colors.primary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Search bar */}
        <SearchBar value={search} onChangeText={setSearch} placeholder="Search by title, subject..." />

        {/* Class pills */}
        <ClassFilter
          selected={selectedClass}
          onSelect={(cls) => {
            setSelectedClass(cls);
            setSelectedSubject(""); // reset subject when class changes
          }}
        />

        {/* Subject pills */}
        <SubjectFilter
          selectedClass={selectedClass}
          selectedSubject={selectedSubject}
          onSelect={setSelectedSubject}
        />

        {/* Active filter summary row */}
        {hasActiveFilter && (
          <View style={styles.filterSummary}>
            <View style={styles.filterTags}>
              {selectedClass ? (
                <View style={[styles.filterTag, { backgroundColor: colors.primary + "18" }]}>
                  <Text style={[styles.filterTagText, { color: colors.primary }]}>{selectedClass}</Text>
                </View>
              ) : null}
              {selectedSubject ? (
                <View style={[styles.filterTag, { backgroundColor: colors.accent + "18" }]}>
                  <Text style={[styles.filterTagText, { color: colors.accent }]}>{selectedSubject}</Text>
                </View>
              ) : null}
              {debouncedSearch ? (
                <View style={[styles.filterTag, { backgroundColor: colors.muted }]}>
                  <Feather name="search" size={11} color={colors.mutedForeground} />
                  <Text style={[styles.filterTagText, { color: colors.mutedForeground }]}>
                    "{debouncedSearch}"
                  </Text>
                </View>
              ) : null}
            </View>
            <TouchableOpacity onPress={clearFilters} style={styles.clearBtn}>
              <Feather name="x" size={13} color={colors.mutedForeground} />
              <Text style={[styles.clearText, { color: colors.mutedForeground }]}>Clear</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* ── Content ────────────────────────────────────────────────────────── */}
      {isLoading && !refreshing ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>Loading notes...</Text>
        </View>
      ) : error ? (
        <EmptyState
          icon="wifi-off"
          title="Couldn't load notes"
          subtitle={error}
          actionLabel="Try again"
          onAction={() => fetchNotes({})}
        />
      ) : notes.length === 0 ? (
        <EmptyState
          icon={hasActiveFilter ? "search" : "book-open"}
          title={hasActiveFilter ? "No notes found" : "No notes yet"}
          subtitle={
            hasActiveFilter
              ? "No notes match your current filters. Try adjusting or clearing them."
              : "Be the first to upload a note! Tap the Upload tab to share your study materials."
          }
          actionLabel={hasActiveFilter ? "Clear filters" : "Upload a note"}
          onAction={hasActiveFilter ? clearFilters : () => router.push("/(tabs)/upload")}
        />
      ) : (
        <FlatList
          data={notes}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => <NoteCard note={item} />}
          contentContainerStyle={[styles.list, { paddingBottom: bottomPad + 80 }]}
          showsVerticalScrollIndicator={false}
          onEndReached={onEndReached}
          onEndReachedThreshold={0.15}
          ListFooterComponent={<ListFooter />}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListHeaderComponent={
            <View style={styles.listHeader}>
              <Text style={[styles.countText, { color: colors.mutedForeground }]}>
                {hasActiveFilter
                  ? `${totalCount} result${totalCount !== 1 ? "s" : ""} found`
                  : `${totalCount} note${totalCount !== 1 ? "s" : ""} available`}
              </Text>
              {hasMore && (
                <Text style={[styles.pageHint, { color: colors.mutedForeground }]}>
                  Scroll for more
                </Text>
              )}
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  greeting: { fontSize: 13, fontWeight: "500" },
  appTitle: { fontSize: 22, fontWeight: "800", letterSpacing: -0.5 },
  headerActions: { flexDirection: "row", gap: 8, paddingTop: 4 },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  filterSummary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  filterTags: { flexDirection: "row", gap: 6, flex: 1, flexWrap: "wrap" },
  filterTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  filterTagText: { fontSize: 12, fontWeight: "600" },
  clearBtn: { flexDirection: "row", alignItems: "center", gap: 4, padding: 4 },
  clearText: { fontSize: 12, fontWeight: "600" },
  loader: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  loadingText: { fontSize: 14 },
  list: { padding: 16, paddingTop: 8 },
  listHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  countText: { fontSize: 13, fontWeight: "600" },
  pageHint: { fontSize: 12 },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 16,
  },
  footerDivider: { flex: 1, height: 1 },
  footerText: { fontSize: 13, fontWeight: "500" },
});
