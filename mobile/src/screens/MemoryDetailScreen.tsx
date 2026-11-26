import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  StatusBar,
  Image,
  ActivityIndicator,
  Alert,
  useWindowDimensions,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { colors } from "../theme/colors";
import { typography } from "../theme/typography";
import { API_BASE_URL } from "../config";
import { setMemorySaved } from "../api/memories";
import { formatMemoryDateLong } from "../utils/formatDate";
import type { RootStackParamList, Memory } from "../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "MemoryDetail">;

export default function MemoryDetailScreen({ navigation, route }: Props) {
  const { width } = useWindowDimensions();
  const passedMemory = route.params.memory;

  const [memory, setMemory] = useState<Memory>(passedMemory);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState("");
  const [activePhoto, setActivePhoto] = useState(0);
  const [failedPhotoIds, setFailedPhotoIds] = useState<number[]>([]);
  const [savedBusy, setSavedBusy] = useState(false);

  const galleryWidth = width - 48;

  // Fetch the memory again so the photo URLs are always fresh.
  // Presigned links expire, so a cached URL from the feed may be too old.
  const loadMemory = useCallback(async () => {
    setRefreshing(true);
    setRefreshError("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/memories/${passedMemory.id}`
      );

      if (!response.ok) {
        throw new Error(`Server returned ${response.status}`);
      }

      const data = (await response.json()) as Memory;

      setMemory(data);
      setActivePhoto(0);
    } catch {
      setRefreshError(
        "Couldn't refresh this memory. Showing the details we already had."
      );
    } finally {
      setRefreshing(false);
    }
  }, [passedMemory.id]);

  useFocusEffect(
    useCallback(() => {
      loadMemory();
    }, [loadMemory])
  );

  const photos = memory.photos ?? [];
  const people = memory.people ?? [];
  const feelings = memory.feelings ?? [];
  const tags = memory.tags ?? [];

  function markPhotoFailed(photoId: number) {
    setFailedPhotoIds((current) =>
      current.includes(photoId) ? current : [...current, photoId]
    );
  }

  async function toggleSaved() {
    if (savedBusy) {
      return;
    }

    const nextSaved = !memory.is_saved;

    setSavedBusy(true);

    try {
      const updated = await setMemorySaved(memory.id, nextSaved);

      setMemory((current) => ({
        ...current,
        is_saved: updated.is_saved,
      }));
    } catch (error) {
      Alert.alert(
        "Couldn't update Saved",
        error instanceof Error ? error.message : "Please try again."
      );
    } finally {
      setSavedBusy(false);
    }
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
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
            <Text style={styles.backText}>Back to memories</Text>
          </Pressable>

          <View style={styles.headerActions}>
            <Pressable
              onPress={toggleSaved}
              disabled={savedBusy}
              style={[
                styles.savedButton,
                memory.is_saved && styles.savedButtonActive,
              ]}
              accessibilityLabel={
                memory.is_saved
                  ? "Remove from Saved"
                  : "Save this memory"
              }
            >
              {savedBusy ? (
                <ActivityIndicator
                  size="small"
                  color={
                    memory.is_saved ? "#FFFFFF" : colors.rosewood
                  }
                />
              ) : (
                <Feather
                  name="bookmark"
                  size={18}
                  color={
                    memory.is_saved ? "#FFFFFF" : colors.rosewood
                  }
                />
              )}
            </Pressable>

            <Pressable
              onPress={() =>
                navigation.navigate("EditMemory", { memory })
              }
              style={styles.editButton}
              accessibilityLabel="Edit this memory"
            >
              <Feather
                name="edit-3"
                size={18}
                color={colors.rosewood}
              />
            </Pressable>
          </View>
        </View>

        <Text style={styles.eyebrow}>A MOMENT YOU KEPT</Text>

        <Text style={styles.date}>
          {formatMemoryDateLong(memory.memory_date)}
        </Text>

        <Text style={styles.title}>{memory.title}</Text>

        {!!refreshError && (
          <View style={styles.refreshNotice}>
            <Text style={styles.refreshNoticeText}>{refreshError}</Text>

            <Pressable onPress={loadMemory} style={styles.refreshRetry}>
              <Feather
                name="refresh-cw"
                size={13}
                color={colors.rosewood}
              />
              <Text style={styles.refreshRetryText}>Retry</Text>
            </Pressable>
          </View>
        )}

        <View style={styles.divider} />

        {refreshing && photos.length === 0 ? (
          <View style={styles.galleryLoading}>
            <ActivityIndicator color={colors.rosewood} />
            <Text style={styles.galleryLoadingText}>
              Bringing your photographs back...
            </Text>
          </View>
        ) : photos.length > 0 ? (
          <View style={styles.gallery}>
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(event) => {
                const index = Math.round(
                  event.nativeEvent.contentOffset.x / galleryWidth
                );

                setActivePhoto(
                  Math.max(0, Math.min(index, photos.length - 1))
                );
              }}
            >
              {photos.map((photo) => (
                <View key={photo.id} style={{ width: galleryWidth }}>
                  {photo.url && !failedPhotoIds.includes(photo.id) ? (
                    <Image
                      source={{ uri: photo.url }}
                      style={styles.galleryImage}
                      resizeMode="cover"
                      onError={() => markPhotoFailed(photo.id)}
                    />
                  ) : (
                    <View
                      style={[
                        styles.galleryImage,
                        styles.galleryFallback,
                      ]}
                    >
                      <Feather
                        name="image"
                        size={26}
                        color={colors.lilac}
                      />
                      <Text style={styles.galleryFallbackText}>
                        Photo unavailable
                      </Text>
                    </View>
                  )}
                </View>
              ))}
            </ScrollView>

            {photos.length > 1 && (
              <View style={styles.galleryDots}>
                {photos.map((photo, index) => (
                  <View
                    key={photo.id}
                    style={[
                      styles.dot,
                      index === activePhoto && styles.dotActive,
                    ]}
                  />
                ))}
              </View>
            )}

            <Text style={styles.galleryCount}>
              {activePhoto + 1} of {photos.length} photograph
              {photos.length === 1 ? "" : "s"}
            </Text>
          </View>
        ) : (
          <View style={styles.noPhotos}>
            <Feather name="image" size={24} color={colors.lilac} />
            <Text style={styles.noPhotosText}>
              No photographs were added to this memory.
            </Text>
          </View>
        )}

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

        {(people.length > 0 ||
          feelings.length > 0 ||
          tags.length > 0) && (
          <View style={styles.labelsSection}>
            {people.length > 0 && (
              <View>
                <Text style={styles.sectionLabel}>WITH</Text>

                <View style={styles.chipRow}>
                  {people.map((person) => (
                    <View
                      key={`person-${person.id}`}
                      style={styles.chip}
                    >
                      <Feather
                        name="user"
                        size={12}
                        color={colors.rosewood}
                      />
                      <Text style={styles.chipText}>
                        {person.name}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {feelings.length > 0 && (
              <View>
                <Text style={styles.sectionLabel}>FELT</Text>

                <View style={styles.chipRow}>
                  {feelings.map((feeling) => (
                    <View
                      key={`feeling-${feeling.id}`}
                      style={styles.chip}
                    >
                      <Feather
                        name="sun"
                        size={12}
                        color={colors.rosewood}
                      />
                      <Text style={styles.chipText}>
                        {feeling.name}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {tags.length > 0 && (
              <View>
                <Text style={styles.sectionLabel}>TAGGED</Text>

                <View style={styles.chipRow}>
                  {tags.map((tag) => (
                    <View key={`tag-${tag.id}`} style={styles.chip}>
                      <Feather
                        name="tag"
                        size={12}
                        color={colors.rosewood}
                      />
                      <Text style={styles.chipText}>{tag.name}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </View>
        )}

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
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 40,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingVertical: 10,
  },
  editButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F5E5EB",
    alignItems: "center",
    justifyContent: "center",
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  savedButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F5E5EB",
    alignItems: "center",
    justifyContent: "center",
  },
  savedButtonActive: {
    backgroundColor: colors.rosewood,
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
  refreshNotice: {
    marginTop: 16,
    padding: 13,
    borderRadius: 14,
    backgroundColor: "#F9EDF1",
    gap: 8,
  },
  refreshNoticeText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  refreshRetry: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
  },
  refreshRetryText: {
    ...typography.button,
    color: colors.rosewood,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginTop: 25,
    marginBottom: 25,
  },
  gallery: {
    marginBottom: 30,
  },
  galleryImage: {
    width: "100%",
    height: 320,
    borderRadius: 22,
    backgroundColor: "#F4E5EB",
  },
  galleryFallback: {
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  galleryFallbackText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  galleryDots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 7,
    marginTop: 14,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#E7D8DF",
  },
  dotActive: {
    backgroundColor: colors.rosewood,
    width: 18,
  },
  galleryCount: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: 9,
    fontSize: 11,
  },
  galleryLoading: {
    minHeight: 200,
    borderRadius: 22,
    backgroundColor: "#F9EDF1",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    marginBottom: 30,
  },
  galleryLoadingText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  noPhotos: {
    minHeight: 150,
    borderRadius: 22,
    backgroundColor: "#F9EDF1",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    padding: 22,
    marginBottom: 30,
  },
  noPhotosText: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: "center",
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
  labelsSection: {
    marginTop: 32,
    gap: 22,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F7EBF0",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
  },
  chipText: {
    ...typography.caption,
    color: colors.rosewood,
    fontSize: 12,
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
