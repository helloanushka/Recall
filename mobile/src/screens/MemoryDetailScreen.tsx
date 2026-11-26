
import React from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  StatusBar,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { colors } from "../theme/colors";
import { typography } from "../theme/typography";
import type { RootStackParamList } from "../navigation/types";

type Props = NativeStackScreenProps<
  RootStackParamList,
  "MemoryDetail"
>;

function formatMemoryDate(value: string) {
  const date = new Date(`${value}T00:00:00`);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function MemoryDetailScreen({
  navigation,
  route,
}: Props) {
  const { memory } = route.params;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.backButton}
        >
          <Feather
            name="arrow-left"
            size={20}
            color={colors.rosewood}
          />
          <Text style={styles.backText}>Back to memories</Text>
        </Pressable>

        <Text style={styles.eyebrow}>A MOMENT YOU KEPT</Text>

        <Text style={styles.date}>
          {formatMemoryDate(memory.memory_date)}
        </Text>

        <Text style={styles.title}>{memory.title}</Text>

        <View style={styles.divider} />

        {memory.location ? (
          <View style={styles.locationCard}>
            <View style={styles.locationIcon}>
              <Feather
                name="map-pin"
                size={17}
                color={colors.rosewood}
              />
            </View>

            <View style={styles.locationContent}>
              <Text style={styles.locationLabel}>PLACE</Text>
              <Text style={styles.locationText}>
                {memory.location}
              </Text>
            </View>
          </View>
        ) : null}

        <View style={styles.storySection}>
          <Text style={styles.sectionLabel}>THE STORY</Text>

          {memory.story ? (
            <Text style={styles.story}>{memory.story}</Text>
          ) : (
            <Text style={styles.emptyStory}>
              No story was added to this memory.
            </Text>
          )}
        </View>

        <View style={styles.footer}>
          <Feather
            name="heart"
            size={17}
            color={colors.rosewood}
          />
          <Text style={styles.footerText}>
            Some moments deserve to stay.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 55,
    paddingBottom: 40,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    alignSelf: "flex-start",
    paddingVertical: 10,
    marginBottom: 40,
  },
  backText: {
    ...typography.button,
    color: colors.rosewood,
  },
  eyebrow: {
    ...typography.caption,
    color: colors.rosewood,
    letterSpacing: 1.5,
    fontSize: 10,
  },
  date: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 12,
  },
  title: {
    ...typography.display,
    color: colors.text,
    marginTop: 13,
    lineHeight: 43,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginTop: 25,
    marginBottom: 25,
  },
  locationCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F7EBF0",
    padding: 16,
    borderRadius: 18,
    marginBottom: 30,
    gap: 13,
  },
  locationIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  locationContent: {
    flex: 1,
  },
  locationLabel: {
    ...typography.caption,
    color: colors.rosewood,
    fontSize: 9,
    letterSpacing: 1.2,
  },
  locationText: {
    ...typography.body,
    color: colors.text,
    marginTop: 3,
  },
  storySection: {
    marginTop: 5,
  },
  sectionLabel: {
    ...typography.caption,
    color: colors.rosewood,
    letterSpacing: 1.4,
    fontSize: 10,
    marginBottom: 15,
  },
  story: {
    ...typography.body,
    color: colors.text,
    fontSize: 16,
    lineHeight: 29,
  },
  emptyStory: {
    ...typography.body,
    color: colors.textSecondary,
    fontStyle: "italic",
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 45,
    padding: 18,
    backgroundColor: "#F7EBF0",
    borderRadius: 18,
  },
  footerText: {
    ...typography.body,
    color: colors.rosewood,
  },
});
