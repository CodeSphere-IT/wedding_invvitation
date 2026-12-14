export type ApiError = { ok: false; error: string };

/**
 * Sends an authenticated JSON request to one of our API routes.
 * Firebase ID tokens are attached as a bearer token, so the route can verify
 * the caller with the Admin SDK before writing to Firestore.
 */
export async function authedJson<T>(
  url: string,
  token: string | null,
  body: unknown,
  method: "POST" | "PATCH" = "POST",
): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });

  const payload = (await response.json().catch(() => null)) as (T & Partial<ApiError>) | null;

  if (!response.ok) {
    const message =
      payload && typeof payload.error === "string"
        ? payload.error
        : `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return payload as T;
}
