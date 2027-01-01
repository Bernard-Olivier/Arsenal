import { useEffect, useState } from "react";
import { useNavigationType, useSearchParams } from "react-router";
import { findCommonGames } from "./api";
import BackLink from "./BackLink";
import ResultsLoading from "./ResultsLoading";
import ResultsView from "./ResultsView";
import { MIN_SELECTED, useIntersectStore } from "./store";
import type { SteamProfile } from "./types";

/** Parses the `ids` search param into a list without blanks or duplicates. */
function parseIds(raw: string | null): string[] {
  const ids = (raw ?? "").split(",").map((id) => id.trim());
  return [...new Set(ids.filter(Boolean))];
}

/**
 * Steam Intersect step 2: the games owned in common by the people in the
 * link's `ids`. Works without an earlier lookup, so the link can be shared.
 */
export default function ResultsPage() {
  const [searchParams] = useSearchParams();
  const ids = parseIds(searchParams.get("ids"));

  if (ids.length < MIN_SELECTED) {
    return <SelectionRequiredNotice />;
  }

  // The key starts over with a fresh group when the link's ids change.
  const idList = ids.join(",");
  return <Group key={idList} idList={idList} />;
}

/** Shown when the link doesn't carry enough people to compare. */
function SelectionRequiredNotice() {
  return (
    <div className="mt-8">
      <BackLink />
      <p className="mt-4 text-foreground/70">Select at least {MIN_SELECTED} people to compare.</p>
    </div>
  );
}

/** Props for `Group`. */
type GroupProps = {
  /** Comma-separated ids from the link; must not change while mounted. */
  idList: string;
};

/**
 * Looks up the group's common games, then hands off to `ResultsView`. Returning
 * to the last opened group with the browser's Back or Forward shows it straight
 * away, which also lets the scroll position be restored.
 */
function Group({ idList }: GroupProps) {
  const initResults = useIntersectStore((state) => state.initResults);
  const navigationType = useNavigationType();
  /** People of the group being returned to, whose results are still in the store, or `null`. */
  const [returningTo] = useState(() => {
    const { openedGroup } = useIntersectStore.getState();
    // A page load is a POP too, but starts with an empty store.
    return navigationType === "POP" && openedGroup?.idList === idList
      ? openedGroup.group.profiles
      : null;
  });
  /** Outcome of the lookup: the people who could be read, `failed`, or `null` while it runs. */
  const [profiles, setProfiles] = useState<SteamProfile[] | "failed" | null>(returningTo);

  /** Runs the lookup, ignoring the reply once the user has left or the link has changed. */
  useEffect(() => {
    if (returningTo) return;
    const controller = new AbortController();

    async function load() {
      const result = await findCommonGames(idList.split(","), controller.signal);
      if (controller.signal.aborted) return;
      if (!result.ok) {
        setProfiles("failed");
        return;
      }
      // Before the view first renders, so an earlier group never shows.
      initResults(idList, result);
      setProfiles(result.profiles);
    }

    void load();
    return () => controller.abort();
  }, [idList, initResults, returningTo]);

  if (profiles === null) {
    return <ResultsLoading />;
  }

  return (
    <div className="mt-8">
      {profiles === "failed" ? (
        <>
          <BackLink />
          <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">
            None of the selected profiles could be read. Try again, or go back and pick different
            people.
          </p>
        </>
      ) : (
        <ResultsView profiles={profiles} />
      )}
    </div>
  );
}
