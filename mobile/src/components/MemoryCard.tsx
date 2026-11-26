import React, { useState } from "react";
import {
  View,
  Text,
  Pressable,
  Image,
  StyleSheet,
} from "react-native";
import { Feather } from "@expo/vector-icons";

import { colors } from "../theme/colors";
import { typography } from "../theme/typography";
import { formatMemoryDate } from "../utils/formatDate";
import type { Memory } from "../navigation/types";

type Props = {
  memory: Memory;
  onPress: () => void;
  alternate?: boolean;
};

export default function MemoryCard({
  memory,
  onPress,
  alternate = false,
}: Props) {
  const photos = memory.photos ?? [];
  const cover = photos.find((photo) => !!photo.url);
  const [coverFailed, setCoverFailed] = useState(false);

  const showCover = !!cover?.url && !coverFailed;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        alternate && styles.alternateCard,
        pressed && styles.pressed,
      ]}
    >
      {showCover ? (
        <View style={styles.coverWrapper}>
          <Image
            source={{ uri: cover!.url! }}
            style={styles.cover}
            resizeMode="cover"
            onError={() => setCoverFailed(true)}
          />

          {photos.length > 1 && (
            <View style={styles.photoBadge}>
              <Feather name="image" size={11} color="#FFFFFF" />
              <Text style={styles.photoBadgeText}>{photos.length}</Text>
            </View>
          )}
        </View>
      ) : (
        <View style={styles.coverPlaceholder}>
          <Feather name="image" size={19} color={colors.lilac} />
          <Text style={styles.coverPlaceholderText}>No photograph yet</Text>
        </View>
      )}

      <View style={styles.body}>
        <View style={styles.dateRow}>
          <Text style={styles.date}>
            {formatMemoryDate(memory.memory_date)}
          </Text>

          {memory.is_saved && (
            <View style={styles.savedPill}>
              <Feather
                name="bookmark"
                size={10}
                color={colors.rosewood}
              />
              <Text style={styles.savedText}>Saved</Text>
            </View>
          )}
        </View>

        <Text style={styles.title}>{memory.title}</Text>

        {!!memory.story && (
          <Text style={styles.story} numberOfLines={3}>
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
            <Text style={styles.locationText}>{memory.location}</Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
  },
  alternateCard: {
    backgroundColor: "#FBF5F8",
  },
  coverWrapper: {
    position: "relative",
  },
  cover: {
    width: "100%",
    height: 200,
    backgroundColor: "#F4E5EB",
  },
  photoBadge: {
    position: "absolute",
    top: 12,
    right: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(57, 49, 61, 0.55)",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 14,
  },
  photoBadgeText: {
    fontFamily: "DMSans_600SemiBold",
    fontSize: 11,
    color: "#FFFFFF",
  },
  coverPlaceholder: {
    height: 96,
    backgroundColor: "#F9F1F5",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  coverPlaceholderText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 11,
  },
  body: {
    padding: 18,
  },
  dateRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  savedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#F4E5EB",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  savedText: {
    ...typography.caption,
    color: colors.rosewood,
    fontSize: 10,
  },
  date: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  title: {
    fontFamily: "PlayfairDisplay_600SemiBold",
    fontSize: 21,
    lineHeight: 28,
    color: colors.text,
    marginTop: 6,
  },
  story: {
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
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },
});
