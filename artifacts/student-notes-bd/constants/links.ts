import { Linking } from "react-native";

export const PRIVACY_POLICY_URL =
  "https://app-privacy-center.blogspot.com/2026/06/student-notes-bd.html";

export function openPrivacyPolicy() {
  return Linking.openURL(PRIVACY_POLICY_URL).catch(() => {});
}

export const CONTACT_EMAIL = "sksinha994811@gmail.com";
