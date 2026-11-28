import { router } from "expo-router";
import React, { useEffect } from "react";
import { View } from "react-native";
import { openPrivacyPolicy } from "@/constants/links";

// The privacy policy lives online; this route just opens it and returns.
export default function PrivacyPolicyScreen() {
  useEffect(() => {
    openPrivacyPolicy().finally(() => {
      if (router.canGoBack()) router.back();
      else router.replace("/login");
    });
  }, []);
  return <View />;
}
