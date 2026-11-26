
import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  StatusBar,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import {
  useNavigation,
  NavigationProp,
  useFocusEffect,
} from "@react-navigation/native";

import { colors } from "../theme/colors";
import { typography } from "../theme/typography";
import type {
  RootStackParamList,
  Memory,
} from "../navigation/types";

type IconName = React.ComponentProps<typeof Feather>["name"];

const API_BASE_URL = "http://192.168.1.8:8000";

function formatMemoryDate(value: string) {
  const date = new Date(`${value}T00:00:00`);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function ScreenHeader({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <View style={styles.screenHeader}>
      <Text style={styles.eyebrow}>YOUR LITTLE UNIVERSE</Text>
      <Text style={styles.pageTitle}>{title}</Text>
      <Text style={styles.pageSubtitle}>{subtitle}</Text>
    </View>
  );
}

export function HomeScreen() {
  const navigation =
    useNavigation<NavigationProp<RootStackParamList>>();

  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadMemories = useCallback(async (manualRefresh = false) => {
    if (manualRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const response = await fetch(`${API_BASE_URL}/memories`);

      if (!response.ok) {
        throw new Error(`Server returned ${response.status}`);
      }

      const data: unknown = await response.json();

      if (!Array.isArray(data)) {
        throw new Error("Unexpected server response.");
      }

      setMemories(data as Memory[]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load your memories."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadMemories();
    }, [loadMemories])
  );

  function openAddMemory() {
    navigation.navigate("AddMemory");
  }

  function openMemory(memory: Memory) {
    navigation.navigate("MemoryDetail", { memory });
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.homeContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadMemories(true)}
            tintColor={colors.rosewood}
          />
        }
      >
        <View style={styles.topBar}>
          <View>
            <Text style={styles.eyebrow}>YOUR STORY CONTINUES</Text>
            <Text style={styles.greeting}>Hello, dreamer.</Text>
          </View>

          <Pressable style={styles.avatarButton}>
            <Feather name="user" size={21} color={colors.rosewood} />
          </Pressable>
        </View>

        <LinearGradient
          colors={["#F4DCE7", "#E8DFF2", "#E5E9F6"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.heroDecoration}>
            <Feather name="sun" size={27} color="#FFFFFF" />
          </View>

          <Text style={styles.heroEyebrow}>
            A SPACE FOR YOUR MEMORIES
          </Text>

          <Text style={styles.heroTitle}>
            Life happens.{"\n"}Keep the little things.
          </Text>

          <Text style={styles.heroDescription}>
            Collect the moments you never want to lose.
          </Text>

          <Pressable
            onPress={openAddMemory}
            style={({ pressed }) => [
              styles.heroButton,
              pressed && styles.pressed,
            ]}
          >
            <Feather name="plus" size={17} color={colors.rosewood} />
            <Text style={styles.heroButtonText}>Add a memory</Text>
          </Pressable>

          <View style={styles.heroOrbOne} />
          <View style={styles.heroOrbTwo} />
        </LinearGradient>

        <View style={styles.sectionHeading}>
          <View>
            <Text style={styles.sectionEyebrow}>YOUR COLLECTION</Text>
            <Text style={styles.sectionTitle}>Memory lane</Text>
          </View>

          <View style={styles.countPill}>
            <Text style={styles.countText}>
              {memories.length} memories
            </Text>
          </View>
        </View>

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color={colors.rosewood} />
            <Text style={styles.stateText}>
              Gathering your memories...
            </Text>
          </View>
        ) : error ? (
          <View style={styles.stateCard}>
            <Feather name="cloud-off" size={28} color={colors.rosewood} />
            <Text style={styles.emptyTitle}>
              Couldn't load your memories
            </Text>
            <Text style={styles.emptyDescription}>{error}</Text>

            <Pressable
              onPress={() => loadMemories()}
              style={styles.retryButton}
            >
              <Feather name="refresh-cw" size={15} color="#FFFFFF" />
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : memories.length === 0 ? (
          <Pressable
            onPress={openAddMemory}
            style={({ pressed }) => [
              styles.emptyCard,
              pressed && styles.pressed,
            ]}
          >
            <LinearGradient
              colors={["#F9EDF1", "#F0ECF8"]}
              style={styles.emptyCardGradient}
            >
              <View style={styles.emptyIcon}>
                <Feather name="image" size={25} color={colors.rosewood} />
              </View>

              <Text style={styles.emptyTitle}>
                Your story starts here
              </Text>

              <Text style={styles.emptyDescription}>
                Your favourite moments will find a home here. Add your
                first memory and begin collecting them.
              </Text>

              <View style={styles.emptyAction}>
                <Text style={styles.emptyActionText}>
                  Create your first memory
                </Text>
                <Feather
                  name="arrow-right"
                  size={16}
                  color={colors.rosewood}
                />
              </View>
            </LinearGradient>
          </Pressable>
        ) : (
          <View style={styles.memoryList}>
            {memories.map((memory, index) => (
              <Pressable
                key={memory.id}
                onPress={() => openMemory(memory)}
                style={({ pressed }) => [
                  styles.memoryCard,
                  index % 2 === 1 && styles.alternateCard,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.memoryCardTop}>
                  <View style={styles.memoryIcon}>
                    <Feather
                      name="heart"
                      size={17}
                      color={colors.rosewood}
                    />
                  </View>

                  <View style={styles.cardDateRow}>
                    <Text style={styles.memoryDate}>
                      {formatMemoryDate(memory.memory_date)}
                    </Text>
                    <Feather
                      name="chevron-right"
                      size={17}
                      color={colors.rosewood}
                    />
                  </View>
                </View>

                <Text style={styles.memoryTitle}>{memory.title}</Text>

                {!!memory.story && (
                  <Text style={styles.memoryStory} numberOfLines={3}>
                    {memory.story}
                  </Text>
                )}

                {!!memory.location && (
                  <View style={styles.locationRow}>
                    <Feather
                      name="map-pin"
                      size={13}
                      color={colors.rosewood}
                    />
                    <Text style={styles.locationText}>
                      {memory.location}
                    </Text>
                  </View>
                )}
              </Pressable>
            ))}
          </View>
        )}

        <View style={styles.quoteCard}>
          <Feather name="feather" size={18} color={colors.lilac} />

          <Text style={styles.quoteText}>
            "Sometimes you will never know the value of a moment until it
            becomes a memory."
          </Text>

          <Text style={styles.quoteAuthor}>A LITTLE REMINDER</Text>
        </View>

        <View style={styles.bottomSpace} />
      </ScrollView>
    </View>
  );
}

function PlaceholderScreen({
  title,
  subtitle,
  icon,
}: {
  title: string;
  subtitle: string;
  icon: IconName;
}) {
  return (
    <View style={styles.placeholderContainer}>
      <ScreenHeader title={title} subtitle={subtitle} />

      <LinearGradient
        colors={["#F5E5EC", "#ECE8F6"]}
        style={styles.placeholderCard}
      >
        <View style={styles.placeholderIcon}>
          <Feather name={icon} size={31} color={colors.rosewood} />
        </View>

        <Text style={styles.placeholderTitle}>Coming together</Text>

        <Text style={styles.placeholderDescription}>
          This space is part of your Recall experience. We're building it
          step by step.
        </Text>
      </LinearGradient>
    </View>
  );
}

export function ExploreScreen() {
  return (
    <PlaceholderScreen
      title="Explore"
      subtitle="Find memories by people, places and feelings."
      icon="compass"
    />
  );
}

export function SavedScreen() {
  return (
    <PlaceholderScreen
      title="Saved"
      subtitle="The moments you want to keep close."
      icon="bookmark"
    />
  );
}

export function ProfileScreen() {
  return (
    <PlaceholderScreen
      title="Your space"
      subtitle="Your memories, preferences and settings."
      icon="user"
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  homeContent: {
    paddingHorizontal: 22,
    paddingTop: 17,
    paddingBottom: 25,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 25,
  },
  eyebrow: {
    ...typography.caption,
    color: colors.rosewood,
    letterSpacing: 1.2,
    fontSize: 10,
  },
  greeting: {
    ...typography.heading,
    color: colors.text,
    marginTop: 5,
  },
  avatarButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#F4E5EB",
    alignItems: "center",
    justifyContent: "center",
  },
  hero: {
    minHeight: 285,
    borderRadius: 26,
    padding: 24,
    overflow: "hidden",
    justifyContent: "center",
  },
  heroDecoration: {
    width: 49,
    height: 49,
    borderRadius: 25,
    backgroundColor: "rgba(255,255,255,0.35)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 21,
  },
  heroEyebrow: {
    fontFamily: "DMSans_600SemiBold",
    fontSize: 10,
    letterSpacing: 1.5,
    color: "#795D75",
    marginBottom: 10,
  },
  heroTitle: {
    fontFamily: "PlayfairDisplay_600SemiBold",
    fontSize: 31,
    lineHeight: 39,
    color: "#493B4D",
  },
  heroDescription: {
    ...typography.body,
    color: "#796A7D",
    marginTop: 10,
    maxWidth: 245,
  },
  heroButton: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    backgroundColor: "rgba(255,255,255,0.88)",
    paddingHorizontal: 17,
    paddingVertical: 12,
    borderRadius: 25,
    marginTop: 20,
  },
  heroButtonText: {
    ...typography.button,
    color: colors.rosewood,
  },
  heroOrbOne: {
    position: "absolute",
    width: 155,
    height: 155,
    borderRadius: 80,
    backgroundColor: "rgba(255,255,255,0.16)",
    right: -65,
    top: -45,
  },
  heroOrbTwo: {
    position: "absolute",
    width: 105,
    height: 105,
    borderRadius: 55,
    backgroundColor: "rgba(255,255,255,0.13)",
    right: 15,
    bottom: -65,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 32,
    marginBottom: 15,
  },
  sectionEyebrow: {
    ...typography.caption,
    color: colors.rosewood,
    letterSpacing: 1.2,
    fontSize: 10,
  },
  sectionTitle: {
    ...typography.heading,
    color: colors.text,
    fontSize: 25,
    marginTop: 3,
  },
  countPill: {
    backgroundColor: "#F4E5EB",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
  },
  countText: {
    ...typography.caption,
    color: colors.rosewood,
  },
  stateCard: {
    minHeight: 170,
    borderRadius: 23,
    backgroundColor: "#F9EDF1",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  stateText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  emptyCard: {
    borderRadius: 23,
    overflow: "hidden",
  },
  emptyCardGradient: {
    padding: 22,
    alignItems: "flex-start",
  },
  emptyIcon: {
    width: 49,
    height: 49,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.75)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 15,
  },
  emptyTitle: {
    ...typography.subheading,
    color: colors.text,
    fontSize: 19,
    textAlign: "center",
  },
  emptyDescription: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: 7,
    textAlign: "center",
  },
  emptyAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 18,
  },
  emptyActionText: {
    ...typography.button,
    color: colors.rosewood,
  },
  retryButton: {
    backgroundColor: colors.rosewood,
    paddingHorizontal: 17,
    paddingVertical: 11,
    borderRadius: 22,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 5,
  },
  retryText: {
    ...typography.button,
    color: "#FFFFFF",
  },
  memoryList: {
    gap: 14,
  },
  memoryCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    padding: 19,
    borderWidth: 1,
    borderColor: colors.border,
  },
  alternateCard: {
    backgroundColor: "#FBF5F8",
  },
  memoryCardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 15,
  },
  memoryIcon: {
    width: 37,
    height: 37,
    borderRadius: 13,
    backgroundColor: "#F5E5EB",
    alignItems: "center",
    justifyContent: "center",
  },
  cardDateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  memoryDate: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  memoryTitle: {
    fontFamily: "PlayfairDisplay_600SemiBold",
    fontSize: 21,
    lineHeight: 28,
    color: colors.text,
  },
  memoryStory: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: 8,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 13,
  },
  locationText: {
    ...typography.caption,
    color: colors.rosewood,
  },
  quoteCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    marginTop: 22,
    borderWidth: 1,
    borderColor: colors.border,
  },
  quoteText: {
    fontFamily: "PlayfairDisplay_600SemiBold",
    fontSize: 17,
    lineHeight: 26,
    color: colors.text,
    marginTop: 10,
  },
  quoteAuthor: {
    ...typography.caption,
    color: colors.rosewood,
    fontSize: 9,
    letterSpacing: 1.4,
    marginTop: 12,
  },
  bottomSpace: {
    height: 15,
  },
  placeholderContainer: {
    flex: 1,
    backgroundColor: colors.background,
    padding: 22,
    paddingTop: 35,
  },
  screenHeader: {
    marginBottom: 30,
  },
  pageTitle: {
    ...typography.display,
    color: colors.text,
    marginTop: 7,
  },
  pageSubtitle: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: 5,
  },
  placeholderCard: {
    borderRadius: 24,
    minHeight: 250,
    alignItems: "center",
    justifyContent: "center",
    padding: 25,
  },
  placeholderIcon: {
    width: 65,
    height: 65,
    borderRadius: 23,
    backgroundColor: "rgba(255,255,255,0.75)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  placeholderTitle: {
    ...typography.heading,
    color: colors.text,
    fontSize: 22,
  },
  placeholderDescription: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: 9,
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.99 }],
  },
});
