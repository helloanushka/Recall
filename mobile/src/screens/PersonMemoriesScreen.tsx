import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Image,
  StyleSheet,
  StatusBar,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { colors } from "../theme/colors";
import { typography } from "../theme/typography";
import MemoryCard from "../components/MemoryCard";
import { fetchMemories } from "../api/memories";
import type { RootStackParamList, Memory } from "../navigation/types";

type Props = NativeStackScreenProps<
  RootStackParamList,
  "PersonMemories"
>;

export default function PersonMemoriesScreen({
  navigation,
  route,
}: Props) {
  const { person } = route.params;

  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [coverFailed, setCoverFailed] = useState(false);

  const loadMemories = useCallback(async (manualRefresh = false) => {
    if (manualRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      setMemories(await fetchMemories({ personId: person.id }));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load these memories."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [person.id]);

  useFocusEffect(
    useCallback(() => {
      loadMemories();
    }, [loadMemories])
  );

  function openMemory(memory: Memory) {
    navigation.navigate("MemoryDetail", { memory });
  }

  const showCover = !!person.cover_url && !coverFailed;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadMemories(true)}
            tintColor={colors.rosewood}
          />
        }
      >
        <View style={styles.headerRow}>
          <Pressable
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          >
            <Feather
              name="arrow-left"
              size={20}
              color={colors.rosewood}
            />
            <Text style={styles.backText}>All people</Text>
          </Pressable>
        </View>

        <View style={styles.personHeader}>
          {showCover ? (
            <Image
              source={{ uri: person.cover_url! }}
              style={styles.avatar}
              onError={() => setCoverFailed(true)}
            />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Feather
                name="user"
                size={24}
                color={colors.rosewood}
              />
            </View>
          )}

          <Text style={styles.eyebrow}>MEMORIES WITH</Text>
          <Text style={styles.title}>{person.name}</Text>
          <Text style={styles.subtitle}>
            {memories.length}{" "}
            {memories.length === 1 ? "memory" : "memories"} together
          </Text>
        </View>

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color={colors.rosewood} />
            <Text style={styles.stateText}>
              Finding your moments together...
            </Text>
          </View>
        ) : error ? (
          <View style={styles.stateCard}>
            <Feather name="cloud-off" size={27} color={colors.rosewood} />
            <Text style={styles.stateTitle}>
              Couldn't load these memories
            </Text>
            <Text style={styles.stateText}>{error}</Text>

            <Pressable
              onPress={() => loadMemories()}
              style={styles.retryButton}
            >
              <Feather name="refresh-cw" size={15} color="#FFFFFF" />
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : memories.length === 0 ? (
          <View style={styles.stateCard}>
            <Feather name="image" size={27} color={colors.rosewood} />
            <Text style={styles.stateTitle}>No memories here</Text>
            <Text style={styles.stateText}>
              Memories with {person.name} may have been removed.
            </Text>
          </View>
        ) : (
          <View style={styles.memoryList}>
            {memories.map((memory, index) => (
              <MemoryCard
                key={memory.id}
                memory={memory}
                alternate={index % 2 === 1}
                onPress={() => openMemory(memory)}
              />
            ))}
          </View>
        )}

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
    paddingTop: 55,
    paddingBottom: 30,
  },
  headerRow: {
    marginBottom: 24,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    alignSelf: "flex-start",
    paddingVertical: 8,
  },
  backText: {
    ...typography.button,
    color: colors.rosewood,
  },
  personHeader: {
    alignItems: "center",
    marginBottom: 26,
  },
  avatar: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: "#F4E5EB",
    marginBottom: 16,
  },
  avatarFallback: {
    alignItems: "center",
    justifyContent: "center",
  },
  eyebrow: {
    ...typography.caption,
    color: colors.rosewood,
    letterSpacing: 1.2,
    fontSize: 9,
  },
  title: {
    ...typography.display,
    color: colors.text,
    marginTop: 6,
    textAlign: "center",
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: 5,
  },
  stateCard: {
    minHeight: 210,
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
  memoryList: {
    gap: 14,
  },
  bottomSpace: {
    height: 12,
  },
});
