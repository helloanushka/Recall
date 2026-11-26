import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  Image,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { File } from "expo-file-system";
import { fetch as expoFetch } from "expo/fetch";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { colors } from "../theme/colors";
import { typography } from "../theme/typography";
import { API_BASE_URL } from "../config";
import { isValidMemoryDate } from "../utils/formatDate";
import { formatLabels, parseLabels } from "../utils/labels";
import type {
  RootStackParamList,
  MemoryPhoto,
} from "../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "EditMemory">;

const MAX_PHOTOS = 5;

export default function EditMemoryScreen({ navigation, route }: Props) {
  const original = route.params.memory;

  const [title, setTitle] = useState(original.title);
  const [story, setStory] = useState(original.story ?? "");
  const [date, setDate] = useState(original.memory_date);
  const [location, setLocation] = useState(original.location ?? "");
  const [people, setPeople] = useState(
    formatLabels(original.people ?? [])
  );
  const [feelings, setFeelings] = useState(
    formatLabels(original.feelings ?? [])
  );
  const [tags, setTags] = useState(
    formatLabels(original.tags ?? [])
  );

  const [photos, setPhotos] = useState<MemoryPhoto[]>(
    original.photos ?? []
  );

  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);

  const busy = saving || photoBusy;

  async function choosePhotos() {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Photo access needed",
          "Allow Recall to access your photos."
        );
        return;
      }

      const remainingSlots = MAX_PHOTOS - photos.length;

      if (remainingSlots <= 0) {
        Alert.alert(
          "Photo limit reached",
          `You can add up to ${MAX_PHOTOS} photos to one memory.`
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        selectionLimit: remainingSlots,
        quality: 0.85,
      });

      if (result.canceled) return;

      setPhotoBusy(true);

      const formData = new FormData();

      result.assets.forEach((asset) => {
        formData.append("photos", new File(asset.uri));
      });

      const response = await expoFetch(
        `${API_BASE_URL}/memories/${original.id}/photos`,
        {
          method: "POST",
          headers: { Accept: "application/json" },
          body: formData,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "The server couldn't add these photos."
        );
      }

      setPhotos(data.photos ?? []);
    } catch (error) {
      console.error("ADD PHOTOS ERROR:", error);

      Alert.alert(
        "Couldn't add photos",
        error instanceof Error ? error.message : "Please try again."
      );
    } finally {
      setPhotoBusy(false);
    }
  }

  function confirmRemovePhoto(photo: MemoryPhoto) {
    Alert.alert(
      "Remove this photo?",
      "The photograph will be deleted from this memory.",
      [
        { text: "Keep it", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => removePhoto(photo),
        },
      ]
    );
  }

  async function removePhoto(photo: MemoryPhoto) {
    setPhotoBusy(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/memories/${original.id}/photos/${photo.id}`,
        { method: "DELETE" }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "The server couldn't remove this photo."
        );
      }

      setPhotos(data.photos ?? []);
    } catch (error) {
      console.error("REMOVE PHOTO ERROR:", error);

      Alert.alert(
        "Couldn't remove photo",
        error instanceof Error ? error.message : "Please try again."
      );
    } finally {
      setPhotoBusy(false);
    }
  }

  async function handleSave() {
    const cleanTitle = title.trim();

    if (!cleanTitle) {
      Alert.alert("Add a title", "Give this memory a name first.");
      return;
    }

    if (!isValidMemoryDate(date)) {
      Alert.alert(
        "Invalid date",
        "Please enter a real date in YYYY-MM-DD format."
      );
      return;
    }

    if (busy) return;

    setSaving(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/memories/${original.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            title: cleanTitle,
            story: story.trim(),
            memory_date: date,
            location: location.trim(),
            people: parseLabels(people),
            feelings: parseLabels(feelings),
            tags: parseLabels(tags),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "The server couldn't update this memory."
        );
      }

      Alert.alert("Memory updated", "Your changes have been saved.", [
        {
          text: "Lovely",
          onPress: () => navigation.goBack(),
        },
      ]);
    } catch (error) {
      console.error("UPDATE MEMORY ERROR:", error);

      Alert.alert(
        "Couldn't update memory",
        error instanceof Error ? error.message : "Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete() {
    Alert.alert(
      "Delete this memory?",
      "This permanently removes the memory and all of its photographs.",
      [
        { text: "Keep it", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: handleDelete,
        },
      ]
    );
  }

  async function handleDelete() {
    setSaving(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/memories/${original.id}`,
        { method: "DELETE" }
      );

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));

        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "The server couldn't delete this memory."
        );
      }

      Alert.alert("Memory deleted", "It has been removed from Recall.", [
        {
          text: "Okay",
          onPress: () => navigation.popToTop(),
        },
      ]);
    } catch (error) {
      console.error("DELETE MEMORY ERROR:", error);

      Alert.alert(
        "Couldn't delete memory",
        error instanceof Error ? error.message : "Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          disabled={busy}
        >
          <Feather name="arrow-left" size={21} color={colors.text} />
        </Pressable>

        <Text style={styles.headerLabel}>EDITING A MEMORY</Text>

        <View style={styles.headerSpacer} />
      </View>

      <Text style={styles.heading}>Refine this memory.</Text>

      <Text style={styles.subtitle}>
        Change the words, or add and remove photographs.
      </Text>

      <Text style={styles.sectionLabel}>PHOTOGRAPHS</Text>

      {photos.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.photoStrip}
        >
          {photos.map((photo) => (
            <View key={photo.id} style={styles.photoWrapper}>
              {photo.url ? (
                <Image
                  source={{ uri: photo.url }}
                  style={styles.selectedPhoto}
                />
              ) : (
                <View
                  style={[styles.selectedPhoto, styles.photoFallback]}
                >
                  <Feather
                    name="image"
                    size={20}
                    color={colors.lilac}
                  />
                </View>
              )}

              <Pressable
                onPress={() => confirmRemovePhoto(photo)}
                style={styles.removePhotoButton}
                disabled={busy}
              >
                <Feather name="x" size={15} color="#FFFFFF" />
              </Pressable>
            </View>
          ))}

          {photos.length < MAX_PHOTOS && (
            <Pressable
              onPress={choosePhotos}
              style={styles.addMorePhoto}
              disabled={busy}
            >
              {photoBusy ? (
                <ActivityIndicator color={colors.rosewood} />
              ) : (
                <Feather
                  name="plus"
                  size={25}
                  color={colors.rosewood}
                />
              )}
              <Text style={styles.addMoreText}>
                {photoBusy ? "Working..." : "Add photo"}
              </Text>
            </Pressable>
          )}
        </ScrollView>
      ) : (
        <Pressable
          onPress={choosePhotos}
          disabled={busy}
          style={styles.emptyPhotos}
        >
          {photoBusy ? (
            <ActivityIndicator color={colors.rosewood} />
          ) : (
            <Feather
              name="image"
              size={25}
              color={colors.rosewood}
            />
          )}

          <Text style={styles.emptyPhotosText}>
            {photoBusy ? "Adding photographs..." : "Add photographs"}
          </Text>
        </Pressable>
      )}

      <Text style={styles.photoNote}>
        Photo changes are saved immediately.
      </Text>

      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>GIVE IT A TITLE</Text>

        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="A day worth remembering..."
          placeholderTextColor="#B5A5AF"
          style={styles.input}
          maxLength={200}
          editable={!busy}
        />
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>TELL YOUR STORY</Text>

        <TextInput
          value={story}
          onChangeText={setStory}
          placeholder="What happened? How did it feel?"
          placeholderTextColor="#B5A5AF"
          style={[styles.input, styles.storyInput]}
          multiline
          textAlignVertical="top"
          editable={!busy}
        />
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>WHEN DID IT HAPPEN?</Text>

        <View style={styles.inputWithIcon}>
          <Feather
            name="calendar"
            size={17}
            color={colors.rosewood}
          />

          <TextInput
            value={date}
            onChangeText={setDate}
            placeholder="YYYY-MM-DD"
            placeholderTextColor="#B5A5AF"
            style={styles.inlineInput}
            editable={!busy}
          />
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>
          WHERE WERE YOU? (OPTIONAL)
        </Text>

        <View style={styles.inputWithIcon}>
          <Feather
            name="map-pin"
            size={17}
            color={colors.rosewood}
          />

          <TextInput
            value={location}
            onChangeText={setLocation}
            placeholder="Add a place"
            placeholderTextColor="#B5A5AF"
            style={styles.inlineInput}
            editable={!busy}
          />
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>WHO WAS THERE? (OPTIONAL)</Text>

        <TextInput
          value={people}
          onChangeText={setPeople}
          placeholder="Asha, Rohan, Mum"
          placeholderTextColor="#B5A5AF"
          style={styles.input}
          editable={!busy}
          autoCapitalize="words"
        />

        <Text style={styles.labelHint}>
          Separate names with commas.
        </Text>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>HOW DID IT FEEL? (OPTIONAL)</Text>

        <TextInput
          value={feelings}
          onChangeText={setFeelings}
          placeholder="Joyful, nostalgic, peaceful"
          placeholderTextColor="#B5A5AF"
          style={styles.input}
          editable={!busy}
        />

        <Text style={styles.labelHint}>
          A few words for the mood of the day.
        </Text>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>TAGS (OPTIONAL)</Text>

        <TextInput
          value={tags}
          onChangeText={setTags}
          placeholder="travel, monsoon, home"
          placeholderTextColor="#B5A5AF"
          style={styles.input}
          editable={!busy}
          autoCapitalize="none"
        />

        <Text style={styles.labelHint}>
          Small labels that help you find this memory later.
        </Text>
      </View>

      <Pressable
        onPress={handleSave}
        disabled={busy}
        style={({ pressed }) => [
          styles.saveButton,
          pressed && !busy && { opacity: 0.85 },
          busy && { opacity: 0.7 },
        ]}
      >
        {saving ? (
          <>
            <ActivityIndicator color="#FFFFFF" />
            <Text style={styles.saveButtonText}>Saving changes...</Text>
          </>
        ) : (
          <>
            <Feather name="check" size={17} color="#FFFFFF" />
            <Text style={styles.saveButtonText}>Save changes</Text>
          </>
        )}
      </Pressable>

      <Pressable
        onPress={confirmDelete}
        disabled={busy}
        style={styles.deleteButton}
      >
        <Feather name="trash-2" size={15} color="#A24B5E" />
        <Text style={styles.deleteText}>Delete this memory</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 22,
    paddingBottom: 45,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 28,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.blush,
    alignItems: "center",
    justifyContent: "center",
  },
  headerLabel: {
    ...typography.caption,
    color: colors.rosewood,
    letterSpacing: 1.5,
  },
  headerSpacer: {
    width: 42,
  },
  heading: {
    ...typography.display,
    color: colors.text,
    fontSize: 32,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: 8,
    marginBottom: 25,
  },
  sectionLabel: {
    ...typography.caption,
    color: colors.rosewood,
    letterSpacing: 1.1,
    marginBottom: 10,
  },
  photoStrip: {
    marginBottom: 4,
  },
  photoWrapper: {
    position: "relative",
    marginRight: 10,
  },
  selectedPhoto: {
    width: 145,
    height: 190,
    borderRadius: 17,
    backgroundColor: "#F4E5EB",
  },
  photoFallback: {
    alignItems: "center",
    justifyContent: "center",
  },
  removePhotoButton: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 27,
    height: 27,
    borderRadius: 14,
    backgroundColor: "rgba(57,49,61,0.72)",
    alignItems: "center",
    justifyContent: "center",
  },
  addMorePhoto: {
    width: 100,
    height: 190,
    borderRadius: 17,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.rose,
    backgroundColor: "#F9F1F5",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  addMoreText: {
    ...typography.caption,
    color: colors.rosewood,
  },
  emptyPhotos: {
    minHeight: 120,
    borderRadius: 20,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.rose,
    backgroundColor: "#F9F1F5",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  emptyPhotosText: {
    ...typography.caption,
    color: colors.rosewood,
  },
  photoNote: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 11,
    marginTop: 10,
    marginBottom: 22,
  },
  fieldGroup: {
    marginBottom: 22,
  },
  fieldLabel: {
    ...typography.caption,
    color: colors.rosewood,
    letterSpacing: 1.1,
    marginBottom: 9,
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 15,
    paddingHorizontal: 16,
    paddingVertical: 15,
    color: colors.text,
    fontFamily: "DMSans_400Regular",
    fontSize: 15,
  },
  labelHint: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 11,
    marginTop: 7,
  },
  storyInput: {
    minHeight: 125,
  },
  inputWithIcon: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 15,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  inlineInput: {
    flex: 1,
    paddingVertical: 15,
    color: colors.text,
    fontFamily: "DMSans_400Regular",
    fontSize: 15,
  },
  saveButton: {
    backgroundColor: colors.rosewood,
    borderRadius: 30,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 10,
    marginTop: 8,
    minHeight: 53,
  },
  saveButtonText: {
    ...typography.button,
    color: "#FFFFFF",
  },
  deleteButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 24,
    paddingVertical: 12,
  },
  deleteText: {
    ...typography.button,
    color: "#A24B5E",
  },
});
