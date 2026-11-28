import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity } from "react-native";
import { useColors } from "@/hooks/useColors";

const SUBJECTS_BY_CLASS: Record<string, string[]> = {
  "": ["Math", "Physics", "Chemistry", "Biology", "English", "ICT", "Bangladesh Studies", "General Knowledge"],
  SSC: ["Math", "Physics", "Chemistry", "Biology", "English", "ICT", "Bangladesh Studies"],
  HSC: ["Math", "Physics", "Chemistry", "Biology", "English", "ICT"],
  Admission: ["Math", "Physics", "English", "General Knowledge", "Biology", "ICT"],
};

interface SubjectFilterProps {
  selectedClass: string;
  selectedSubject: string;
  onSelect: (subject: string) => void;
}

export default function SubjectFilter({ selectedClass, selectedSubject, onSelect }: SubjectFilterProps) {
  const colors = useColors();
  const subjects = SUBJECTS_BY_CLASS[selectedClass] || SUBJECTS_BY_CLASS[""];

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.container}>
      <TouchableOpacity
        style={[
          styles.chip,
          {
            backgroundColor: selectedSubject === "" ? colors.accent : colors.muted,
            borderColor: selectedSubject === "" ? colors.accent : colors.border,
          },
        ]}
        onPress={() => onSelect("")}
      >
        <Text style={[styles.chipText, { color: selectedSubject === "" ? "#fff" : colors.foreground }]}>
          All Subjects
        </Text>
      </TouchableOpacity>
      {subjects.map((subj) => {
        const isActive = selectedSubject === subj;
        return (
          <TouchableOpacity
            key={subj}
            style={[
              styles.chip,
              {
                backgroundColor: isActive ? colors.accent : colors.muted,
                borderColor: isActive ? colors.accent : colors.border,
              },
            ]}
            onPress={() => onSelect(isActive ? "" : subj)}
          >
            <Text style={[styles.chipText, { color: isActive ? "#fff" : colors.foreground }]}>{subj}</Text>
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
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 13,
    fontWeight: "500",
  },
});
