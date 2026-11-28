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
  Alert,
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
import { useAuth } from "../auth/AuthContext";
import { formatMemoryDateLong } from "../utils/formatDate";
import { fetchMemories, fetchPeople } from "../api/memories";
import type {
  RootStackParamList,
  TabParamList,
  Memory,
  Person,
} from "../navigation/types";

export default function ProfileScreen() {
  const navigation =
    useNavigation<NavigationProp<RootStackParamList & TabParamList>>();
  const { user, signOut } = useAuth();

  const firstName = user?.name?.trim().split(/\s+/)[0] || null;

  const [memories, setMemories] = useState<Memory[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadProfile = useCallback(async (manualRefresh = false) => {
    if (manualRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const [memoryList, peopleList] = await Promise.all([
        fetchMemories(),
        fetchPeople(),
      ]);

      setMemories(memoryList);
      setPeople(peopleList);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load your space."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [loadProfile])
  );

  const photoCount = memories.reduce(
    (total, memory) => total + (memory.photos?.length ?? 0),
    0
  );
  const savedCount = memories.filter(
    (memory) => memory.is_saved
  ).length;

  const latestMemory = memories[0];
  const firstMemory = memories[memories.length - 1];

  const stats = [
    { label: "Memories", value: memories.length, icon: "book-open" as const },
    { label: "Photographs", value: photoCount, icon: "image" as const },
    { label: "People", value: people.length, icon: "users" as const },
    { label: "Saved", value: savedCount, icon: "bookmark" as const },
  ];

  function confirmSignOut() {
    Alert.alert(
      "Sign out of Recall?",
      "Your memories stay safe in your account. You can sign back in any time.",
      [
        { text: "Stay", style: "cancel" },
        {
          text: "Sign out",
          style: "destructive",
          onPress: () => {
            signOut();
          },
        },
      ]
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadProfile(true)}
            tintColor={colors.rosewood}
          />
        }
      >
        <View style={styles.header}>
          <Text style={styles.eyebrow}>YOUR LITTLE UNIVERSE</Text>
          <Text style={styles.title}>Your space</Text>
          <Text style={styles.subtitle}>
            A quiet look at everything you've kept.
          </Text>
        </View>

        <LinearGradient
          colors={["#F4DCE7", "#E8DFF2", "#E5E9F6"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.heroIcon}>
            <Feather name="sun" size={24} color="#FFFFFF" />
          </View>

          <Text style={styles.heroEyebrow}>RECALL</Text>
          <Text style={styles.heroTitle}>
            {firstName ? `Hello, ${firstName}.` : "Hello, dreamer."}
          </Text>
          <Text style={styles.heroText}>
            {user?.email
              ? `Signed in as ${user.email}. Your memories are only yours.`
              : "Your memories live here, gently kept and always yours."}
          </Text>

          <View style={styles.heroOrb} />
        </LinearGradient>

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color={colors.rosewood} />
            <Text style={styles.stateText}>
              Counting your little things...
            </Text>
          </View>
        ) : error ? (
          <View style={styles.stateCard}>
            <Feather name="cloud-off" size={27} color={colors.rosewood} />
            <Text style={styles.stateTitle}>
              Couldn't load your space
            </Text>
            <Text style={styles.stateText}>{error}</Text>

            <Pressable
              onPress={() => loadProfile()}
              style={styles.retryButton}
            >
              <Feather name="refresh-cw" size={15} color="#FFFFFF" />
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={styles.statsGrid}>
              {stats.map((stat) => (
                <View key={stat.label} style={styles.statCard}>
                  <View style={styles.statIcon}>
                    <Feather
                      name={stat.icon}
                      size={16}
                      color={colors.rosewood}
                    />
                  </View>

                  <Text style={styles.statValue}>{stat.value}</Text>
                  <Text style={styles.statLabel}>{stat.label}</Text>
                </View>
              ))}
            </View>

            <Text style={styles.sectionLabel}>YOUR COLLECTION</Text>

            <Pressable
              onPress={() => navigation.navigate("People")}
              style={({ pressed }) => [
                styles.row,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.rowIcon}>
                <Feather name="users" size={17} color={colors.rosewood} />
              </View>

              <View style={styles.rowContent}>
                <Text style={styles.rowTitle}>People in your story</Text>
                <Text style={styles.rowMeta}>
                  {people.length}{" "}
                  {people.length === 1 ? "person" : "people"}
                </Text>
              </View>

              <Feather
                name="chevron-right"
                size={17}
                color={colors.rosewood}
              />
            </Pressable>

            <Pressable
              onPress={() => navigation.navigate("Saved")}
              style={({ pressed }) => [
                styles.row,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.rowIcon}>
                <Feather
                  name="bookmark"
                  size={17}
                  color={colors.rosewood}
                />
              </View>

              <View style={styles.rowContent}>
                <Text style={styles.rowTitle}>Saved memories</Text>
                <Text style={styles.rowMeta}>
                  {savedCount}{" "}
                  {savedCount === 1 ? "memory kept close" : "memories kept close"}
                </Text>
              </View>

              <Feather
                name="chevron-right"
                size={17}
                color={colors.rosewood}
              />
            </Pressable>

            {latestMemory && (
              <>
                <Text style={styles.sectionLabel}>YOUR TIMELINE</Text>

                <Pressable
                  onPress={() =>
                    navigation.navigate("MemoryDetail", {
                      memory: latestMemory,
                    })
                  }
                  style={({ pressed }) => [
                    styles.timelineCard,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.timelineEyebrow}>LATEST MEMORY</Text>
                  <Text style={styles.timelineTitle}>
                    {latestMemory.title}
                  </Text>
                  <Text style={styles.timelineDate}>
                    {formatMemoryDateLong(latestMemory.memory_date)}
                  </Text>
                </Pressable>

                {firstMemory && firstMemory.id !== latestMemory.id && (
                  <Pressable
                    onPress={() =>
                      navigation.navigate("MemoryDetail", {
                        memory: firstMemory,
                      })
                    }
                    style={({ pressed }) => [
                      styles.timelineCard,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.timelineEyebrow}>
                      WHERE IT BEGAN
                    </Text>
                    <Text style={styles.timelineTitle}>
                      {firstMemory.title}
                    </Text>
                    <Text style={styles.timelineDate}>
                      {formatMemoryDateLong(firstMemory.memory_date)}
                    </Text>
                  </Pressable>
                )}
              </>
            )}
          </>
        )}

        <Text style={styles.sectionLabel}>YOUR ACCOUNT</Text>

        <View style={styles.row}>
          <View style={styles.rowIcon}>
            <Feather name="mail" size={17} color={colors.rosewood} />
          </View>

          <View style={styles.rowContent}>
            <Text style={styles.rowTitle}>
              {user?.name?.trim() || "Signed in"}
            </Text>
            <Text style={styles.rowMeta}>{user?.email ?? ""}</Text>
          </View>

          <Feather name="lock" size={15} color={colors.lilac} />
        </View>

        <Pressable
          onPress={confirmSignOut}
          style={({ pressed }) => [
            styles.signOutButton,
            pressed && styles.pressed,
          ]}
        >
          <Feather name="log-out" size={16} color={colors.rosewood} />
          <Text style={styles.signOutText}>Sign out</Text>
        </Pressable>

        <View style={styles.quoteCard}>
          <Feather name="feather" size={17} color={colors.lilac} />
          <Text style={styles.quoteText}>
            "We are made of the little moments we choose to remember."
          </Text>
        </View>

        <View style={styles.bottomSpace} />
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
    paddingHorizontal: 22,
    paddingTop: 35,
    paddingBottom: 25,
  },
  header: {
    marginBottom: 22,
  },
  eyebrow: {
    ...typography.caption,
    color: colors.rosewood,
    letterSpacing: 1.2,
    fontSize: 10,
  },
  title: {
    ...typography.display,
    color: colors.text,
    marginTop: 7,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: 5,
  },
  hero: {
    borderRadius: 24,
    padding: 22,
    overflow: "hidden",
    marginBottom: 24,
  },
  heroIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.35)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 15,
  },
  heroEyebrow: {
    fontFamily: "DMSans_600SemiBold",
    fontSize: 9,
    letterSpacing: 1.5,
    color: "#795D75",
  },
  heroTitle: {
    fontFamily: "PlayfairDisplay_600SemiBold",
    fontSize: 27,
    lineHeight: 34,
    color: "#493B4D",
    marginTop: 5,
  },
  heroText: {
    ...typography.body,
    color: "#796A7D",
    marginTop: 7,
    maxWidth: 250,
  },
  heroOrb: {
    position: "absolute",
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: "rgba(255,255,255,0.15)",
    right: -45,
    top: -35,
  },
  stateCard: {
    minHeight: 180,
    borderRadius: 23,
    backgroundColor: "#F9EDF1",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 11,
  },
  stateTitle: {
    ...typography.subheading,
    color: colors.text,
    fontSize: 18,
    textAlign: "center",
  },
  stateText: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: "center",
  },
  retryButton: {
    backgroundColor: colors.rosewood,
    paddingHorizontal: 17,
    paddingVertical: 11,
    borderRadius: 22,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
  },
  retryText: {
    ...typography.button,
    color: "#FFFFFF",
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 11,
    marginBottom: 28,
  },
  statCard: {
    width: "47.5%",
    flexGrow: 1,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    padding: 15,
  },
  statIcon: {
    width: 32,
    height: 32,
    borderRadius: 11,
    backgroundColor: "#F4E5EB",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  statValue: {
    fontFamily: "PlayfairDisplay_600SemiBold",
    fontSize: 26,
    color: colors.text,
  },
  statLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  sectionLabel: {
    ...typography.caption,
    color: colors.rosewood,
    letterSpacing: 1.2,
    fontSize: 9,
    marginBottom: 10,
    marginTop: 2,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    padding: 14,
    marginBottom: 10,
  },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: "#F7EBF0",
    alignItems: "center",
    justifyContent: "center",
  },
  rowContent: {
    flex: 1,
  },
  rowTitle: {
    ...typography.subheading,
    color: colors.text,
    fontSize: 15,
  },
  rowMeta: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  timelineCard: {
    backgroundColor: "#F7EBF0",
    borderRadius: 18,
    padding: 17,
    marginBottom: 10,
  },
  timelineEyebrow: {
    ...typography.caption,
    color: colors.rosewood,
    letterSpacing: 1.2,
    fontSize: 9,
  },
  timelineTitle: {
    fontFamily: "PlayfairDisplay_600SemiBold",
    fontSize: 19,
    lineHeight: 26,
    color: colors.text,
    marginTop: 5,
  },
  timelineDate: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 4,
  },
  quoteCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 19,
    marginTop: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  quoteText: {
    fontFamily: "PlayfairDisplay_600SemiBold",
    fontSize: 16,
    lineHeight: 25,
    color: colors.text,
    marginTop: 9,
  },
  signOutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "#FFFFFF",
    paddingVertical: 14,
    marginTop: 2,
    marginBottom: 20,
  },
  signOutText: {
    ...typography.button,
    color: colors.rosewood,
    fontSize: 14,
  },
  bottomSpace: {
    height: 12,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },
});
