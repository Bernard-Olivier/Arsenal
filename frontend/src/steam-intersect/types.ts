/** A Steam profile as the endpoints return it. */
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

/** A game in someone's Steam library. */
export type SteamGame = {
  /** The game's Steam application id. */
  appId: number;
  /** Display name. */
  name: string;
  /** Absolute URL of the icon, or `null` when the game has none. */
  iconUrl: string | null;
};

/** Someone left out of a comparison. */
export type ExcludedProfile = {
  /** Display name if known, otherwise the id from the link. */
  label: string;
  /** Why they were left out: a private profile, or anything else that made them unreadable. */
  reason: "private" | "unavailable";
};

/** A group's common games. */
export type CommonGames = {
  /** People whose library could be read, in the order requested. */
  profiles: SteamProfile[];
  /** Games all of them own, not sorted. */
  games: SteamGame[];
  /** People left out, in the order requested. */
  excluded: ExcludedProfile[];
};

/** Result of comparing the game libraries of a group. */
export type CommonGamesResult =
  | ({
      /** Discriminator: at least one library could be read. */
      ok: true;
    } & CommonGames)
  | {
      /** Discriminator: nothing could be compared. */
      ok: false;
      /** People left out, or `null` when the reply didn't say, e.g. because Arsenal is unreachable. */
      excluded: ExcludedProfile[] | null;
    };
