/** A Steam profile as the lookup endpoint returns it. */
export type SteamProfile = {
  /** The person's SteamID64 (17-digit numeric id). */
  steamId: string;
  /** Steam display name (persona name). */
  name: string;
  /** Absolute URL of the full-size avatar image. */
  avatarUrl: string;
  /** True when the profile is not public. */
  isPrivate: boolean;
  /** Raw Steam `personastate` value (online/busy/away/etc). */
  personaState: number;
  /**
   * How long ago the person went offline, e.g. "3 hours" or "just now", or `null` when they are
   * not offline or Steam didn't say.
   */
  offlineDuration: string | null;
};

/** A Steam profile in the friend list, telling the user's own profile apart from their friends'. */
export type Profile = SteamProfile & {
  /** True when this profile is the current user's profile. */
  isUser: boolean;
};

/**
 * Why a lookup failed:
 * - `invalid-input`: the input is not a vanity name, SteamID64 or profile URL.
 * - `not-found`: no profile matches the input.
 * - `private-list`: the user's own friend list is not visible.
 * - `api-failure`: Steam or Arsenal couldn't be reached or returned an error.
 */
export type LookupErrorCode = "invalid-input" | "not-found" | "private-list" | "api-failure";

/** Result of looking up a Steam identity and its friend list. */
export type LookupResult =
  | {
      /** Discriminator: the lookup succeeded. */
      ok: true;
      /** The resolved user. */
      self: SteamProfile;
      /** The user's friends, not sorted. */
      friends: SteamProfile[];
    }
  | {
      /** Discriminator: the lookup failed. */
      ok: false;
      /** Why the lookup failed. */
      error: LookupErrorCode;
    };
