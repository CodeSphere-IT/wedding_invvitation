import type { Timestamp } from "firebase/firestore";

/** `users/{uid}` — mirrored from Firebase Auth, editable from the dashboard. */
export type UserProfile = {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  /** E.164 phone number (`+94771234567`), used for SMS. */
  phone?: string | null;
  role: "user" | "admin";
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
};

export type ProfileResponse = {
  profile: {
    uid: string;
    email: string;
    displayName: string;
    photoURL: string | null;
    phone: string | null;
    role: "user" | "admin";
    createdAt: string | null;
    updatedAt: string | null;
  };
};
