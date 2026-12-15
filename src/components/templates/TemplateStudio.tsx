"use client";

import { useEffect, useState } from "react";
import { deleteObject, getDownloadURL, ref, uploadBytesResumable } from "firebase/storage";

import { useAuth } from "@/components/auth/AuthProvider";
import { authedJson } from "@/lib/api";
import { getFirebaseStorage } from "@/lib/firebase/client";
import {
  DEFAULT_CATEGORY,
  MAX_DESCRIPTION_LENGTH,
  MAX_PRICE_LKR,
  MAX_TITLE_LENGTH,
  TEMPLATE_CATEGORIES,
  TEMPLATE_FEATURES,
  categoryLabel,
  featureLabel,
  formatLkr,
  type Template,
  type TemplateCategory,
  type TemplateFeature,
} from "@/lib/templates/schema";
import {
  card,
  eyebrow,
  field,
  label,
  muted,
  notice,
  primaryButton,
  secondaryButton,
  sectionTitle,
} from "@/lib/ui";

type MineResponse = { templates: Template[]; count: number };
type SaveResponse = { template: Template };

type Banner = { kind: "success" | "error" | "warning"; text: string } | null;

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

type Form = {
  title: string;
  description: string;
  category: TemplateCategory;
  price: string;
  features: TemplateFeature[];
  published: boolean;
};

const emptyForm = (): Form => ({
  title: "",
  description: "",
  category: DEFAULT_CATEGORY,
  price: "",
  features: [],
  published: true,
});

