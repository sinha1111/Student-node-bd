import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";
import { useNotes } from "@/context/NotesContext";
import { useColors } from "@/hooks/useColors";

const CLASSES = ["SSC", "HSC", "Admission"];
const SUBJECTS = ["Math", "Physics", "Chemistry", "Biology", "English", "ICT", "Bangladesh Studies", "General Knowledge"];

export default function UploadScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { uploadNote } = useNotes();

  const [title, setTitle] = useState("");
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [description, setDescription] = useState("");
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  // The tab bar is absolutely positioned, so the scroll content needs its
  // own clearance. Keep the helper text above it on both web and native.
  const bottomPad = Platform.OS === "web" ? 128 : insets.bottom + 240;

  async function handleUpload() {
    if (!user) {
      Alert.alert("Login Required", "Please log in to upload notes", [
        { text: "Cancel", style: "cancel" },
        { text: "Login", onPress: () => router.push("/login") },
      ]);
      return;
    }
    if (!title.trim()) return Alert.alert("তথ্য পূরণ করুন", "Note title লিখুন।");
    if (!selectedClass) return Alert.alert("তথ্য পূরণ করুন", "একটি class নির্বাচন করুন।");
    if (!selectedSubject) return Alert.alert("তথ্য পূরণ করুন", "একটি subject নির্বাচন করুন।");
    if (!description.trim()) return Alert.alert("তথ্য পূরণ করুন", "Note-এর সংক্ষিপ্ত description লিখুন।");
    if (content.trim().length < 10) return Alert.alert("তথ্য পূরণ করুন", "Note content-এ কমপক্ষে ১০টি অক্ষর লিখুন।");

    setLoading(true);
    try {
      await uploadNote(
        {
          title: title.trim(),
          class: selectedClass,
          subject: selectedSubject,
          description: description.trim(),
          content: content.trim(),
        },
        user.name,
        user.id
      );
      setSuccess(true);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setTimeout(() => {
        setTitle(""); setSelectedClass(""); setSelectedSubject(""); setDescription(""); setContent(""); setSuccess(false);
        // Return to home so user sees their new note live
        router.replace("/(tabs)");
      }, 2000);
    } catch (err: any) {
      Alert.alert("Upload Failed", err.message || "Please try again");
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>Write a Note</Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          লিখুন, publish করুন, সবার সাথে share করুন
        </Text>
      </View>

      <ScrollView contentContainerStyle={[styles.form, { paddingBottom: bottomPad + 20 }]} keyboardShouldPersistTaps="handled">
        {success && (
          <View style={[styles.successBox, { backgroundColor: "#f0fdf4", borderColor: "#bbf7d0" }]}>
            <Feather name="check-circle" size={18} color="#22c55e" />
            <Text style={styles.successText}>🎉 Note published! সবাই এখন দেখতে পাবে।</Text>
          </View>
        )}

        {!user && (
          <Pressable
            style={[styles.loginPrompt, { backgroundColor: colors.secondary, borderColor: colors.primary + "30" }]}
            onPress={() => router.push("/login")}
          >
            <Feather name="log-in" size={18} color={colors.primary} />
            <Text style={[styles.loginPromptText, { color: colors.primary }]}>
              Sign in to upload notes
            </Text>
            <Feather name="chevron-right" size={16} color={colors.primary} />
          </Pressable>
        )}

        {/* Title */}
        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.foreground }]}>Note Title *</Text>
          <View style={[styles.inputWrap, { borderColor: colors.input, backgroundColor: colors.muted }]}>
            <TextInput
              style={[styles.input, { color: colors.foreground }]}
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Physics Chapter 2 - Force"
              placeholderTextColor={colors.mutedForeground}
            />
          </View>
        </View>

        {/* Class */}
        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.foreground }]}>Class *</Text>
          <View style={styles.chips}>
            {CLASSES.map((cls) => (
              <TouchableOpacity
                key={cls}
                style={[
                  styles.chip,
                  {
                    backgroundColor: selectedClass === cls ? colors.primary : colors.muted,
                    borderColor: selectedClass === cls ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => setSelectedClass(cls)}
              >
                <Text style={[styles.chipText, { color: selectedClass === cls ? "#fff" : colors.foreground }]}>
                  {cls}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Subject */}
        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.foreground }]}>Subject *</Text>
          <View style={styles.subjectGrid}>
            {SUBJECTS.map((subj) => (
              <TouchableOpacity
                key={subj}
                style={[
                  styles.subjectChip,
                  {
                    backgroundColor: selectedSubject === subj ? colors.accent : colors.muted,
                    borderColor: selectedSubject === subj ? colors.accent : colors.border,
                  },
                ]}
                onPress={() => setSelectedSubject(subj)}
              >
                <Text style={[styles.subjectText, { color: selectedSubject === subj ? "#fff" : colors.foreground }]}>
                  {subj}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Description */}
        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.foreground }]}>Description *</Text>
          <View style={[styles.inputWrap, { borderColor: colors.input, backgroundColor: colors.muted, alignItems: "flex-start" }]}>
            <TextInput
              style={[styles.input, styles.textArea, { color: colors.foreground }]}
              value={description}
              onChangeText={setDescription}
              placeholder="Briefly describe what this note covers..."
              placeholderTextColor={colors.mutedForeground}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
          </View>
        </View>

        {/* Note content */}
        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.foreground }]}>Write Your Note *</Text>
          <View style={[styles.inputWrap, styles.contentWrap, { borderColor: colors.input, backgroundColor: colors.muted }]}>
            <TextInput
              style={[styles.input, styles.contentInput, { color: colors.foreground }]}
              value={content}
              onChangeText={setContent}
              placeholder="এখানে আপনার সম্পূর্ণ note লিখুন..."
              placeholderTextColor={colors.mutedForeground}
              multiline
              textAlignVertical="top"
              maxLength={50000}
            />
          </View>
          <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
            PDF লাগবে না—এই note সবাই app-এর ভেতরেই সরাসরি পড়তে পারবে।
          </Text>
        </View>

        {/* Submit */}
        <Pressable
          style={({ pressed }) => [
            styles.submitBtn,
            { backgroundColor: colors.primary, opacity: pressed || loading || !user ? 0.7 : 1 },
          ]}
          onPress={handleUpload}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Feather name="edit-3" size={18} color="#fff" />
              <Text style={styles.submitText}>Publish Note</Text>
            </>
          )}
        </Pressable>

        <View style={[styles.noteBox, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
          <Feather name="info" size={16} color={colors.primary} />
          <Text style={[styles.note, { color: colors.mutedForeground }]}>
            Note publish হলে সব শিক্ষার্থী সাথে সাথে app-এর ভেতরেই পড়তে পারবে। ⭐ +10 points পাবেন।
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 16, paddingBottom: 16, borderBottomWidth: 1, gap: 4 },
  title: { fontSize: 24, fontWeight: "800" },
  subtitle: { fontSize: 14 },
  form: { padding: 16, gap: 20 },
  successBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  successText: { color: "#16a34a", fontSize: 14, flex: 1 },
  loginPrompt: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  loginPromptText: { flex: 1, fontWeight: "600", fontSize: 14 },
  field: { gap: 8 },
  label: { fontSize: 14, fontWeight: "600" },
  inputWrap: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  input: { flex: 1, fontSize: 15, padding: 0 },
  textArea: { minHeight: 90 },
  chips: { flexDirection: "row", gap: 10 },
  chip: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 24, borderWidth: 1 },
  chipText: { fontSize: 14, fontWeight: "600" },
  subjectGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  subjectChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  subjectText: { fontSize: 13, fontWeight: "500" },
  contentWrap: { paddingVertical: 14 },
  contentInput: { minHeight: 240, lineHeight: 22 },
  helperText: { fontSize: 12, lineHeight: 17 },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderRadius: 14,
    paddingVertical: 16,
    marginTop: 4,
  },
  submitText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  noteBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginTop: -4,
  },
  note: { flex: 1, fontSize: 13, lineHeight: 18 },
});
