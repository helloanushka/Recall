import React, { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  StatusBar,
  RefreshControl,
  ActivityIndicator,
  TextInput,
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
import type {
  RootStackParamList,
  TabParamList,
  Memory,
} from "../navigation/types";

type LabelFilter = {
  key: string;
  kind: "person" | "feeling" | "tag";
  id: number;
  name: string;
};

export default function ExploreScreen() {
  const navigation =
    useNavigation<NavigationProp<RootStackParamList & TabParamList>>();

  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<LabelFilter | null>(
    null
  );

  const loadMemories = useCallback(async (manualRefresh = false) => {
    if (manualRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      setMemories(await fetchMemories());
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

  const filters = useMemo(() => {
    const collected = new Map<string, LabelFilter>();

    for (const memory of memories) {
      for (const person of memory.people ?? []) {
        collected.set(`person-${person.id}`, {
          key: `person-${person.id}`,
          kind: "person",
          id: person.id,
          name: person.name,
        });
      }

      for (const feeling of memory.feelings ?? []) {
        collected.set(`feeling-${feeling.id}`, {
          key: `feeling-${feeling.id}`,
          kind: "feeling",
          id: feeling.id,
          name: feeling.name,
        });
      }

      for (const tag of memory.tags ?? []) {
        collected.set(`tag-${tag.id}`, {
          key: `tag-${tag.id}`,
          kind: "tag",
          id: tag.id,
          name: tag.name,
        });
      }
    }

    return Array.from(collected.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }, [memories]);

  const peopleFilters = filters.filter(
    (filter) => filter.kind === "person"
  );
  const feelingFilters = filters.filter(
    (filter) => filter.kind === "feeling"
  );
  const tagFilters = filters.filter((filter) => filter.kind === "tag");

  const visibleMemories = useMemo(() => {
    const term = query.trim().toLowerCase();

    return memories.filter((memory) => {
      if (activeFilter) {
        const labels =
          activeFilter.kind === "person"
            ? memory.people
            : activeFilter.kind === "feeling"
            ? memory.feelings
            : memory.tags;

        if (
          !(labels ?? []).some(
            (label) => label.id === activeFilter.id
          )
        ) {
          return false;
        }
      }

      if (!term) {
        return true;
      }

      const haystack = [
        memory.title,
        memory.story ?? "",
        memory.location ?? "",
        ...(memory.people ?? []).map((item) => item.name),
        ...(memory.feelings ?? []).map((item) => item.name),
        ...(memory.tags ?? []).map((item) => item.name),
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(term);
    });
  }, [memories, query, activeFilter]);

  const hasActiveSearch = !!query.trim() || !!activeFilter;

  function clearFilters() {
    setQuery("");
    setActiveFilter(null);
  }

  function openMemory(memory: Memory) {
    navigation.navigate("MemoryDetail", { memory });
  }

  function renderFilterRow(
    label: string,
    items: LabelFilter[]
  ) {
    if (items.length === 0) {
      return null;
    }

    return (
      <View style={styles.filterGroup}>
        <Text style={styles.filterLabel}>{label}</Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {items.map((item) => {
            const active = activeFilter?.key === item.key;

            return (
              <Pressable
                key={item.key}
                onPress={() =>
                  setActiveFilter(active ? null : item)
                }
                style={[
                  styles.chip,
                  active && styles.chipActive,
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    active && styles.chipTextActive,
                  ]}
                >
                  {item.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadMemories(true)}
            tintColor={colors.rosewood}
          />
        }
      >
        <View style={styles.header}>
          <Text style={styles.eyebrow}>WANDER THROUGH YOUR STORY</Text>
          <Text style={styles.title}>Explore</Text>
          <Text style={styles.subtitle}>
            Find memories by people, places and feelings.
          </Text>
        </View>

        <View style={styles.searchBox}>
          <Feather name="search" size={17} color={colors.rosewood} />

          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search your memories..."
            placeholderTextColor="#B5A5AF"
            style={styles.searchInput}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
          />

          {!!query && (
            <Pressable
              onPress={() => setQuery("")}
              style={styles.clearSearch}
              accessibilityLabel="Clear search"
            >
              <Feather name="x" size={15} color={colors.rosewood} />
            </Pressable>
          )}
        </View>

        {peopleFilters.length > 0 && (
          <Pressable
            onPress={() => navigation.navigate("People")}
            style={({ pressed }) => [
              styles.peopleCard,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.peopleIcon}>
              <Feather name="users" size={19} color={colors.rosewood} />
            </View>

            <View style={styles.peopleContent}>
              <Text style={styles.peopleTitle}>
                People in your story
              </Text>
              <Text style={styles.peopleSubtitle}>
                {peopleFilters.length} people across{" "}
                {memories.length} memories
              </Text>
            </View>

            <Feather
              name="chevron-right"
              size={18}
              color={colors.rosewood}
            />
          </Pressable>
        )}

        {renderFilterRow("PEOPLE", peopleFilters)}
        {renderFilterRow("FEELINGS", feelingFilters)}
        {renderFilterRow("TAGS", tagFilters)}

        {activeFilter && (
          <Pressable onPress={clearFilters} style={styles.clearFilter}>
            <Feather name="x" size={13} color={colors.rosewood} />
            <Text style={styles.clearFilterText}>
              Clear “{activeFilter.name}”
            </Text>
          </Pressable>
        )}

        <View style={styles.resultsHeading}>
          <Text style={styles.resultsLabel}>
            {activeFilter
              ? activeFilter.name.toUpperCase()
              : query.trim()
              ? "SEARCH RESULTS"
              : "ALL MEMORIES"}
          </Text>

          <Text style={styles.resultsCount}>
            {visibleMemories.length}{" "}
            {visibleMemories.length === 1 ? "memory" : "memories"}
          </Text>
        </View>

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color={colors.rosewood} />
            <Text style={styles.stateText}>
              Searching your collection...
            </Text>
          </View>
        ) : error ? (
          <View style={styles.stateCard}>
            <Feather name="cloud-off" size={27} color={colors.rosewood} />
            <Text style={styles.stateTitle}>
              Couldn't load your memories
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
            <Feather name="compass" size={27} color={colors.rosewood} />
            <Text style={styles.stateTitle}>
              Nothing to explore yet
            </Text>
            <Text style={styles.stateText}>
              Add your first memory and it will appear here, ready to
              search.
            </Text>
          </View>
        ) : visibleMemories.length === 0 ? (
          <View style={styles.stateCard}>
            <Feather name="search" size={27} color={colors.rosewood} />
            <Text style={styles.stateTitle}>No memories match</Text>
            <Text style={styles.stateText}>
              Try a different word, or clear the filters.
            </Text>

            <Pressable
              onPress={clearFilters}
              style={styles.retryButton}
            >
              <Feather name="x" size={15} color="#FFFFFF" />
              <Text style={styles.retryText}>Clear filters</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.memoryList}>
            {visibleMemories.map((memory, index) => (
              <MemoryCard
                key={memory.id}
                memory={memory}
                alternate={index % 2 === 1}
                onPress={() => openMemory(memory)}
              />
            ))}
          </View>
        )}

        {!loading && !error && memories.length > 0 && (
          <Text style={styles.footerNote}>
            Search titles, stories, places, people, feelings and tags.
          </Text>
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
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    paddingHorizontal: 15,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 14,
    color: colors.text,
    fontFamily: "DMSans_400Regular",
    fontSize: 15,
  },
  clearSearch: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#F4E5EB",
    alignItems: "center",
    justifyContent: "center",
  },
  peopleCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    backgroundColor: "#F7EBF0",
    borderRadius: 18,
    padding: 15,
    marginTop: 18,
  },
  peopleIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  peopleContent: {
    flex: 1,
  },
  peopleTitle: {
    ...typography.subheading,
    color: colors.text,
    fontSize: 16,
  },
  peopleSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 3,
  },
  filterGroup: {
    marginTop: 20,
  },
  filterLabel: {
    ...typography.caption,
    color: colors.rosewood,
    letterSpacing: 1.1,
    fontSize: 9,
    marginBottom: 9,
  },
  filterRow: {
    gap: 8,
    paddingRight: 4,
  },
  chip: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
  },
  chipActive: {
    backgroundColor: colors.rosewood,
    borderColor: colors.rosewood,
  },
  chipText: {
    ...typography.caption,
    color: colors.text,
    fontSize: 12,
  },
  chipTextActive: {
    color: "#FFFFFF",
  },
  clearFilter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    marginTop: 14,
    paddingVertical: 5,
  },
  clearFilterText: {
    ...typography.caption,
    color: colors.rosewood,
  },
  resultsHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 26,
    marginBottom: 13,
  },
  resultsLabel: {
    ...typography.caption,
    color: colors.rosewood,
    letterSpacing: 1.2,
    fontSize: 9,
  },
  resultsCount: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  stateCard: {
    minHeight: 190,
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
  footerNote: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: 20,
    fontSize: 11,
  },
  bottomSpace: {
    height: 12,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },
});
