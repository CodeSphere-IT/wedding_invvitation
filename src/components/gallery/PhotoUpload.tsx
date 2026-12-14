"use client";

import { collection, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { getDownloadURL, ref, uploadBytesResumable } from "firebase/storage";
import Image from "next/image";
import { useEffect, useState } from "react";

import { useAuth } from "@/components/firebase/AuthProvider";
import { authedJson } from "@/lib/api";
import { getFirebaseDb, getFirebaseStorage } from "@/lib/firebase/client";
import type { WeddingPhoto } from "@/lib/firebase/types";

const MAX_BYTES = 8 * 1024 * 1024;

function safeName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, "-").slice(-80);
}

export function PhotoUpload() {
  const { user, configured, getIdToken } = useAuth();
  const [photos, setPhotos] = useState<WeddingPhoto[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const db = getFirebaseDb();
    if (!db) return;

    const photosQuery = query(
      collection(db, "photos"),
      orderBy("createdAt", "desc"),
      limit(24),
    );

    return onSnapshot(photosQuery, (snapshot) => {
      setPhotos(
        snapshot.docs.map((doc) => ({
          id: doc.id,
          ...(doc.data() as Omit<WeddingPhoto, "id">),
        })),
      );
    });
  }, []);

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !user) return;

    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("Images must be smaller than 8 MB.");
      return;
    }

    const storage = getFirebaseStorage();
    if (!storage) {
      setError("Firebase Storage is not configured.");
      return;
    }

    setError(null);
    setProgress(0);

    const path = `wedding-photos/${user.uid}/${Date.now()}-${safeName(file.name)}`;
    const storageRef = ref(storage, path);
    const task = uploadBytesResumable(storageRef, file, { contentType: file.type });

    task.on(
      "state_changed",
      (snapshot) => {
        setProgress(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
      },
      (uploadError) => {
        setError(uploadError.message);
        setProgress(null);
      },
      async () => {
        try {
          const downloadURL = await getDownloadURL(task.snapshot.ref);
          const token = await getIdToken();
          await authedJson<{ id: string }>("/api/photos", token, { storagePath: path, downloadURL });
          setProgress(null);
        } catch (metadataError) {
          setError(
            metadataError instanceof Error ? metadataError.message : "Upload saved, but metadata failed.",
          );
          setProgress(null);
        }
      },
    );
  }

  if (!configured) return null;

  return (
    <div className="space-y-5">
      {user ? (
        <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-dashed border-stone-300 px-4 py-3 text-sm text-stone-600 transition hover:border-rose-400">
          <span>{progress === null ? "Share a photo from the celebration" : `Uploading… ${progress}%`}</span>
          <span className="rounded-full bg-stone-900 px-3 py-1.5 text-xs font-medium text-white">
            Choose image
          </span>
          <input type="file" accept="image/*" onChange={handleFile} className="hidden" disabled={progress !== null} />
        </label>
      ) : (
        <p className="rounded-2xl border border-dashed border-stone-300 p-4 text-sm text-stone-500">
          Sign in to add photos to the guest gallery.
        </p>
      )}

      {error ? <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p> : null}

      {photos.length === 0 ? (
        <p className="text-sm text-stone-400">No photos yet.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((photo) => (
            <li key={photo.id} className="overflow-hidden rounded-xl bg-stone-100">
              <Image
                src={photo.downloadURL}
                alt={photo.caption ?? `Photo by ${photo.displayName}`}
                width={400}
                height={400}
                unoptimized
                className="h-32 w-full object-cover sm:h-40"
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
