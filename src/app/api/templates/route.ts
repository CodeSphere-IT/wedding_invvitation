import { Timestamp } from "firebase-admin/firestore";

import { getAdminDb } from "@/lib/firebase/admin";
import { FirestoreUnavailableError, withFirestore } from "@/lib/firebase/guard";
import { jsonError, jsonOk, requireUser } from "@/lib/firebase/verify";
import {
  DEFAULT_CATEGORY,
  GALLERY_LIMIT,
  MAX_TEMPLATES_PER_USER,
  MINE_LIMIT,
  isTemplateCategory,
  isTemplateFeature,
  normalizeTemplate,
  normalizeTemplatePatch,
  type Template,
  type TemplateFeature,
} from "@/lib/templates/schema";

const COLLECTION = "templates";

function handleRouteError(scope: string, error: unknown) {
  if (error instanceof FirestoreUnavailableError) {
    console.warn(`[${scope}] ${error.message}`);
    return jsonError(503, error.message);
  }
  console.error(`[${scope}]`, error);
  return jsonError(500, "Unexpected server error. Try again in a moment.");
}

function toIso(value: unknown): string | null {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  return null;
}

function serialize(id: string, data: FirebaseFirestore.DocumentData): Template {
  const features = Array.isArray(data.features)
    ? data.features.filter((feature: unknown) => isTemplateFeature(feature))
    : [];

  return {
    id,
    ownerUid: String(data.ownerUid ?? ""),
    ownerName: String(data.ownerName ?? ""),
    title: String(data.title ?? ""),
    description: String(data.description ?? ""),
    category: isTemplateCategory(data.category) ? data.category : DEFAULT_CATEGORY,
    priceLkr: Number(data.priceLkr ?? 0),
    features: features as TemplateFeature[],
    imageUrl: String(data.imageUrl ?? ""),
    imagePath: String(data.imagePath ?? ""),
    published: Boolean(data.published),
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

/** Newest first — `createdAt` is a Timestamp, so compare it through ISO strings. */
function newestFirst(a: Template, b: Template): number {
  return (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
}

/**
 * `GET /api/templates` — the public gallery (published designs only).
 * `GET /api/templates?mine=1` — every design of the caller (needs the bearer token).
 */
export async function GET(request: Request) {
  const db = getAdminDb();
  if (!db) return jsonError(503, "Firestore is not configured on the server.");

  const mine = new URL(request.url).searchParams.get("mine") === "1";

  if (mine) {
    const auth = await requireUser(request);
    if (!auth.ok) return jsonError(auth.status, auth.message);

    try {
      const snapshot = await withFirestore(() =>
        db
          .collection(COLLECTION)
          .where("ownerUid", "==", auth.user.uid)
          .limit(MINE_LIMIT)
          .get(),
      );

      const templates = snapshot.docs
        .map((doc) => serialize(doc.id, doc.data()))
        .sort(newestFirst);

      return jsonOk({ templates, count: templates.length });
    } catch (error) {
      return handleRouteError("api/templates:GET(mine)", error);
    }
  }

  try {
    // Filtering by `published` only keeps the automatic single-field index in play.
    const snapshot = await withFirestore(() =>
      db.collection(COLLECTION).where("published", "==", true).limit(GALLERY_LIMIT).get(),
    );

    const templates = snapshot.docs
      .map((doc) => serialize(doc.id, doc.data()))
      .sort(newestFirst);

    return jsonOk({ templates, count: templates.length });
  } catch (error) {
    return handleRouteError("api/templates:GET", error);
  }
}

/** Adds one design for the caller. */
export async function POST(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return jsonError(auth.status, auth.message);

  const db = getAdminDb();
  if (!db) return jsonError(503, "Firestore is not configured on the server.");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "Invalid JSON body.");
  }

  const parsed = normalizeTemplate(body);
  if (!parsed.ok) return jsonError(400, parsed.error);

  // The preview must live in the caller's own Storage folder.
  const prefix = `templates/${auth.user.uid}/`;
  if (!parsed.template.imagePath.startsWith(prefix)) {
    return jsonError(400, `Preview images must be uploaded under ${prefix}`);
  }

  const now = Timestamp.now();
  const ownerName =
    auth.user.name?.trim() || (auth.user.email ?? "A couple").split("@")[0];

  try {
    const existing = await withFirestore(() =>
      db.collection(COLLECTION).where("ownerUid", "==", auth.user.uid).limit(
        MAX_TEMPLATES_PER_USER + 1,
      ).get(),
    );

    if (existing.size >= MAX_TEMPLATES_PER_USER) {
      return jsonError(
        400,
        `You can keep ${MAX_TEMPLATES_PER_USER} designs — delete one to add another.`,
      );
    }

    const ref = db.collection(COLLECTION).doc();
    const record = {
      ...parsed.template,
      ownerUid: auth.user.uid,
      ownerName,
      createdAt: now,
      updatedAt: now,
    };

    await withFirestore(() => ref.set(record));

    return jsonOk({ template: serialize(ref.id, record) }, 201);
  } catch (error) {
    return handleRouteError("api/templates:POST", error);
  }
}

/** Renames / reprices / republishes one design — owner only. */
export async function PATCH(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return jsonError(auth.status, auth.message);

  const db = getAdminDb();
  if (!db) return jsonError(503, "Firestore is not configured on the server.");

  let body: { id?: unknown } & Record<string, unknown>;
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonError(400, "Invalid JSON body.");
  }

  if (typeof body.id !== "string" || !body.id) {
    return jsonError(400, "`id` must be the design document id.");
  }

  const { id, ...fields } = body;
  const parsed = normalizeTemplatePatch(fields);
  if (!parsed.ok) return jsonError(400, parsed.error);

  if (
    parsed.patch.imagePath !== undefined &&
    !parsed.patch.imagePath.startsWith(`templates/${auth.user.uid}/`)
  ) {
    return jsonError(400, "Preview images must live in your own Storage folder.");
  }

  const ref = db.collection(COLLECTION).doc(id);

  try {
    const snapshot = await withFirestore(() => ref.get());
    if (!snapshot.exists) return jsonError(404, "That design no longer exists.");

    const ownerUid = String(snapshot.data()?.ownerUid ?? "");
    if (ownerUid !== auth.user.uid) {
      return jsonError(403, "That design belongs to another account.");
    }

    const patch = { ...parsed.patch, updatedAt: Timestamp.now() };
    await withFirestore(() => ref.update(patch));

    return jsonOk({ template: serialize(id, { ...snapshot.data(), ...patch }) });
  } catch (error) {
    return handleRouteError("api/templates:PATCH", error);
  }
}

/** Removes one design — `DELETE /api/templates?id=…` (owner only). */
export async function DELETE(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return jsonError(auth.status, auth.message);

  const db = getAdminDb();
  if (!db) return jsonError(503, "Firestore is not configured on the server.");

  let id = new URL(request.url).searchParams.get("id") ?? "";
  if (!id) {
    try {
      const body = (await request.json()) as { id?: unknown };
      if (typeof body.id === "string") id = body.id;
    } catch {
      // No body — the validation below reports it.
    }
  }

  if (!id) return jsonError(400, "`id` must be the design document id.");

  const ref = db.collection(COLLECTION).doc(id);

  try {
    const snapshot = await withFirestore(() => ref.get());
    if (!snapshot.exists) return jsonError(404, "That design no longer exists.");

    if (String(snapshot.data()?.ownerUid ?? "") !== auth.user.uid) {
      return jsonError(403, "That design belongs to another account.");
    }

    const imagePath = String(snapshot.data()?.imagePath ?? "");
    await withFirestore(() => ref.delete());

    return jsonOk({ id, imagePath, deleted: true });
  } catch (error) {
    return handleRouteError("api/templates:DELETE", error);
  }
}
