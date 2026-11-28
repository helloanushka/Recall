import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import { apiRequest } from "./client";

export type AuthUser = {
  id: number;
  email: string;
  name: string | null;
};

type AuthResponse = {
  token: string;
  user: AuthUser;
};

const TOKEN_KEY = "recall.auth.token";

export async function readStoredToken(): Promise<string | null> {
  try {
    if (Platform.OS === "web") {
      return globalThis.localStorage?.getItem(TOKEN_KEY) ?? null;
    }

    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function storeToken(token: string): Promise<void> {
  try {
    if (Platform.OS === "web") {
      globalThis.localStorage?.setItem(TOKEN_KEY, token);
      return;
    }

    await SecureStore.setItemAsync(TOKEN_KEY, token);
  } catch (error) {
    console.error("TOKEN SAVE ERROR:", error);
  }
}

export async function clearStoredToken(): Promise<void> {
  try {
    if (Platform.OS === "web") {
      globalThis.localStorage?.removeItem(TOKEN_KEY);
      return;
    }

    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch (error) {
    console.error("TOKEN CLEAR ERROR:", error);
  }
}

export function registerAccount(
  email: string,
  password: string,
  name?: string
): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email,
      password,
      name: name?.trim() || null,
    }),
  });
}

export function signIn(email: string, password: string): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
}

export function fetchCurrentUser(): Promise<AuthUser> {
  return apiRequest<AuthUser>("/auth/me");
}

export function signOutRequest(): Promise<{ message: string }> {
  return apiRequest<{ message: string }>("/auth/logout", {
    method: "POST",
  });
}
