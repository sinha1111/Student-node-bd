import { Feather } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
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
import { useColors } from "@/hooks/useColors";

export default function EditProfileScreen() {
  const colors  = useColors();
  const insets  = useSafeAreaInsets();
  const { user, updateProfile, logout } = useAuth();

  const [name,        setName]        = useState(user?.name ?? "");
  const [currentPass, setCurrentPass] = useState("");
  const [newPass,     setNewPass]     = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [avatarUri,   setAvatarUri]   = useState(user?.avatarUrl ?? "");
  const [avatarFile,  setAvatarFile]  = useState<Blob | undefined>();
  const [avatarName,  setAvatarName]  = useState("profile-picture.jpg");
  const [avatarType,  setAvatarType]  = useState("image/jpeg");
  const [showPass,    setShowPass]    = useState(false);
  const [loading,     setLoading]     = useState(false);
  const [success,     setSuccess]     = useState("");
  const [error,       setError]       = useState("");

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  async function handlePickAvatar() {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setError("Gallery permission denied। Profile picture choose করতে Photos permission allow করুন।");
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (result.canceled) return;
      const asset = result.assets?.[0];
      if (!asset?.uri) {
        setError("Profile picture choose করা যায়নি। আবার চেষ্টা করুন।");
        return;
      }

      setAvatarUri(asset.uri);
      setAvatarFile(asset.file as Blob | undefined);
      setAvatarName(asset.fileName || "profile-picture.jpg");
      setAvatarType(asset.mimeType || "image/jpeg");
      setError("");
      setSuccess("");
    } catch (e: any) {
      setError(e?.message || "Profile picture choose করা যায়নি। Gallery permission check করুন।");
    }
  }

  async function handleSaveAvatar() {
    if (!avatarUri) {
      setError("আগে একটি profile picture choose করুন।");
      return;
    }
    setLoading(true); setError(""); setSuccess("");
    try {
      await updateProfile({ avatarUri, avatarFile, avatarName, avatarType });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSuccess("Profile picture updated successfully!");
    } catch (e: any) {
      setError(e?.message || "Profile picture upload হয়নি। আবার চেষ্টা করুন।");
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveName() {
    if (!name.trim()) { setError("Name cannot be empty"); return; }
    if (name.trim() === user?.name) { setError("Name is the same as current"); return; }
    setLoading(true); setError(""); setSuccess("");
    try {
      await updateProfile({ name: name.trim() });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSuccess("Name updated successfully!");
    } catch (e: any) {
      setError(e.message || "Failed to update name");
    } finally {
      setLoading(false);
    }
  }

  async function handleChangePassword() {
    if (!currentPass) { setError("Please enter your current password"); return; }
    if (!newPass)     { setError("Please enter a new password"); return; }
    if (newPass.length < 6) { setError("New password must be at least 6 characters"); return; }
    if (newPass !== confirmPass) { setError("Passwords do not match"); return; }
    setLoading(true); setError(""); setSuccess("");
    try {
      await updateProfile({ currentPassword: currentPass, newPassword: newPass });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSuccess("Password changed successfully!");
      setCurrentPass(""); setNewPass(""); setConfirmPass("");
    } catch (e: any) {
      setError(e.message || "Failed to change password");
    } finally {
      setLoading(false);
    }
  }

  function handleDeleteAccount() {
    // Navigate to the dedicated delete-data screen which handles
    // password verification + server-side deletion properly
    router.push("/delete-data");
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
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
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Edit Profile</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Avatar */}
        <View style={[styles.avatarSection, { backgroundColor: colors.primary }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Choose profile picture"
            onPress={handlePickAvatar}
            style={({ pressed }) => [styles.avatar, { opacity: pressed ? 0.8 : 1 }]}
          >
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarText}>{user?.name.charAt(0).toUpperCase() ?? "?"}</Text>
            )}
            <View style={styles.cameraBadge}>
              <Feather name="camera" size={13} color="#fff" />
            </View>
          </Pressable>
          <Text style={styles.avatarName}>{user?.name}</Text>
          <Text style={styles.avatarEmail}>{user?.email}</Text>
          <Pressable
            style={({ pressed }) => [
              styles.avatarButton,
              { backgroundColor: "#fff", opacity: pressed || loading ? 0.8 : 1 },
            ]}
            onPress={avatarUri ? handleSaveAvatar : handlePickAvatar}
            disabled={loading}
          >
            {loading ? <ActivityIndicator color={colors.primary} size="small" /> : (
              <>
                <Feather name={avatarUri ? "upload-cloud" : "image"} size={15} color={colors.primary} />
                <Text style={[styles.avatarButtonText, { color: colors.primary }]}>
                  {avatarUri ? "Save Profile Picture" : "Choose Profile Picture"}
                </Text>
              </>
            )}
          </Pressable>
        </View>

        {/* Feedback */}
        {success ? (
          <View style={[styles.feedbackBox, { backgroundColor: "#f0fdf4", borderColor: "#bbf7d0" }]}>
            <Feather name="check-circle" size={14} color="#22c55e" />
            <Text style={styles.successText}>{success}</Text>
          </View>
        ) : null}
        {error ? (
          <View style={[styles.feedbackBox, { backgroundColor: "#fef2f2", borderColor: "#fecaca" }]}>
            <Feather name="alert-circle" size={14} color="#ef4444" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {/* ── Change Name ── */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.foreground }]}>Change Name</Text>
          <View style={[styles.inputWrap, { borderColor: colors.input, backgroundColor: colors.muted }]}>
            <Feather name="user" size={16} color={colors.mutedForeground} />
            <TextInput
              style={[styles.input, { color: colors.foreground }]}
              value={name}
              onChangeText={setName}
              placeholder="Your full name"
              placeholderTextColor={colors.mutedForeground}
              autoCapitalize="words"
            />
          </View>
          <Pressable
            style={({ pressed }) => [
              styles.btn, { backgroundColor: colors.primary, opacity: pressed || loading ? 0.85 : 1 },
            ]}
            onPress={handleSaveName}
            disabled={loading}
          >
            {loading ? <ActivityIndicator color="#fff" size="small" /> : (
              <Text style={styles.btnText}>Save Name</Text>
            )}
          </Pressable>
        </View>

        {/* ── Change Password ── */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.foreground }]}>Change Password</Text>

          <View style={[styles.inputWrap, { borderColor: colors.input, backgroundColor: colors.muted }]}>
            <Feather name="lock" size={16} color={colors.mutedForeground} />
            <TextInput
              style={[styles.input, { color: colors.foreground }]}
              value={currentPass}
              onChangeText={setCurrentPass}
              placeholder="Current password"
              placeholderTextColor={colors.mutedForeground}
              secureTextEntry={!showPass}
            />
            <TouchableOpacity onPress={() => setShowPass(!showPass)}>
              <Feather name={showPass ? "eye-off" : "eye"} size={16} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>

          <View style={[styles.inputWrap, { borderColor: colors.input, backgroundColor: colors.muted }]}>
            <Feather name="lock" size={16} color={colors.mutedForeground} />
            <TextInput
              style={[styles.input, { color: colors.foreground }]}
              value={newPass}
              onChangeText={setNewPass}
              placeholder="New password (min 6 chars)"
              placeholderTextColor={colors.mutedForeground}
              secureTextEntry={!showPass}
            />
          </View>

          <View style={[styles.inputWrap, { borderColor: colors.input, backgroundColor: colors.muted }]}>
            <Feather name="check-circle" size={16} color={colors.mutedForeground} />
            <TextInput
              style={[styles.input, { color: colors.foreground }]}
              value={confirmPass}
              onChangeText={setConfirmPass}
              placeholder="Confirm new password"
              placeholderTextColor={colors.mutedForeground}
              secureTextEntry={!showPass}
            />
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.btn, { backgroundColor: colors.accent, opacity: pressed || loading ? 0.85 : 1 },
            ]}
            onPress={handleChangePassword}
            disabled={loading}
          >
            {loading ? <ActivityIndicator color="#fff" size="small" /> : (
              <Text style={styles.btnText}>Change Password</Text>
            )}
          </Pressable>
        </View>

        {/* ── Danger Zone ── */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: "#fecaca" }]}>
          <Text style={[styles.cardTitle, { color: "#dc2626" }]}>Danger Zone</Text>
          <Text style={[styles.dangerDesc, { color: colors.mutedForeground }]}>
            Deleting your account will permanently remove all your data, uploaded notes, and points. This action cannot be reversed.
          </Text>
          <Pressable
            style={({ pressed }) => [
              styles.btn,
              { backgroundColor: "#fef2f2", borderWidth: 1, borderColor: "#fecaca", opacity: pressed ? 0.85 : 1 },
            ]}
            onPress={handleDeleteAccount}
          >
            <Feather name="trash-2" size={16} color="#dc2626" />
            <Text style={[styles.btnText, { color: "#dc2626" }]}>Delete Account</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row", alignItems: "center",
    gap: 14, paddingHorizontal: 16, paddingBottom: 16, borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 20, fontWeight: "800" },
  content:     { gap: 16, paddingBottom: 40 },
  avatarSection: {
    alignItems: "center", paddingVertical: 28, paddingHorizontal: 16, gap: 6,
  },
  avatar: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: "rgba(255,255,255,0.25)",
    alignItems: "center", justifyContent: "center", marginBottom: 4,
    overflow: "visible",
  },
  avatarImage: { width: 72, height: 72, borderRadius: 36 },
  cameraBadge: {
    position: "absolute", right: -2, bottom: -2,
    width: 25, height: 25, borderRadius: 13,
    alignItems: "center", justifyContent: "center",
    backgroundColor: "#0f172a", borderWidth: 2, borderColor: "#fff",
  },
  avatarText:  { fontSize: 28, fontWeight: "800", color: "#fff" },
  avatarName:  { fontSize: 18, fontWeight: "800", color: "#fff" },
  avatarEmail: { fontSize: 13, color: "rgba(255,255,255,0.8)" },
  avatarButton: {
    flexDirection: "row", alignItems: "center", gap: 7,
    borderRadius: 10, paddingHorizontal: 13, paddingVertical: 9, marginTop: 6,
  },
  avatarButtonText: { fontSize: 13, fontWeight: "700" },
  feedbackBox: {
    flexDirection: "row", alignItems: "center", gap: 8,
    marginHorizontal: 16, padding: 12, borderRadius: 10, borderWidth: 1,
  },
  successText: { color: "#16a34a", fontSize: 13, flex: 1 },
  errorText:   { color: "#ef4444", fontSize: 13, flex: 1 },
  card: {
    marginHorizontal: 16, borderRadius: 14,
    borderWidth: 1, padding: 18, gap: 12,
  },
  cardTitle: { fontSize: 16, fontWeight: "700" },
  inputWrap: {
    flexDirection: "row", alignItems: "center",
    borderWidth: 1, borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 12, gap: 10,
  },
  input:      { flex: 1, fontSize: 15, padding: 0 },
  btn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, borderRadius: 12, paddingVertical: 13,
  },
  btnText:    { fontSize: 15, fontWeight: "700", color: "#fff" },
  dangerDesc: { fontSize: 13, lineHeight: 19 },
});