function message(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export function TemplateStudio() {
  const { user, getIdToken } = useAuth();

  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [banner, setBanner] = useState<Banner>(null);

  const [form, setForm] = useState<Form>(emptyForm);
  const [imageUrl, setImageUrl] = useState("");
  const [imagePath, setImagePath] = useState("");
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const token = await getIdToken();
        const data = await authedJson<MineResponse>("/api/templates?mine=1", token, undefined, "GET");
        if (!cancelled) setTemplates(data.templates);
      } catch (error) {
        if (cancelled) return;
        setBanner({ kind: "error", text: message(error, "Could not load your designs.") });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [getIdToken]);

  function resetForm() {
    setForm(emptyForm());
    setImageUrl("");
    setImagePath("");
    setEditingId(null);
  }

  async function uploadPreview(file: File) {
    if (!user) return;

    if (!file.type.startsWith("image/")) {
      setBanner({ kind: "error", text: "Please choose an image file." });
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setBanner({ kind: "error", text: "Images must be smaller than 4 MB." });
      return;
    }

    const storage = getFirebaseStorage();
    if (!storage) {
      setBanner({ kind: "error", text: "Firebase Storage is not configured." });
      return;
    }

    setUploading(true);
    setProgress(0);
    setBanner(null);

    const extension = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
    const path = `templates/${user.uid}/design-${Date.now()}.${extension}`;
    const task = uploadBytesResumable(ref(storage, path), file, { contentType: file.type });

    task.on(
      "state_changed",
      (snapshot) =>
        setProgress(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)),
      (error) => {
        setBanner({ kind: "error", text: error.message });
        setUploading(false);
        setProgress(null);
      },
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          setImageUrl(url);
          setImagePath(path);
        } catch (error) {
          setBanner({ kind: "error", text: message(error, "Upload failed.") });
        } finally {
          setUploading(false);
          setProgress(null);
        }
      },
    );
  }

  async function save() {
    const title = form.title.trim();
    if (!title) {
      setBanner({ kind: "error", text: "Give the design a name." });
      return;
    }
    if (!imageUrl || !imagePath) {
      setBanner({ kind: "error", text: "Upload a preview image first." });
      return;
    }

    const price = Number(form.price);
    if (!Number.isFinite(price) || price < 0 || price > MAX_PRICE_LKR) {
      setBanner({ kind: "error", text: `Enter a price in rupees (0 – ${formatLkr(MAX_PRICE_LKR)}).` });
      return;
    }

    setBusy("save");
    setBanner(null);

    const body = {
      title,
      description: form.description.trim(),
      category: form.category,
      priceLkr: price,
      features: form.features,
      imageUrl,
      imagePath,
      published: form.published,
    };

    try {
      const token = await getIdToken();

      if (editingId) {
        const previous = templates.find((item) => item.id === editingId);
        const saved = await authedJson<SaveResponse>(
          "/api/templates",
          token,
          { id: editingId, ...body },
          "PATCH",
        );
        setTemplates((current) =>
          current.map((item) => (item.id === saved.template.id ? saved.template : item)),
        );

        // Replaced preview → drop the old file (best effort).
        if (previous && previous.imagePath && previous.imagePath !== imagePath) {
          void deleteObject(ref(storage(), previous.imagePath)).catch(() => {});
        }

        setBanner({ kind: "success", text: `“${saved.template.title}” updated.` });
      } else {
        const saved = await authedJson<SaveResponse>("/api/templates", token, body);
        setTemplates((current) => [saved.template, ...current]);
        setBanner({
          kind: "success",
          text: `“${saved.template.title}” added — it is live in the public gallery.`,
        });
      }

      resetForm();
    } catch (error) {
      setBanner({ kind: "error", text: message(error, "Could not save the design.") });
    } finally {
      setBusy(null);
    }
  }

  function storage() {
    const instance = getFirebaseStorage();
    if (!instance) throw new Error("Firebase Storage is not configured.");
    return instance;
  }

  async function togglePublished(template: Template) {
    setBusy(template.id);

    try {
      const token = await getIdToken();
      const saved = await authedJson<SaveResponse>(
        "/api/templates",
        token,
        { id: template.id, published: !template.published },
        "PATCH",
      );
      setTemplates((current) =>
        current.map((item) => (item.id === saved.template.id ? saved.template : item)),
      );
      setBanner({
        kind: "success",
        text: saved.template.published
          ? `“${saved.template.title}” is showing in the public gallery.`
          : `“${saved.template.title}” is hidden from the public gallery.`,
      });
    } catch (error) {
      setBanner({ kind: "error", text: message(error, "Could not change the visibility.") });
    } finally {
      setBusy(null);
    }
  }

  async function remove(template: Template) {
    setBusy(template.id);

    try {
      const token = await getIdToken();
      await authedJson<{ id: string }>(
        `/api/templates?id=${encodeURIComponent(template.id)}`,
        token,
        { id: template.id },
        "DELETE",
      );
      setTemplates((current) => current.filter((item) => item.id !== template.id));
      setConfirmId(null);

      if (template.imagePath) {
        void deleteObject(ref(storage(), template.imagePath)).catch(() => {});
      }

      setBanner({ kind: "success", text: `“${template.title}” removed.` });
    } catch (error) {
      setBanner({ kind: "error", text: message(error, "Could not remove the design.") });
    } finally {
      setBusy(null);
    }
  }

  function startEdit(template: Template) {
    setEditingId(template.id);
    setForm({
      title: template.title,
      description: template.description,
      category: template.category,
      price: String(template.priceLkr),
      features: template.features,
      published: template.published,
    });
    setImageUrl(template.imageUrl);
    setImagePath(template.imagePath);
    setBanner(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function toggleFeature(feature: TemplateFeature) {
    setForm((current) => ({
      ...current,
      features: current.features.includes(feature)
        ? current.features.filter((item) => item !== feature)
        : [...current.features, feature],
    }));
  }

  return (
    <div className="space-y-6">
      {banner ? (
        <p className={notice[banner.kind]} role={banner.kind === "error" ? "alert" : "status"}>
          {banner.text}
        </p>
      ) : null}

      <section className={card}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className={eyebrow}>{editingId ? "Edit" : "New design"}</p>
            <h3 className={`mt-1 ${sectionTitle}`}>
              {editingId ? "Update this design" : "Add an invitation design"}
            </h3>
            <p className={`mt-1 ${muted}`}>
              Upload the preview your guests will see, then name it, price it and tag what it
              includes.
            </p>
          </div>
          <a
            href="/templates"
            target="_blank"
            rel="noreferrer"
            className={`${secondaryButton} px-3 py-1.5 text-xs`}
          >
            Public gallery ↗
          </a>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[15rem_minmax(0,1fr)]">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-ink-300">Preview</p>
            <div className="mt-2 overflow-hidden rounded-xl border border-dashed border-ink-200 bg-ivory-50">
              {imageUrl ? (
                // Firebase Storage host is not in next.config images.remotePatterns.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={imageUrl} alt="" className="h-44 w-full object-cover" />
              ) : (
                <div className="grid h-44 place-items-center px-4 text-center text-xs text-ink-300">
                  No image yet
                  <br />
                  PNG or JPG, up to 4 MB
                </div>
              )}
            </div>
            <label
              className={`${secondaryButton} mt-2 w-full cursor-pointer px-3 py-2 text-xs ${
                uploading ? "pointer-events-none opacity-60" : ""
              }`}
            >
              {uploading
                ? `Uploading… ${progress ?? 0}%`
                : imageUrl
                  ? "Replace image"
                  : "Choose image"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={uploading}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) void uploadPreview(file);
                }}
              />
            </label>
          </div>

          <div className="space-y-4">
            <label className={label}>
              Design name
              <input
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
                className={field}
                maxLength={MAX_TITLE_LENGTH}
                placeholder="Ariya Pearl"
                autoComplete="off"
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className={label}>
                Category
                <select
                  value={form.category}
                  onChange={(event) =>
                    setForm({ ...form, category: event.target.value as TemplateCategory })
                  }
                  className={field}
                >
                  {TEMPLATE_CATEGORIES.map((category) => (
                    <option key={category.value} value={category.value}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className={label}>
                Price (Rs)
                <input
                  type="number"
                  min={0}
                  max={MAX_PRICE_LKR}
                  step={100}
                  value={form.price}
                  onChange={(event) => setForm({ ...form, price: event.target.value })}
                  className={field}
                  placeholder="5000"
                  inputMode="numeric"
                />
                <span className="mt-1 block text-xs text-ink-300">
                  {form.price ? formatLkr(Number(form.price) || 0) : "Shown on the card"}
                </span>
              </label>
            </div>

            <label className={label}>
              Short description
              <textarea
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                rows={2}
                maxLength={MAX_DESCRIPTION_LENGTH}
                className={`${field} resize-y`}
                placeholder="A gold-heart pearl seal and a Poruwa"
              />
            </label>

            <div>
              <p className={label}>Every design has</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {TEMPLATE_FEATURES.map((feature) => {
                  const active = form.features.includes(feature.value);
                  return (
                    <button
                      key={feature.value}
                      type="button"
                      onClick={() => toggleFeature(feature.value)}
                      aria-pressed={active}
                      className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                        active
                          ? "bg-petal-600 text-white"
                          : "border border-ink-200 bg-white text-ink-500 hover:border-gold-500/60 hover:text-ink-900"
                      }`}
                    >
                      {feature.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-ink-700">
              <input
                type="checkbox"
                checked={form.published}
                onChange={(event) => setForm({ ...form, published: event.target.checked })}
                className="h-4 w-4 rounded border-ink-300 text-petal-600 focus:ring-petal-400"
              />
              Show in the public gallery
            </label>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void save()}
                disabled={busy === "save" || uploading}
                className={`${primaryButton} w-auto`}
              >
                {busy === "save" ? "Saving…" : editingId ? "Save changes" : "Save design"}
              </button>
              {editingId ? (
                <button
                  type="button"
                  onClick={resetForm}
                  className={`${secondaryButton} px-3 py-1.5 text-xs`}
                >
                  Cancel edit
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <section className={card}>
        <div className="flex items-center justify-between">
          <h3 className={sectionTitle}>My designs</h3>
          <span className="text-xs text-ink-300">
            {templates.length} design{templates.length === 1 ? "" : "s"}
          </span>
        </div>

        {loading ? (
          <p className="mt-4 text-sm text-ink-400">Loading your designs…</p>
        ) : templates.length === 0 ? (
          <p className="mt-4 text-sm text-ink-400">
            No designs yet — add the first one above and it shows up in the public gallery.
          </p>
        ) : (
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {templates.map((template) => (
              <li
                key={template.id}
                className="overflow-hidden rounded-xl border border-ink-200/80 bg-white"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={template.imageUrl} alt="" className="h-36 w-full object-cover" />
                <div className="space-y-2 p-3">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-medium text-ink-900">{template.title}</p>
                    <span
                      className={`ml-auto shrink-0 rounded-full px-2 py-0.5 text-[0.65rem] font-medium ${
                        template.published
                          ? "bg-sage-50 text-sage-700"
                          : "bg-champagne-100 text-gold-800"
                      }`}
                    >
                      {template.published ? "public" : "hidden"}
                    </span>
                  </div>
                  <p className="text-xs text-ink-400">
                    {categoryLabel(template.category)} · {formatLkr(template.priceLkr)}
                  </p>
                  {template.features.length > 0 ? (
                    <p className="text-[0.6875rem] text-ink-300">
                      {template.features.map(featureLabel).join(" · ")}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => startEdit(template)}
                      className={`${secondaryButton} px-2.5 py-1 text-xs`}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void togglePublished(template)}
                      disabled={busy === template.id}
                      className={`${secondaryButton} px-2.5 py-1 text-xs`}
                    >
                      {template.published ? "Hide" : "Publish"}
                    </button>
                    {confirmId === template.id ? (
                      <button
                        type="button"
                        onClick={() => void remove(template)}
                        disabled={busy === template.id}
                        className="rounded-lg bg-petal-700 px-2.5 py-1 text-xs font-medium text-white transition hover:bg-petal-600 disabled:opacity-60"
                      >
                        {busy === template.id ? "Removing…" : "Confirm"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmId(template.id)}
                        className="rounded-lg border border-ink-200 px-2.5 py-1 text-xs font-medium text-ink-500 transition hover:border-petal-400 hover:text-petal-700"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
