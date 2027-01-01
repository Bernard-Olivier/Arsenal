import { ERROR_MESSAGES } from "./errorMessages";
import type { LookupErrorCode, LookupResult, SteamProfile } from "./types";

/** The parts of a lookup response this app reads, from either a success or a ProblemDetails. */
type LookupResponseBody = {
  /** The resolved user; only on success. */
  self?: SteamProfile;
  /** The user's friends; only on success. */
  friends?: SteamProfile[];
  /** Why the lookup failed; only on failure. */
  code?: unknown;
};

/** Returns true when `code` is an error code this app has a message for. */
function isLookupErrorCode(code: unknown): code is LookupErrorCode {
  return typeof code === "string" && Object.hasOwn(ERROR_MESSAGES, code);
}

/**
 * Looks up a Steam identity (vanity name, SteamID64 or profile URL) and its friend list. Never
 * throws: a lost connection or a response it doesn't recognise becomes `api-failure`.
 *
 * @param input Raw identity text the user entered.
 */
export async function lookupProfiles(input: string): Promise<LookupResult> {
  try {
    const response = await fetch("/api/steam-intersect/lookup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ input }),
    });
    const { self, friends, code } = (await response.json()) as LookupResponseBody;
    if (response.ok && self && Array.isArray(friends)) {
      return { ok: true, self, friends };
    }
    return { ok: false, error: isLookupErrorCode(code) ? code : "api-failure" };
  } catch {
    return { ok: false, error: "api-failure" };
  }
}
