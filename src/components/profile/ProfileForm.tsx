"use client";

import { getDownloadURL, ref, uploadBytesResumable } from "firebase/storage";
import { useEffect, useRef, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { authedJson } from "@/lib/api";
import { getFirebaseStorage } from "@/lib/firebase/client";
import type { ProfileResponse } from "@/lib/firebase/types";

const MAX_BYTES = 4 * 1024 * 1024;

type Notice =
  | { kind: "success"; message: string }
  | { kind: "error"; message: string }
  | null;

export function ProfileForm() {
  const { user, getIdToken, refreshUser } = useAuth();
  const [displayName, setDisplayName] = useState(user?.displayName ?? "");
  const [photoURL, setPhotoURL] = useState(user?.photoURL ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const token = await getIdToken();
        const data = await authedJson<ProfileResponse>("/api/profile", token, undefined, "GET");
        if (cancelled) return;
        setEmail(data.profile.email);
        setDisplayName((current) => current || data.profile.displayName);
        setPhotoURL((current) => current || data.profile.photoURL || "");
      } catch {
        // The Auth session still has enough data to edit locally.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [getIdToken]);

  async function save(next: { displayName: string; photoURL: string }) {
    setSaving(true);
    setNotice(null);
    try {
      const token = await getIdToken();
      await authedJson<ProfileResponse>("/api/profile", token, next, "PATCH");
      await refreshUser();
      setNotice({ kind: "success", message: "Profile updated." });
    } catch (error) {
      setNotice({
        kind: "error",
        message: error instanceof Error ? error.message : "Could not save your profile.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handlePhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !user) return;

    if (!file.type.startsWith("image/")) {
      setNotice({ kind: "error", message: "Please choose an image file." });
      return;
    }
    if (file.size > MAX_BYTES) {
      setNotice({ kind: "error", message: "Images must be smaller than 4 MB." });
      return;
    }

    const storage = getFirebaseStorage();
    if (!storage) {
      setNotice({ kind: "error", message: "Firebase Storage is not configured." });
      return;
    }

    setUploading(true);
    setProgress(0);
    setNotice(null);

    const extension = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
    const path = `avatars/${user.uid}/avatar-${Date.now()}.${extension}`;
    const task = uploadBytesResumable(ref(storage, path), file, { contentType: file.type });

    task.on(
      "state_changed",
      (snapshot) => setProgress(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)),
      (error) => {
        setNotice({ kind: "error", message: error.message });
        setUploading(false);
        setProgress(null);
      },
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          setPhotoURL(url);
          await save({ displayName, photoURL: url });
        } catch (error) {
          setNotice({
            kind: "error",
            message: error instanceof Error ? error.message : "Upload failed.",
          });
        } finally {
          setUploading(false);
          setProgress(null);
        }
      },
    );
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void save({ displayName: displayName.trim(), photoURL });
      }}
      className="space-y-6 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-center gap-5">
        {photoURL ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photoURL}
            alt=""
            className="h-20 w-20 rounded-full object-cover ring-1 ring-zinc-200"
          />
        ) : (
          <span className="grid h-20 w-20 place-items-center rounded-full bg-indigo-100 text-xl font-semibold text-indigo-700">
            {(displayName || email || "U").charAt(0).toUpperCase()}
          </span>
        )}

        <div className="space-y-2">
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            disabled={uploading}
            className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-800 transition hover:bg-zinc-50 disabled:opacity-60"
          >
            {uploading ? `Uploading… ${progress ?? 0}%` : "Change photo"}
          </button>
          {photoURL ? (
            <button
              type="button"
              onClick={() => {
                setPhotoURL("");
                void save({ displayName: displayName.trim(), photoURL: "" });
              }}
              className="ml-2 text-xs font-medium text-zinc-500 underline"
            >
              Remove
            </button>
          ) : null}
          <p className="text-xs text-zinc-400">PNG or JPG, up to 4 MB.</p>
        </div>

        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          onChange={handlePhoto}
          className="hidden"
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-sm font-medium text-zinc-700">
          Display name
          <input
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            maxLength={60}
            className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            placeholder="Your name"
          />
        </label>

        <label className="block text-sm font-medium text-zinc-700">
          Email
          <input
            value={email}
            readOnly
            className="mt-1.5 w-full cursor-not-allowed rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-500"
          />
          <span className="mt-1 block text-xs text-zinc-400">
            Email changes go through support — it&apos;s your sign-in identity.
          </span>
        </label>
      </div>

      {notice ? (
        <p
          className={`rounded-lg p-3 text-sm ${
            notice.kind === "success" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
          }`}
        >
          {notice.message}
        </p>
      ) : null}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving || uploading}
          className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save changes"}
        </button>
      </div>
    </form>
  );
}
