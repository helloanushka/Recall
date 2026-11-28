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
import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import { File } from "expo-file-system";
import { fetch as expoFetch } from "expo/fetch";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { colors } from "../theme/colors";
import { typography } from "../theme/typography";
import { API_BASE_URL } from "../config";
import { getAuthToken } from "../api/client";
import { isValidMemoryDate } from "../utils/formatDate";
import { parseLabels } from "../utils/labels";
import type { RootStackParamList } from "../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "AddMemory">;

const MAX_PHOTOS = 5;

export default function AddMemoryScreen({ navigation }: Props) {
  const [photos, setPhotos] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [title, setTitle] = useState("");
  const [story, setStory] = useState("");
  const [date, setDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [location, setLocation] = useState("");
  const [people, setPeople] = useState("");
  const [feelings, setFeelings] = useState("");
  const [tags, setTags] = useState("");
  const [saving, setSaving] = useState(false);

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

      if (!result.canceled) {
        setPhotos((current) => [
          ...current,
          ...result.assets,
        ].slice(0, MAX_PHOTOS));
      }
    } catch (error) {
      console.error("PHOTO PICKER ERROR:", error);

      Alert.alert(
        "Something went wrong",
        "We couldn't open your photo gallery."
      );
    }
  }

  function removePhoto(indexToRemove: number) {
    setPhotos((current) =>
      current.filter((_, index) => index !== indexToRemove)
    );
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

    if (saving) return;

    setSaving(true);

    try {
      const formData = new FormData();

      formData.append("title", cleanTitle);
      formData.append("story", story.trim());
      formData.append("memory_date", date);
      formData.append("location", location.trim());

      parseLabels(people).forEach((name) =>
        formData.append("people", name)
      );
      parseLabels(feelings).forEach((name) =>
        formData.append("feelings", name)
      );
      parseLabels(tags).forEach((name) =>
        formData.append("tags", name)
      );

      photos.forEach((photo) => {
        const file = new File(photo.uri);
        formData.append("photos", file);
      });

      const token = getAuthToken();
      const headers: Record<string, string> = {
        Accept: "application/json",
      };

      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const response = await expoFetch(
        `${API_BASE_URL}/memories/with-photos`,
        {
          method: "POST",
          headers,
          body: formData,
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof result.detail === "string"
            ? result.detail
            : "The server couldn't save this memory."
        );
      }

      Alert.alert(
        "Memory saved!",
        `${result.memory.title} has been saved with ${result.photos.length} photo(s) in Recall.`,
        [
          {
            text: "Lovely",
            onPress: () => navigation.goBack(),
          },
        ]
      );
    } catch (error) {
      console.error("SAVE MEMORY ERROR:", error);

      const message =
        error instanceof Error
          ? error.message
          : "Please try again.";

      Alert.alert(
        "Couldn't save memory",
        `${message}\n\nCheck that your backend is running and your phone is connected to the same Wi-Fi.`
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
          disabled={saving}
        >
          <Feather name="arrow-left" size={21} color={colors.text} />
        </Pressable>

        <Text style={styles.headerLabel}>A NEW CHAPTER</Text>

        <View style={styles.headerSpacer} />
      </View>

      <Text style={styles.heading}>Keep this moment.</Text>

      <Text style={styles.subtitle}>
        Some things deserve a place in your story.
      </Text>

      <Pressable
        onPress={choosePhotos}
        style={styles.photoArea}
        disabled={saving}
      >
        {photos.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
          >
            {photos.map((photo, index) => (
              <View
                key={`${photo.uri}-${index}`}
                style={styles.photoWrapper}
              >
                <Image
                  source={{ uri: photo.uri }}
                  style={styles.selectedPhoto}
                />

                <Pressable
                  onPress={() => removePhoto(index)}
                  style={styles.removePhotoButton}
                  disabled={saving}
                >
                  <Feather name="x" size={15} color="#FFFFFF" />
                </Pressable>
              </View>
            ))}

            {photos.length < MAX_PHOTOS && (
              <View style={styles.addMorePhoto}>
                <Feather
                  name="plus"
                  size={25}
                  color={colors.rosewood}
                />
                <Text style={styles.addMoreText}>Add photo</Text>
              </View>
            )}
          </ScrollView>
        ) : (
          <LinearGradient
            colors={["#F5E2EA", "#E8E2F4"]}
            style={styles.photoPlaceholder}
          >
            <View style={styles.photoIcon}>
              <Feather
                name="image"
                size={27}
                color={colors.rosewood}
              />
            </View>

            <Text style={styles.photoTitle}>
              Add your photographs
            </Text>

            <Text style={styles.photoHint}>
              Choose up to 5 photos from your gallery
            </Text>

            <Text style={styles.photoAction}>
              CHOOSE PHOTOS +
            </Text>
          </LinearGradient>
        )}
      </Pressable>

      {photos.length > 0 && (
        <View style={styles.photoControls}>
          <Text style={styles.photoCount}>
            {photos.length} of {MAX_PHOTOS} photos selected
          </Text>

          <Pressable
            onPress={() => setPhotos([])}
            disabled={saving}
            style={styles.clearPhotos}
          >
            <Text style={styles.clearPhotosText}>Remove all</Text>
          </Pressable>
        </View>
      )}

      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>GIVE IT A TITLE</Text>

        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="A day worth remembering..."
          placeholderTextColor="#B5A5AF"
          style={styles.input}
          maxLength={200}
          editable={!saving}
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
          editable={!saving}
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
            editable={!saving}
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
            editable={!saving}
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
          editable={!saving}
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
          editable={!saving}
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
          editable={!saving}
          autoCapitalize="none"
        />

        <Text style={styles.labelHint}>
          Small labels that help you find this memory later.
        </Text>
      </View>

      <Pressable
        onPress={handleSave}
        disabled={saving}
        style={({ pressed }) => [
          styles.saveButton,
          pressed && !saving && { opacity: 0.85 },
          saving && { opacity: 0.7 },
        ]}
      >
        {saving ? (
          <>
            <ActivityIndicator color="#FFFFFF" />
            <Text style={styles.saveButtonText}>
              Saving your memory...
            </Text>
          </>
        ) : (
          <>
            <Feather name="heart" size={17} color="#FFFFFF" />
            <Text style={styles.saveButtonText}>
              Save this memory
            </Text>
          </>
        )}
      </Pressable>

      <Text style={styles.bottomNote}>
        A little piece of your story, kept safe.
      </Text>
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
  photoArea: {
    marginBottom: 25,
  },
  photoPlaceholder: {
    minHeight: 205,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  photoIcon: {
    width: 55,
    height: 55,
    borderRadius: 28,
    backgroundColor: "rgba(255,255,255,0.7)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 13,
  },
  photoTitle: {
    ...typography.subheading,
    color: colors.text,
  },
  photoHint: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 5,
  },
  photoAction: {
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 1.2,
    color: colors.rosewood,
    marginTop: 16,
  },
  photoWrapper: {
    position: "relative",
    marginRight: 10,
  },
  selectedPhoto: {
    width: 145,
    height: 190,
    borderRadius: 17,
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
  photoControls: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: -13,
    marginBottom: 24,
  },
  photoCount: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  clearPhotos: {
    paddingVertical: 5,
    paddingHorizontal: 8,
  },
  clearPhotosText: {
    ...typography.caption,
    color: colors.rosewood,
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
  bottomNote: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: 17,
  },
});