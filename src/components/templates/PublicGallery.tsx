"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { APP_NAME, FOOTER_NOTE } from "@/lib/brand";
import {
  TEMPLATE_CATEGORIES,
  categoryLabel,
  featureLabel,
  formatLkr,
  type Template,
  type TemplateCategory,
} from "@/lib/templates/schema";

type GalleryResponse = { templates: Template[]; count: number };

export function PublicGallery() {
  const { user } = useAuth();

  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<"all" | TemplateCategory>("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const response = await fetch("/api/templates");
        const payload = (await response.json().catch(() => null)) as
          | (GalleryResponse & { ok?: boolean; error?: string })
          | null;

        if (!response.ok) {
          throw new Error(payload?.error ?? `Request failed with status ${response.status}`);
        }
        if (!cancelled) setTemplates(payload?.templates ?? []);
      } catch (loadError) {
        if (cancelled) return;
        setError(
          loadError instanceof Error ? loadError.message : "Could not load the designs.",
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const template of templates) {
      map.set(template.category, (map.get(template.category) ?? 0) + 1);
    }
    return map;
  }, [templates]);

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();

    return templates.filter((template) => {
      if (category !== "all" && template.category !== category) return false;
      if (!needle) return true;
      return (
        template.title.toLowerCase().includes(needle) ||
        template.description.toLowerCase().includes(needle) ||
        categoryLabel(template.category).toLowerCase().includes(needle)
      );
    });
  }, [templates, category, search]);

  const categories = TEMPLATE_CATEGORIES.filter((item) => (counts.get(item.value) ?? 0) > 0);

  return (
    <div className="vowora-canvas relative isolate min-h-screen">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="vowora-flowers vowora-flowers-soft" />
        <div className="vowora-flowers vowora-flowers-faint" />
      </div>

      <header className="sticky top-0 z-20 border-b border-ink-200 bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-gold-400 to-gold-600 text-sm font-bold text-white shadow-sm">
              {APP_NAME.charAt(0)}
            </span>
            <span className="font-serif text-base font-semibold uppercase tracking-[0.18em] text-ink-900">
              {APP_NAME}
            </span>
          </Link>

          <span className="ml-1 hidden text-xs uppercase tracking-[0.18em] text-ink-300 sm:inline">
            Invitation designs
          </span>

          <div className="ml-auto flex items-center gap-2">
            {user ? (
              <Link
                href="/dashboard/templates"
                className="rounded-lg bg-petal-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-petal-700"
              >
                Add your design
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-lg border border-ink-200 px-3 py-2 text-xs font-medium text-ink-900 transition hover:border-gold-500/60"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="rounded-lg bg-petal-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-petal-700"
                >
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-gold-700">
            The gallery
          </p>
          <h1 className="mt-2 font-serif text-3xl tracking-tight text-ink-900 sm:text-4xl">
            Wedding invitation designs
          </h1>
          <p className="mt-3 text-sm text-ink-500">
            Every design here was added by a couple using {APP_NAME}. Pick a favourite, or sign
            in and show off your own.
          </p>
          <p className="mt-2 text-sm text-ink-400">
            New here?{" "}
            <a
              href="/templates/index.html"
              className="font-medium text-petal-600 underline-offset-2 hover:text-petal-700 hover:underline"
            >
              See the three animated starter designs ↗
            </a>
          </p>
        </div>

        {error ? (
          <p className="mt-6 rounded-lg bg-champagne-100 p-3 text-sm text-gold-800">{error}</p>
        ) : null}

        <div className="mt-8 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCategory("all")}
            aria-pressed={category === "all"}
            className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
              category === "all"
                ? "bg-petal-600 text-white"
                : "border border-ink-200 bg-white text-ink-500 hover:border-gold-500/60 hover:text-ink-900"
            }`}
          >
            All designs · {templates.length}
          </button>

          {categories.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setCategory(item.value)}
              aria-pressed={category === item.value}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                category === item.value
                  ? "bg-petal-600 text-white"
                  : "border border-ink-200 bg-white text-ink-500 hover:border-gold-500/60 hover:text-ink-900"
              }`}
            >
              {item.label} · {counts.get(item.value) ?? 0}
            </button>
          ))}

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search designs or colours"
            aria-label="Search designs"
            className="ml-auto w-full rounded-full border border-ink-200 bg-white px-4 py-2 text-xs text-ink-900 outline-none transition placeholder:text-ink-300 focus:border-gold-500 focus:ring-2 focus:ring-gold-300/50 sm:w-64"
          />
        </div>

        {loading ? (
          <p className="mt-10 text-sm text-ink-400">Loading the gallery…</p>
        ) : visible.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-ink-200 bg-white/70 p-10 text-center">
            <p className="font-serif text-lg text-ink-900">
              {templates.length === 0 ? "No designs yet" : "Nothing matches that filter"}
            </p>
            <p className="mx-auto mt-2 max-w-sm text-sm text-ink-500">
              {templates.length === 0
                ? "Sign in and add the first invitation design — it appears here for everyone."
                : "Try another category or clear the search."}
            </p>
            <Link
              href={user ? "/dashboard/templates" : "/login"}
              className="mt-4 inline-flex rounded-lg bg-petal-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-petal-700"
            >
              {user ? "Add your design" : "Sign in to add a design"}
            </Link>
          </div>
        ) : (
          <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((template) => (
              <li
                key={template.id}
                className="group overflow-hidden rounded-2xl border border-ink-200/80 bg-white shadow-[0_1px_2px_rgba(47,42,38,0.04)] transition hover:border-gold-500/50 hover:shadow-[0_18px_36px_-30px_rgba(47,42,38,0.5)]"
              >
                <div className="overflow-hidden bg-blush-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={template.imageUrl}
                    alt={template.title}
                    className="h-52 w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                    loading="lazy"
                  />
                </div>
                <div className="space-y-2 p-4">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink-900">{template.title}</p>
                      <p className="truncate text-xs text-ink-400">
                        {template.description || categoryLabel(template.category)}
                      </p>
                    </div>
                    <span className="ml-auto shrink-0 rounded-full bg-ivory-200 px-2 py-0.5 text-[0.65rem] font-medium text-ink-500">
                      {categoryLabel(template.category)}
                    </span>
                  </div>

                  {template.features.length > 0 ? (
                    <p className="text-[0.6875rem] uppercase tracking-[0.12em] text-ink-300">
                      {template.features.map(featureLabel).join(" · ")}
                    </p>
                  ) : null}

                  <div className="flex items-center justify-between pt-1">
                    <p className="text-sm font-semibold text-petal-700">
                      {formatLkr(template.priceLkr)}
                    </p>
                    <p className="truncate text-[0.6875rem] text-ink-300">
                      by {template.ownerName || "a couple"}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>

      <footer className="mx-auto w-full max-w-6xl px-4 pb-10 text-xs text-ink-400 sm:px-6">
        {FOOTER_NOTE}
      </footer>
    </div>
  );
}
