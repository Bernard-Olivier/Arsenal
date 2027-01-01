import { create } from "zustand";
import type {
  CommonGames,
  CommonGamesResult,
  ExcludedProfile,
  LookupErrorCode,
  LookupResult,
  Profile,
  SteamGame,
} from "./types";

/** Max people (including self) that can be included in the intersection. */
export const MAX_SELECTED = 10;
/** Minimum selections before the user can proceed to results. */
export const MIN_SELECTED = 2;

/** State and actions for the Steam Intersect selection and results steps. */
type IntersectState = {
  /** Raw identity text in the lookup form input (vanity name, SteamID64, or profile URL). */
  identityInput: string;
  /** Error code from the last failed lookup, if any. */
  error: LookupErrorCode | null;
  /** Resolved profiles; sorted with filter matches first. */
  profiles: Profile[] | null;
  /** SteamID64s currently selected. */
  selected: Set<string>;
  /** Name filter applied to the profile list (case-insensitive). */
  filter: string;
  /** True when the user just tried to select beyond the limit. */
  limitHit: boolean;
  /** Sets the lookup form input text. */
  setIdentityInput: (identityInput: string) => void;
  /** Sets the name filter text and sorts matching profiles to the top. */
  setFilter: (filter: string) => void;
  /**
   * Applies a lookup result: on success stores the profiles in name order
   * with self pre-selected; on failure stores the error and clears the
   * profiles.
   */
  applyLookup: (result: LookupResult) => void;
  /** Toggles one profile's selection, enforcing the cap with feedback. */
  toggle: (steamId: string) => void;

  /**
   * The last group opened, with the comma-separated ids from its link, so
   * returning to it with the browser's Back or Forward needs no new lookup.
   */
  openedGroup: { idList: string; group: CommonGames } | null;
  /** SteamID64s currently included in the results comparison. */
  resultsSelected: Set<string>;
  /** Common games in name order, as last computed; empty when that failed. */
  resultsGames: SteamGame[];
  /** People left out of the last computation. */
  resultsExcluded: ExcludedProfile[];
  /**
   * Ids `resultsGames` was last successfully computed for. Used to detect
   * when the selection has changed since, so the Update button re-enables.
   */
  resultsComputedFor: Set<string>;
  /** True when the user just tried to drop the results selection below `MIN_SELECTED`. */
  resultsLimitHit: boolean;
  /** True when the last recompute failed. */
  resultsRecomputeFailed: boolean;
  /** Starts the results step with a newly opened group, everyone selected. */
  initResults: (idList: string, group: CommonGames) => void;
  /** Undoes toggles and updates, so the last opened group is ready to show again. */
  resetResults: () => void;
  /** Toggles one profile in or out of the results comparison, enforcing `MIN_SELECTED`. */
  toggleResult: (steamId: string) => void;
  /**
   * Applies a recompute result for `steamIds`: on success updates the games
   * and marks them current; on failure clears the games. Keeps the previous
   * exclusions when a failure doesn't say who was left out.
   */
  applyRecompute: (steamIds: string[], result: CommonGamesResult) => void;
};

/**
 * Sorts profiles whose name contains `filter` (case-insensitive) to the
 * top, keeping relative order within each group.
 */
function sortByFilter(profiles: Profile[] | null, filter: string): Profile[] | null {
  if (!profiles) return null;
  const needle = filter.trim().toLowerCase();
  const matches = (profile: Profile) => profile.name.toLowerCase().includes(needle);
  return [...profiles.filter(matches), ...profiles.filter((p) => !matches(p))];
}

/** Sorts games by name, in the same order for everyone who opens a shared link. */
function sortByName(games: SteamGame[]): SteamGame[] {
  return [...games].sort((a, b) => a.name.localeCompare(b.name, "en-US"));
}

/** The results step as it starts out for a group, everyone selected. */
function initialResults({ profiles, games, excluded }: CommonGames) {
  const ids = new Set(profiles.map((profile) => profile.steamId));
  return {
    resultsSelected: ids,
    resultsGames: sortByName(games),
    resultsExcluded: excluded,
    resultsComputedFor: ids,
    resultsLimitHit: false,
    resultsRecomputeFailed: false,
  };
}

/** Zustand store backing the Steam Intersect selection and results steps. */
export const useIntersectStore = create<IntersectState>((set) => ({
  identityInput: "",
  error: null,
  profiles: null,
  selected: new Set<string>(),
  filter: "",
  limitHit: false,

  setIdentityInput: (identityInput) => set({ identityInput }),

  setFilter: (filter) =>
    set((state) => ({
      filter,
      profiles: sortByFilter(state.profiles, filter),
    })),

  applyLookup: (result) =>
    set(() => {
      if (!result.ok) {
        return { error: result.error, profiles: null };
      }
      return {
        error: null,
        profiles: [
          { ...result.self, isUser: true },
          ...result.friends.map((friend) => ({ ...friend, isUser: false })),
        ].sort((a, b) => a.name.localeCompare(b.name)),
        selected: new Set([result.self.steamId]),
        limitHit: false,
        filter: "",
      };
    }),

  toggle: (steamId) =>
    set((state) => {
      const next = new Set(state.selected);
      if (next.has(steamId)) {
        next.delete(steamId);
      } else if (next.size >= MAX_SELECTED) {
        return { limitHit: true };
      } else {
        next.add(steamId);
      }
      return { selected: next, limitHit: false };
    }),

  openedGroup: null,
  resultsSelected: new Set<string>(),
  resultsGames: [],
  resultsExcluded: [],
  resultsComputedFor: new Set<string>(),
  resultsLimitHit: false,
  resultsRecomputeFailed: false,

  initResults: (idList, group) => set({ openedGroup: { idList, group }, ...initialResults(group) }),

  resetResults: () => set((state) => (state.openedGroup ? initialResults(state.openedGroup.group) : {})),

  toggleResult: (steamId) =>
    set((state) => {
      const next = new Set(state.resultsSelected);
      if (next.has(steamId)) {
        if (next.size <= MIN_SELECTED) {
          return { resultsLimitHit: true };
        }
        next.delete(steamId);
      } else {
        next.add(steamId);
      }
      return { resultsSelected: next, resultsLimitHit: false };
    }),

  applyRecompute: (steamIds, result) =>
    set((state) => {
      if (!result.ok) {
        return {
          resultsRecomputeFailed: true,
          resultsGames: [],
          resultsExcluded: result.excluded ?? state.resultsExcluded,
        };
      }
      return {
        resultsRecomputeFailed: false,
        resultsGames: sortByName(result.games),
        resultsExcluded: result.excluded,
        resultsComputedFor: new Set(steamIds),
      };
    }),
}));
