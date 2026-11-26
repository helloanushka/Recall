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
import {
  useNavigation,
  NavigationProp,
  useFocusEffect,
} from "@react-navigation/native";

import { colors } from "../theme/colors";
import { typography } from "../theme/typography";
import MemoryCard from "../components/MemoryCard";
import { fetchMemories } from "../api/memories";
import type { RootStackParamList, Memory } from "../navigation/types";

export default function SavedScreen() {
  const navigation =
    useNavigation<NavigationProp<RootStackParamList>>();

  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadSaved = useCallback(async (manualRefresh = false) => {
    if (manualRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      setMemories(await fetchMemories({ saved: true }));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load your saved memories."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadSaved();
    }, [loadSaved])
  );

  function openMemory(memory: Memory) {
    navigation.navigate("MemoryDetail", { memory });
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
            onRefresh={() => loadSaved(true)}
            tintColor={colors.rosewood}
          />
        }
      >
        <View style={styles.header}>
          <Text style={styles.eyebrow}>KEPT CLOSE</Text>
          <Text style={styles.title}>Saved</Text>
          <Text style={styles.subtitle}>
            The moments you want to keep close.
          </Text>
        </View>

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color={colors.rosewood} />
            <Text style={styles.stateText}>
              Opening your saved memories...
            </Text>
          </View>
        ) : error ? (
          <View style={styles.stateCard}>
            <Feather name="cloud-off" size={27} color={colors.rosewood} />
            <Text style={styles.stateTitle}>
              Couldn't load your saved memories
            </Text>
            <Text style={styles.stateText}>{error}</Text>

            <Pressable
              onPress={() => loadSaved()}
              style={styles.retryButton}
            >
              <Feather name="refresh-cw" size={15} color="#FFFFFF" />
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : memories.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Feather name="bookmark" size={26} color={colors.rosewood} />
            </View>

            <Text style={styles.stateTitle}>Nothing saved yet</Text>

            <Text style={styles.stateText}>
              Open any memory and tap the bookmark to keep it here. A
              small collection of the ones that matter most.
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.countRow}>
              <Text style={styles.countLabel}>YOUR SAVED COLLECTION</Text>
              <Text style={styles.countText}>
                {memories.length}{" "}
                {memories.length === 1 ? "memory" : "memories"}
              </Text>
            </View>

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
          </>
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
    paddingTop: 35,
    paddingBottom: 25,
  },
  header: {
    marginBottom: 24,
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
  countRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 13,
  },
  countLabel: {
    ...typography.caption,
    color: colors.rosewood,
    letterSpacing: 1.2,
    fontSize: 9,
  },
  countText: {
    ...typography.caption,
    color: colors.textSecondary,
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
  emptyCard: {
    minHeight: 260,
    borderRadius: 23,
    backgroundColor: "#F9EDF1",
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
    gap: 11,
  },
  emptyIcon: {
    width: 55,
    height: 55,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 3,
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
