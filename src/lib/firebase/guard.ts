/**
 * Firestore calls fail in two very different ways:
 *
 *  - the database answers with an error (permissions, bad document…) — the
 *    caller should see that, and
 *  - the server simply cannot reach Firestore (no internet, a proxy that drops
 *    gRPC, the emulator not running). The SDK retries for ~45 s and then throws
 *    `14 UNAVAILABLE … EHOSTUNREACH`, which is useless in a UI.
 *
 * `withFirestore` turns the second case into a short, actionable message and
 * gives up early instead of leaving the browser spinning for a minute.
 */

export class FirestoreUnavailableError extends Error {
  readonly status = 503;

  constructor(message: string) {
    super(message);
    this.name = "FirestoreUnavailableError";
  }
}

const HINT =
  "Firestore could not be reached from the server. Check this machine's internet connection " +
  "(or run it offline with `npm run firebase:emulators` and FIRESTORE_EMULATOR_HOST=127.0.0.1:8080).";

const NETWORK_CODES = new Set([14, "14", "UNAVAILABLE", "ENOTFOUND", "EHOSTUNREACH", "ECONNREFUSED"]);

function looksLikeNetworkFailure(error: unknown): boolean {
  const code = (error as { code?: unknown })?.code;
  if (typeof code === "number" || typeof code === "string") {
    if (NETWORK_CODES.has(code as never)) return true;
  }

  const text = error instanceof Error ? error.message : String(error);
  return /UNAVAILABLE|EHOSTUNREACH|ENOTFOUND|ECONNREFUSED|ETIMEDOUT|network|socket hang up/i.test(text);
}

export async function withFirestore<T>(
  operation: () => Promise<T>,
  timeoutMs = 8_000,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      operation(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(
            new FirestoreUnavailableError(
              `${HINT} (no answer after ${Math.round(timeoutMs / 1000)}s)`,
            ),
          );
        }, timeoutMs);
      }),
    ]);
  } catch (error) {
    if (error instanceof FirestoreUnavailableError) throw error;
    if (looksLikeNetworkFailure(error)) {
      throw new FirestoreUnavailableError(
        `${HINT} (${(error as { code?: unknown })?.code ?? "network error"})`,
      );
    }
    throw error;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
