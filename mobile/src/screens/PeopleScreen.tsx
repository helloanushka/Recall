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
import { fetchPeople } from "../api/memories";
import type { RootStackParamList, Person } from "../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "People">;

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function PersonRow({
  person,
  onPress,
}: {
  person: Person;
  onPress: () => void;
}) {
  const [coverFailed, setCoverFailed] = useState(false);
  const showCover = !!person.cover_url && !coverFailed;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.personCard,
        pressed && styles.pressed,
      ]}
    >
      {showCover ? (
        <Image
          source={{ uri: person.cover_url! }}
          style={styles.avatar}
          onError={() => setCoverFailed(true)}
        />
      ) : (
        <View style={[styles.avatar, styles.avatarFallback]}>
          <Text style={styles.initials}>{initials(person.name)}</Text>
        </View>
      )}

      <View style={styles.personContent}>
        <Text style={styles.personName}>{person.name}</Text>
        <Text style={styles.personMeta}>
          {person.memory_count}{" "}
          {person.memory_count === 1 ? "memory" : "memories"}
        </Text>
      </View>

      <Feather
        name="chevron-right"
        size={18}
        color={colors.rosewood}
      />
    </Pressable>
  );
}

export default function PeopleScreen({ navigation }: Props) {
  const [people, setPeople] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadPeople = useCallback(async (manualRefresh = false) => {
    if (manualRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      setPeople(await fetchPeople());
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load the people in your story."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadPeople();
    }, [loadPeople])
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadPeople(true)}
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
            <Text style={styles.backText}>Back</Text>
          </Pressable>
        </View>

        <Text style={styles.eyebrow}>THE ONES WHO MATTER</Text>
        <Text style={styles.title}>People</Text>
        <Text style={styles.subtitle}>
          Everyone who appears across your memories.
        </Text>

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color={colors.rosewood} />
            <Text style={styles.stateText}>
              Gathering the people in your story...
            </Text>
          </View>
        ) : error ? (
          <View style={styles.stateCard}>
            <Feather name="cloud-off" size={27} color={colors.rosewood} />
            <Text style={styles.stateTitle}>
              Couldn't load your people
            </Text>
            <Text style={styles.stateText}>{error}</Text>

            <Pressable
              onPress={() => loadPeople()}
              style={styles.retryButton}
            >
              <Feather name="refresh-cw" size={15} color="#FFFFFF" />
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : people.length === 0 ? (
          <View style={styles.stateCard}>
            <Feather name="users" size={27} color={colors.rosewood} />
            <Text style={styles.stateTitle}>No people yet</Text>
            <Text style={styles.stateText}>
              Add names to a memory using “Who was there?” and they will
              gather here.
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {people.map((person) => (
              <PersonRow
                key={person.id}
                person={person}
                onPress={() =>
                  navigation.navigate("PersonMemories", { person })
                }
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
    marginBottom: 28,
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
    marginBottom: 26,
  },
  list: {
    gap: 11,
  },
  personCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    padding: 13,
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#F4E5EB",
  },
  avatarFallback: {
    alignItems: "center",
    justifyContent: "center",
  },
  initials: {
    fontFamily: "PlayfairDisplay_600SemiBold",
    fontSize: 20,
    color: colors.rosewood,
  },
  personContent: {
    flex: 1,
  },
  personName: {
    ...typography.subheading,
    color: colors.text,
    fontSize: 17,
  },
  personMeta: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 3,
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
  bottomSpace: {
    height: 12,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },
});
