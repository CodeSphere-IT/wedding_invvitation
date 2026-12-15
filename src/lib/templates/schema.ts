/**
 * Wedding invitation designs — `templates/{id}`.
 *
 * The couple adds a design (preview image, name, category, price, features) on
 * `/dashboard/templates`; the public gallery at `/templates` shows every design
 * that is published. Shared by the API route and both pages.
 */

export const TEMPLATE_CATEGORIES = [
  { value: "traditional", label: "Traditional" },
  { value: "seal_envelope", label: "Seal & Envelope" },
  { value: "floral", label: "Floral" },
  { value: "modern", label: "Modern" },
  { value: "hindu_tamil", label: "Hindu & Tamil" },
  { value: "islamic", label: "Islamic" },
  { value: "church", label: "Church" },
  { value: "beach", label: "Beach" },
] as const;

export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number]["value"];

/** What "every design has…" in the gallery filter row means. */
export const TEMPLATE_FEATURES = [
  { value: "music", label: "Music" },
  { value: "editable", label: "Edit it yourself" },
  { value: "cover", label: "Cover page" },
  { value: "video", label: "Video opening" },
  { value: "guest_names", label: "Guest names" },
] as const;

export type TemplateFeature = (typeof TEMPLATE_FEATURES)[number]["value"];

export const DEFAULT_CATEGORY: TemplateCategory = "traditional";

export const MAX_TITLE_LENGTH = 90;
export const MAX_DESCRIPTION_LENGTH = 300;
export const MAX_PRICE_LKR = 5_000_000;
export const MAX_TEMPLATES_PER_USER = 50;
/** How many published designs the public gallery loads. */
export const GALLERY_LIMIT = 100;
/** How many designs `/api/templates?mine=1` returns. */
export const MINE_LIMIT = 100;

/** What the browser sends when saving a design. */
export type TemplateInput = {
  title: string;
  description: string;
  category: TemplateCategory;
  priceLkr: number;
  features: TemplateFeature[];
  /** Storage download URL of the preview image. */
  imageUrl: string;
  /** Storage path, so the upload can be deleted with the design. */
  imagePath: string;
  published: boolean;
};

export type Template = TemplateInput & {
  id: string;
  ownerUid: string;
  ownerName: string;
  createdAt: string | null;
  updatedAt: string | null;
};

export function isTemplateCategory(value: unknown): value is TemplateCategory {
  return TEMPLATE_CATEGORIES.some((category) => category.value === value);
}

export function isTemplateFeature(value: unknown): value is TemplateFeature {
  return TEMPLATE_FEATURES.some((feature) => feature.value === value);
}

export function categoryLabel(value: TemplateCategory): string {
  return TEMPLATE_CATEGORIES.find((category) => category.value === value)?.label ?? value;
}

export function featureLabel(value: TemplateFeature): string {
  return TEMPLATE_FEATURES.find((feature) => feature.value === value)?.label ?? value;
}

/** `5000` → `Rs 5,000` — deterministic on the server and in the browser. */
export function formatLkr(amount: number): string {
  const rounded = Math.max(0, Math.round(amount));
  return `Rs ${rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
}

/** Only Storage download URLs are accepted as previews. */
export function isImageUrl(value: unknown): value is string {
  return typeof value === "string" && value.length <= 1000 && /^https?:\/\/\S+$/i.test(value);
}

export type TemplateValidation =
  | { ok: true; template: TemplateInput }
  | { ok: false; error: string };

function readPrice(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const amount = typeof value === "number" ? value : Number(String(value).trim());
  if (!Number.isFinite(amount) || amount < 0 || amount > MAX_PRICE_LKR) return null;
  return Math.round(amount);
}

function readFeatures(value: unknown): TemplateFeature[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter(isTemplateFeature))];
}

/** Validates a whole design coming in as JSON (used by POST). */
export function normalizeTemplate(input: unknown): TemplateValidation {
  if (typeof input !== "object" || input === null) {
    return { ok: false, error: "The design must be an object." };
  }

  const record = input as Record<string, unknown>;

  const title = typeof record.title === "string" ? record.title.trim() : "";
  if (!title) return { ok: false, error: "Give the design a name." };
  if (title.length > MAX_TITLE_LENGTH) {
    return { ok: false, error: `Names are limited to ${MAX_TITLE_LENGTH} characters.` };
  }

  const description =
    typeof record.description === "string"
      ? record.description.trim().slice(0, MAX_DESCRIPTION_LENGTH)
      : "";

  const category = isTemplateCategory(record.category) ? record.category : DEFAULT_CATEGORY;

  const priceLkr = readPrice(record.priceLkr);
  if (priceLkr === null) {
    return { ok: false, error: `Enter a price in rupees (0 – ${formatLkr(MAX_PRICE_LKR)}).` };
  }

  if (!isImageUrl(record.imageUrl)) {
    return { ok: false, error: "Upload a preview image for the design." };
  }

  if (typeof record.imagePath !== "string" || record.imagePath.length < 3) {
    return { ok: false, error: "The preview image path is missing." };
  }

  return {
    ok: true,
    template: {
      title,
      description,
      category,
      priceLkr,
      features: readFeatures(record.features),
      imageUrl: record.imageUrl,
      imagePath: record.imagePath,
      published: record.published === undefined ? true : Boolean(record.published),
    },
  };
}

export type TemplatePatchResult =
  | { ok: true; patch: Partial<TemplateInput> }
  | { ok: false; error: string };

/** Validates only the fields present — used by PATCH (rename, price, publish…). */
export function normalizeTemplatePatch(input: unknown): TemplatePatchResult {
  if (typeof input !== "object" || input === null) {
    return { ok: false, error: "The design must be an object." };
  }

  const record = input as Record<string, unknown>;
  const patch: Partial<TemplateInput> = {};

  if (record.title !== undefined) {
    const title = typeof record.title === "string" ? record.title.trim() : "";
    if (!title) return { ok: false, error: "Give the design a name." };
    if (title.length > MAX_TITLE_LENGTH) {
      return { ok: false, error: `Names are limited to ${MAX_TITLE_LENGTH} characters.` };
    }
    patch.title = title;
  }

  if (record.description !== undefined) {
    patch.description =
      typeof record.description === "string"
        ? record.description.trim().slice(0, MAX_DESCRIPTION_LENGTH)
        : "";
  }

  if (record.category !== undefined) {
    if (!isTemplateCategory(record.category)) {
      return { ok: false, error: "Pick a category from the list." };
    }
    patch.category = record.category;
  }

  if (record.priceLkr !== undefined) {
    const priceLkr = readPrice(record.priceLkr);
    if (priceLkr === null) {
      return { ok: false, error: `Enter a price in rupees (0 – ${formatLkr(MAX_PRICE_LKR)}).` };
    }
    patch.priceLkr = priceLkr;
  }

  if (record.features !== undefined) {
    patch.features = readFeatures(record.features);
  }

  if (record.imageUrl !== undefined) {
    if (!isImageUrl(record.imageUrl)) {
      return { ok: false, error: "That image URL is not valid." };
    }
    patch.imageUrl = record.imageUrl;
  }

  if (record.imagePath !== undefined) {
    if (typeof record.imagePath !== "string" || record.imagePath.length < 3) {
      return { ok: false, error: "The preview image path is missing." };
    }
    patch.imagePath = record.imagePath;
  }

  if (record.published !== undefined) {
    patch.published = Boolean(record.published);
  }

  if (Object.keys(patch).length === 0) {
    return { ok: false, error: "Nothing to update." };
  }

  return { ok: true, patch };
}
