export type ApiError = { ok: false; error: string };

type Method = "GET" | "POST" | "PATCH" | "DELETE";

/**
 * Sends a JSON request to one of our API routes with the Firebase ID token as a
 * bearer token, so the route can verify the caller before touching Firestore.
 */
export async function authedJson<T>(
  url: string,
  token: string | null,
  body?: unknown,
  method: Method = "POST",
): Promise<T> {
  const hasBody = body !== undefined && method !== "GET";

  const response = await fetch(url, {
    method,
    headers: {
      ...(hasBody ? { "content-type": "application/json" } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    ...(hasBody ? { body: JSON.stringify(body) } : {}),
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
