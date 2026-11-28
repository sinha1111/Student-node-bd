import { Feather } from "@expo/vector-icons";
import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";

export default function OfflineBanner() {
  const { isConnected, isChecking } = useNetworkStatus();
  const slideAnim = useRef(new Animated.Value(-60)).current;

  useEffect(() => {
    if (isChecking) return;
    Animated.spring(slideAnim, {
      toValue: isConnected ? -60 : 0,
      useNativeDriver: true,
      tension: 80,
      friction: 10,
    }).start();
  }, [isConnected, isChecking]);

  return (
    <Animated.View
      style={[styles.banner, { transform: [{ translateY: slideAnim }] }]}
      pointerEvents="none"
    >
      <View style={styles.inner}>
        <Feather name="wifi-off" size={16} color="#fff" />
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>ইন্টারনেট সংযোগ নেই</Text>
          <Text style={styles.sub}>Internet চালু করুন — নোট দেখতে সংযোগ প্রয়োজন</Text>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 9999,
    backgroundColor: "#dc2626",
    elevation: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  inner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  title: { color: "#fff", fontWeight: "700", fontSize: 13 },
  sub:   { color: "rgba(255,255,255,0.85)", fontSize: 11, marginTop: 1 },
});
