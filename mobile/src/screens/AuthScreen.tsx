import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "../auth/AuthContext";
import { colors } from "../theme/colors";
import { typography } from "../theme/typography";

type Mode = "signin" | "signup";

export default function AuthScreen() {
  const insets = useSafeAreaInsets();
  const { signIn, signUp } = useAuth();

  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const isSignUp = mode === "signup";

  function switchMode(next: Mode) {
    if (busy || next === mode) {
      return;
    }

    setMode(next);
    setError("");
  }

  async function handleSubmit() {
    if (busy) {
      return;
    }

    const cleanEmail = email.trim();

    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }

    if (password.length < 8) {
      setError("Your password needs at least 8 characters.");
      return;
    }

    setBusy(true);
    setError("");

    try {
      if (isSignUp) {
        await signUp(cleanEmail, password, name);
      } else {
        await signIn(cleanEmail, password);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingTop: insets.top + 34, paddingBottom: insets.bottom + 30 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.brandRow}>
            <View style={styles.brandIcon}>
              <Feather name="moon" size={18} color={colors.rosewood} />
            </View>
            <Text style={styles.brandText}>RECALL</Text>
          </View>

          <Text style={styles.heading}>Welcome back.</Text>
          <Text style={styles.subtitle}>
            Your memories are private, kept gently, and only yours.
          </Text>

          <LinearGradient
            colors={["#F4DCE7", "#E8DFF2", "#E5E9F6"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.card}
          >
            <View style={styles.toggle}>
              <Pressable
                onPress={() => switchMode("signin")}
                style={[
                  styles.toggleButton,
                  !isSignUp && styles.toggleActive,
                ]}
              >
                <Text
                  style={[
                    styles.toggleText,
                    !isSignUp && styles.toggleTextActive,
                  ]}
                >
                  Sign in
                </Text>
              </Pressable>

              <Pressable
                onPress={() => switchMode("signup")}
                style={[
                  styles.toggleButton,
                  isSignUp && styles.toggleActive,
                ]}
              >
                <Text
                  style={[
                    styles.toggleText,
                    isSignUp && styles.toggleTextActive,
                  ]}
                >
                  Create account
                </Text>
              </Pressable>
            </View>

            {isSignUp && (
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>YOUR NAME</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="What should we call you?"
                  placeholderTextColor="#B3A6B8"
                  autoCapitalize="words"
                  autoComplete="name"
                  style={styles.input}
                  editable={!busy}
                />
              </View>
            )}

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>EMAIL</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor="#B3A6B8"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                keyboardType="email-address"
                style={styles.input}
                editable={!busy}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>PASSWORD</Text>
              <View style={styles.passwordRow}>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="At least 8 characters"
                  placeholderTextColor="#B3A6B8"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete={isSignUp ? "new-password" : "current-password"}
                  style={styles.passwordInput}
                  editable={!busy}
                />

                <Pressable
                  onPress={() => setShowPassword((current) => !current)}
                  hitSlop={10}
                  style={styles.eyeButton}
                >
                  <Feather
                    name={showPassword ? "eye-off" : "eye"}
                    size={18}
                    color={colors.rosewood}
                  />
                </Pressable>
              </View>
            </View>

            {error ? (
              <View style={styles.errorBox}>
                <Feather name="alert-circle" size={15} color="#9B4A5E" />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <Pressable
              onPress={handleSubmit}
              disabled={busy}
              style={({ pressed }) => [
                styles.submitButton,
                (pressed || busy) && styles.submitPressed,
              ]}
            >
              {busy ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <Text style={styles.submitText}>
                    {isSignUp ? "Create my account" : "Sign in"}
                  </Text>
                  <Feather
                    name="arrow-right"
                    size={17}
                    color="#FFFFFF"
                  />
                </>
              )}
            </Pressable>
          </LinearGradient>

          <Text style={styles.note}>
            {isSignUp
              ? "The memories already on this device will move into your new account."
              : "Signed in with the email you used when you created your account."}
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 24,
    flexGrow: 1,
    justifyContent: "center",
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 26,
  },
  brandIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#F4E5EB",
    alignItems: "center",
    justifyContent: "center",
  },
  brandText: {
    fontFamily: "DMSans_600SemiBold",
    fontSize: 11,
    letterSpacing: 2.4,
    color: colors.rosewood,
  },
  heading: {
    ...typography.display,
    color: colors.text,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: 8,
    marginBottom: 26,
    maxWidth: 300,
  },
  card: {
    borderRadius: 26,
    padding: 20,
    overflow: "hidden",
  },
  toggle: {
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.5)",
    borderRadius: 16,
    padding: 4,
    marginBottom: 20,
  },
  toggleButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: "center",
  },
  toggleActive: {
    backgroundColor: "#FFFFFF",
  },
  toggleText: {
    ...typography.button,
    fontSize: 13,
    color: "#7C6C81",
  },
  toggleTextActive: {
    color: colors.text,
  },
  field: {
    marginBottom: 15,
  },
  fieldLabel: {
    fontFamily: "DMSans_600SemiBold",
    fontSize: 9,
    letterSpacing: 1.3,
    color: "#795D75",
    marginBottom: 7,
  },
  input: {
    backgroundColor: "rgba(255,255,255,0.85)",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.9)",
    paddingHorizontal: 14,
    paddingVertical: 13,
    ...typography.body,
    color: colors.text,
  },
  passwordRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.85)",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.9)",
    paddingRight: 10,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 13,
    ...typography.body,
    color: colors.text,
  },
  eyeButton: {
    padding: 4,
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "rgba(255,255,255,0.75)",
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  errorText: {
    ...typography.caption,
    color: "#8B4256",
    flex: 1,
  },
  submitButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    backgroundColor: colors.rosewood,
    borderRadius: 16,
    paddingVertical: 15,
    marginTop: 4,
  },
  submitPressed: {
    opacity: 0.85,
  },
  submitText: {
    ...typography.button,
    color: "#FFFFFF",
    fontSize: 15,
  },
  note: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: 18,
    paddingHorizontal: 12,
  },
});
