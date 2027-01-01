import { useEffect, useRef, useState } from "react";
import { findCommonGames } from "./api";
import BackLink from "./BackLink";
import ProfileCard from "./ProfileCard";
import { MIN_SELECTED, useIntersectStore } from "./store";
import type { ExcludedProfile, SteamProfile } from "./types";

/** Props for `ResultsView`. */
type ResultsViewProps = {
  /** People whose library could be read, in the link's order. */
  profiles: SteamProfile[];
};

/**
 * Group + common-games view: shows the whole group pre-selected with its
 * common games, which must already be in the store. Toggling a profile
 * updates the selection without recomputing until the user presses "Update".
 */
export default function ResultsView({ profiles }: ResultsViewProps) {
  /** SteamID64 of the first readable person in the link, who gets the "you" badge. */
  const selfId = profiles[0]?.steamId;
  /** Profiles sorted by display name for rendering. */
  const sortedProfiles = [...profiles].sort((a, b) => a.name.localeCompare(b.name));
  /** Results-step state and actions from the Zustand store. */
  const {
    resultsSelected: selected,
    resultsGames: games,
    resultsExcluded: excluded,
    resultsComputedFor: computedFor,
    resultsLimitHit: limitHit,
    resultsRecomputeFailed: recomputeFailed,
    toggleResult,
    applyRecompute,
    resetResults,
  } = useIntersectStore();
  /** Pending state while an update runs. */
  const [isPending, setIsPending] = useState(false);
  /** Aborts the running update. */
  const updateController = useRef<AbortController | null>(null);

  /**
   * When the user leaves or the link changes, drops a running update and
   * readies the store for a return with the browser's Back or Forward.
   */
  useEffect(
    () => () => {
      updateController.current?.abort();
      resetResults();
    },
    [resetResults],
  );

  /** True when `games` doesn't reflect the current `selected` set. */
  const isStale =
    recomputeFailed ||
    computedFor.size !== selected.size ||
    [...selected].some((id) => !computedFor.has(id));

  /**
   * Finds the common games of the current `selected` set. Not in a transition:
   * React would hold back page navigation until the update finished.
   */
  async function computeGames() {
    const steamIds = [...selected];
    const controller = new AbortController();
    updateController.current = controller;
    setIsPending(true);
    const result = await findCommonGames(steamIds, controller.signal);
    if (controller.signal.aborted) return;
    applyRecompute(steamIds, result);
    setIsPending(false);
  }

  return (
    <>
      {excluded.length > 0 && (
        <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">
          Excluded from the comparison: {excluded.map(describeExclusion).join(", ")}.
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm text-foreground/70">
          {selected.size} / {sortedProfiles.length} selected in group
        </h2>
        <BackLink />
      </div>
      <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {sortedProfiles.map((profile) => (
          <ProfileCard
            key={profile.steamId}
            profile={profile}
            isSelf={profile.steamId === selfId}
            isSelected={selected.has(profile.steamId)}
            onToggle={toggleResult}
          />
        ))}
      </ul>
      {limitHit && (
        <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
          Keep at least {MIN_SELECTED} people selected.
        </p>
      )}

      <div className="mt-8 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm text-foreground/70">{games.length} games in common</h2>
        <button
          type="button"
          onClick={computeGames}
          disabled={isPending || !isStale}
          className="rounded-lg border border-card-border bg-card px-5 py-2 font-medium transition-colors hover:border-foreground/30 disabled:opacity-50"
        >
          {isPending ? "Loading…" : "Update"}
        </button>
      </div>
      {recomputeFailed ? (
        <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">
          Couldn&apos;t update the list. Try again.
        </p>
      ) : games.length === 0 ? (
        <p className="mt-4 text-foreground/70">No games are common to everyone selected.</p>
      ) : (
        <ul
          className={`mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 ${
            isPending ? "opacity-50" : ""
          }`}
        >
          {games.map((game) => (
            <li
              key={game.appId}
              className="flex items-center gap-3 rounded-lg border border-card-border bg-card p-3"
            >
              {game.iconUrl ? (
                // `loading` comes before `src`, or some browsers start loading straight away.
                <img
                  loading="lazy"
                  src={game.iconUrl}
                  alt=""
                  width={32}
                  height={32}
                  className="rounded"
                />
              ) : (
                <div className="h-8 w-8 rounded bg-foreground/10" aria-hidden />
              )}
              <span className="min-w-0 flex-1 truncate">{game.name}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** Human-readable summary of one excluded profile. */
function describeExclusion({ label, reason }: ExcludedProfile): string {
  return reason === "private" ? `${label} (private profile)` : `${label} (unavailable)`;
}
