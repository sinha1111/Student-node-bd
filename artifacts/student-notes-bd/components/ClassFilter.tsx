import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useColors } from "@/hooks/useColors";

const CLASSES = ["All", "SSC", "HSC", "Admission"];

interface ClassFilterProps {
  selected: string;
  onSelect: (cls: string) => void;
}

export default function ClassFilter({ selected, onSelect }: ClassFilterProps) {
  const colors = useColors();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.container}>
      {CLASSES.map((cls) => {
        const isActive = selected === cls || (selected === "" && cls === "All");
        return (
          <TouchableOpacity
            key={cls}
            style={[
              styles.chip,
              {
                backgroundColor: isActive ? colors.primary : colors.card,
                borderColor: isActive ? colors.primary : colors.border,
              },
            ]}
            onPress={() => onSelect(cls === "All" ? "" : cls)}
          >
            <Text style={[styles.chipText, { color: isActive ? colors.primaryForeground : colors.foreground }]}>
              {cls}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 4,
    gap: 8,
    flexDirection: "row",
  },
  chip: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 24,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 14,
    fontWeight: "600",
  },
});
