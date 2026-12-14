import type { DecodedIdToken } from "firebase-admin/auth";

import { getAdminAuth } from "./admin";

export type AuthFailure = { ok: false; status: number; message: string };
export type AuthSuccess = { ok: true; user: DecodedIdToken };
export type AuthResult = AuthSuccess | AuthFailure;

/**
 * Verifies the `Authorization: Bearer <firebase-id-token>` header on an API
 * request. Clients get the token with `user.getIdToken()` and send it here, so
 * every write is tied to a real signed-in Google account.
 */
export async function requireUser(request: Request): Promise<AuthResult> {
  const auth = getAdminAuth();
  if (!auth) {
    return {
      ok: false,
      status: 503,
      message: "Firebase Admin is not configured on the server.",
    };
  }

  const header = request.headers.get("authorization") ?? "";
  if (!header.toLowerCase().startsWith("bearer ")) {
    return { ok: false, status: 401, message: "Missing bearer token." };
  }

  try {
    const user = await auth.verifyIdToken(header.slice(7).trim());
    return { ok: true, user };
  } catch {
    return { ok: false, status: 401, message: "Invalid or expired token." };
  }
}

export function jsonError(status: number, message: string) {
  return Response.json({ ok: false, error: message }, { status });
}

export function jsonOk<T extends Record<string, unknown>>(data: T, status = 200) {
  return Response.json({ ok: true, ...data }, { status });
}
