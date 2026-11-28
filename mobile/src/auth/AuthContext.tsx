import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  clearStoredToken,
  fetchCurrentUser,
  readStoredToken,
  registerAccount,
  signIn,
  signOutRequest,
  storeToken,
  type AuthUser,
} from "../api/auth";
import { setAuthToken, setUnauthorizedHandler } from "../api/client";

type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (
    email: string,
    password: string,
    name?: string
  ) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(async () => {
    setAuthToken(null);
    setUser(null);
    await clearStoredToken();
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession();
    });

    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      const token = await readStoredToken();

      if (!token) {
        if (active) setLoading(false);
        return;
      }

      setAuthToken(token);

      try {
        const currentUser = await fetchCurrentUser();
        if (active) setUser(currentUser);
      } catch {
        setAuthToken(null);
        await clearStoredToken();
      } finally {
        if (active) setLoading(false);
      }
    }

    restoreSession();

    return () => {
      active = false;
    };
  }, []);

  const applySession = useCallback(
    async (token: string, nextUser: AuthUser) => {
      setAuthToken(token);
      await storeToken(token);
      setUser(nextUser);
    },
    []
  );

  const handleSignIn = useCallback(
    async (email: string, password: string) => {
      const response = await signIn(email.trim(), password);
      await applySession(response.token, response.user);
    },
    [applySession]
  );

  const handleSignUp = useCallback(
    async (email: string, password: string, name?: string) => {
      const response = await registerAccount(
        email.trim(),
        password,
        name
      );
      await applySession(response.token, response.user);
    },
    [applySession]
  );

  const handleSignOut = useCallback(async () => {
    try {
      await signOutRequest();
    } catch {
    }

    await clearSession();
  }, [clearSession]);

  const value = useMemo(
    () => ({
      user,
      loading,
      signIn: handleSignIn,
      signUp: handleSignUp,
      signOut: handleSignOut,
    }),
    [user, loading, handleSignIn, handleSignUp, handleSignOut]
  );

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
