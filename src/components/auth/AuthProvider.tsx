"use client";

import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from "firebase/auth";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { getFirebaseAuth } from "@/lib/firebase/client";
import { isFirebaseConfigured } from "@/lib/firebase/config";

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  configured: boolean;
  error: string | null;
  clearError: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshUser: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Short-lived Firebase ID token for authenticated API calls. */
  getIdToken: () => Promise<string | null>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const ERROR_MESSAGES: Record<string, string> = {
  "auth/invalid-email": "That email address doesn't look right.",
  "auth/missing-password": "Enter your password.",
  "auth/invalid-credential": "Email or password is incorrect.",
  "auth/wrong-password": "Email or password is incorrect.",
  "auth/user-not-found": "No account found with that email.",
  "auth/email-already-in-use": "An account with that email already exists.",
  "auth/weak-password": "Use at least 8 characters for your password.",
  "auth/too-many-requests": "Too many attempts. Please wait a minute and try again.",
  "auth/user-disabled": "This account has been disabled.",
  "auth/popup-closed-by-user": "Sign-in was cancelled.",
  "auth/popup-blocked": "The sign-in popup was blocked — allow popups or open the app in a new tab.",
  "auth/unauthorized-domain":
    "This domain isn't authorised in Firebase (Authentication → Settings → Authorized domains).",
  "auth/operation-not-supported-in-this-environment":
    "Google sign-in needs a normal browser tab — it doesn't work inside an embedded frame.",
  "auth/network-request-failed": "Network error — check your connection and try again.",
};

function describeError(error: unknown): string {
  const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
  if (code && code in ERROR_MESSAGES) return ERROR_MESSAGES[code];
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) return;

    return onAuthStateChanged(
      auth,
      (nextUser) => {
        setUser(nextUser);
        setLoading(false);
      },
      (authError) => {
        setError(describeError(authError));
        setLoading(false);
      },
    );
  }, []);

  const requireAuth = useCallback(() => {
    const auth = getFirebaseAuth();
    if (!auth) {
      setError("Firebase is not configured yet. Add your web config to .env.local.");
      return null;
    }
    return auth;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const auth = requireAuth();
    if (!auth) return;

    setError(null);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });

    try {
      await signInWithPopup(auth, provider);
    } catch (popupError) {
      const code =
        typeof popupError === "object" && popupError && "code" in popupError
          ? String(popupError.code)
          : "";

      if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
        try {
          await signInWithRedirect(auth, provider);
          return;
        } catch (redirectError) {
          setError(describeError(redirectError));
          return;
        }
      }

      const message = describeError(popupError);
      if (message) setError(message);
    }
  }, [requireAuth]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const auth = requireAuth();
      if (!auth) return;
      setError(null);
      try {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } catch (signInError) {
        setError(describeError(signInError));
        throw signInError;
      }
    },
    [requireAuth],
  );

  const signUpWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      const auth = requireAuth();
      if (!auth) return;
      setError(null);
      try {
        const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (name.trim()) {
          await updateProfile(credential.user, { displayName: name.trim() });
          setUser(auth.currentUser);
        }
        await sendEmailVerification(credential.user);
      } catch (signUpError) {
        setError(describeError(signUpError));
        throw signUpError;
      }
    },
    [requireAuth],
  );

  const resetPassword = useCallback(
    async (email: string) => {
      const auth = requireAuth();
      if (!auth) return;
      setError(null);
      try {
        await sendPasswordResetEmail(auth, email.trim());
      } catch (resetError) {
        setError(describeError(resetError));
        throw resetError;
      }
    },
    [requireAuth],
  );

  const resendVerification = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!auth?.currentUser) return;
    setError(null);
    try {
      await sendEmailVerification(auth.currentUser);
    } catch (verificationError) {
      setError(describeError(verificationError));
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!auth?.currentUser) return;
    await auth.currentUser.reload();
    setUser(auth.currentUser);
  }, []);

  const signOut = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!auth) return;
    await firebaseSignOut(auth);
    setError(null);
  }, []);

  const getIdToken = useCallback(async () => {
    if (!user) return null;
    return user.getIdToken();
  }, [user]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      configured: isFirebaseConfigured,
      error,
      clearError: () => setError(null),
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      resetPassword,
      resendVerification,
      refreshUser,
      signOut,
      getIdToken,
    }),
    [
      user,
      loading,
      error,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      resetPassword,
      resendVerification,
      refreshUser,
      signOut,
      getIdToken,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}
