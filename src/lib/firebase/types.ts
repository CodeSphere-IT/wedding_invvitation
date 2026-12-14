import type { Timestamp } from "firebase/firestore";

/** `rsvps/{uid}` — one document per signed-in guest. */
export type Rsvp = {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  attending: "yes" | "no" | "maybe";
  guests: number;
  mealPreference?: string;
  message?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
};

/** `wishes/{id}` — public message board. */
export type Wish = {
  id: string;
  uid: string;
  displayName: string;
  photoURL?: string;
  message: string;
  createdAt?: Timestamp | null;
};

/** `photos/{id}` — metadata for an image uploaded to Storage. */
export type WeddingPhoto = {
  id: string;
  uid: string;
  displayName: string;
  storagePath: string;
  downloadURL: string;
  caption?: string;
  createdAt?: Timestamp | null;
};

/** Payments are stored server-side only (`payments/{orderId}`). */
export type Payment = {
  orderId: string;
  uid: string;
  email: string;
  amount: number;
  currency: "LKR";
  purpose: string;
  status: "pending" | "paid" | "failed" | "cancelled";
  provider: "payhere";
  providerPaymentId?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
};

export const ATTENDING_OPTIONS = [
  { value: "yes", label: "Yes, I'll be there" },
  { value: "no", label: "Sorry, I can't make it" },
  { value: "maybe", label: "Hopefully — not sure yet" },
] as const;

export const MEAL_OPTIONS = [
  "No preference",
  "Vegetarian",
  "Vegan",
  "Chicken",
  "Fish",
  "Kids meal",
] as const;
