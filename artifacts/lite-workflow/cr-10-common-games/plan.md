# cr-10 - Common games
**Base commit**: 8cce62fe67d2dc7c592dc672fa9fdd5149862e74

## Plan
Port the game library call and the comparison rules to the backend, and serve them through one endpoint. Port the results page to React. Extend the fake Steam with game libraries for xUnit and Playwright.

Decisions:
- **Endpoint**: `POST /api/steam-intersect/common-games`, so ids stay out of addresses and logs. Failures are ProblemDetails with a `code`, as in lookup, and also list who was excluded.
- **Exclusions**: a hidden library is `private` on a private profile and `unavailable` on a public one. A failed library call and an id without a profile are also `unavailable`. The label is the display name, or the raw id when there is no profile.
- **Malformed ids**: an id that isn't 17 digits (`SteamIdentity.IsSteamId64`) is never sent to Steam. It is listed as `unavailable` under its raw text, and the rest carry on.
- **Many ids**: no cap on ids. Profiles are fetched in batches of 100, as `GetProfilesAsync` already does. At most 10 library calls run at once per request. The request body is limited to 1 MB, as Next.js does today.
- **Cache**: libraries are kept for 5 minutes under `steam:owned-games:{id}`, including null (hidden) ones. Failures are never cached.
- **Order**: the backend keeps the order of the ids for profiles and exclusions, and the first readable person's library order for games. The browser sorts games with `localeCompare(other.name, "en-US")`, so games with equal names stay in today's order.
- **Nameless games**: a game Steam sends without a name gets an empty name, and the library stays readable.
- **Loading**: never an async `startTransition`, which freezes navigation. The results content is keyed by the link's ids in order, so different ids remount it. The initial load and Update each use plain pending state and an `AbortController` aborted on unmount, and check the signal before applying a reply.
- **Failed update**: shows the message and "0 games in common", and Update stays enabled. Exclusions sent with the failure replace the excluded line; without any (Arsenal unreachable), the line stays as it was.
- **Long links**: ASP.NET Core's 8 KB limit on the request line stays (about 450 ids).
- **Test identities**: the fake's made-up people only. Never copy ids or vanity names from the old tests, which appear to hold a real person's.

## API Design
* **`POST /api/steam-intersect/common-games`** - body `{"steamIds":["..."]}`. Ids are trimmed; blank, null and duplicate ones are ignored. One id is accepted: the minimum of 2 is a page rule.
  - Success: 200 with `{ profiles, games, excluded }`. `profiles` has the same shape as in lookup. `games` holds `{ appId, name, iconUrl }`, with a null `iconUrl` when Steam has no icon. `excluded` holds `{ label, reason }`, with reason `private` or `unavailable`.
  - Failure: ProblemDetails with one of these codes:
    - `invalid-input` (400): ids missing, null or all blank. No `excluded`.
    - `none-readable` (422): nobody's library could be read. Has `excluded`.
    - `api-failure` (502): the profile call failed or there is no API key. Has `excluded`, with every id as `unavailable` under its raw id.
* **Domain `Steam/SteamGame`** - app id, name and icon address.
* **Application `ISteamClient.GetOwnedGamesAsync`** - returns `SteamResult<IReadOnlyList<SteamGame>?>`; null means the library is hidden.
* **Application `SteamIntersect/`** - `CommonGames` (the comparison), `CommonGamesResult` (success or failure, as a closed record like `LookupResult`) and `ExcludedProfile` with its reason.
* **`frontend/src/steam-intersect/api.ts`** - adds the common-games call. Takes an abort signal and never throws. Returns success, or a failure with the exclusions or null when the reply has none.
* **`frontend/src/steam-intersect/store.ts`** - adds the `results*` members, `initResults`, `toggleResult` and `applyRecompute`.

## Context
* **`src/app/steam-intersect/_lib/getCommonGames.ts`** - the rules to port. An empty library is readable and counts; only null is excluded. One readable person is still a success.
* **`src/app/_lib/steam/client.ts`** - `getOwnedGames` calls `/IPlayerService/GetOwnedGames/v1/` with `steamid` and `include_appinfo=true`. No `games` field means null. Icons are `https://media.steampowered.com/steamcommunity/public/images/apps/{appid}/{img_icon_url}.jpg`, or null when the hash is empty or missing.
* **`src/app/steam-intersect/results/page.tsx`** - wording, and reading the link: first `ids` parameter, split on commas, drop blanks and duplicates; trimming is new. The content sits in a `mt-8` wrapper. Fewer than 2 ids shows the notice, and must send no request.
* **`src/app/steam-intersect/results/loading.tsx`** - shown inside the tool layout, under its heading and without the `mt-8` wrapper. It nests a second `<main>`; use a `<div>` with the same classes.
* **`src/app/steam-intersect/_components/{ResultsView,BackLink}.tsx`** - markup to port. Use `<img>` with the same size and class instead of `next/image`, loaded lazily with `loading` before `src`, as in `ProfileCard.tsx`. The "you" badge goes to the first profile in the reply.
* **`src/app/steam-intersect/store.ts`** - the `results*` half to port. Today `applyRecompute` always replaces the exclusions and marks the ids as current, so Update is disabled after a failure; both change as decided above. Cards can still be toggled during an update, so the reply is marked current for the ids that were sent.
* **Stale first render** - today `ResultsView` fills the store in an effect after rendering. Fill it before the view first renders, so an earlier group never shows.
* **`frontend/src/main.tsx`** - StrictMode runs effects twice in development, so aborting on cleanup must leave the second load working.
* **`frontend/src/{pages.ts,routes.tsx}`** - the page needs an entry in both: title "Common Games | Steam Intersect | Arsenal", description "Games owned in common by the selected Steam profiles.". Give the route `caseSensitive: true`, as its parent has. The page server already handles nested pages.
* **`backend/src/Arsenal.Infrastructure/Steam/SteamApiClient.cs`** - `GetAsync` handles the key, failures and logging; follow `GetProfilesBatchAsync` for caching. `ICache.TryGet` returns true for a stored null.
* **`backend/src/Arsenal.Api/Endpoints/SteamIntersectEndpoints.cs`** - reuse `ProfileResponse`. Register `CommonGames` beside `ProfileLookup` in `Program.cs`.
* **`backend/tests/Arsenal.FakeSteam`** - keys are checked by a filter on the `/ISteamUser` group only; the new path needs it too. Give games to the existing people: every added person joins the friend list and breaks the lookup tests. `FailureId` has no person, so today its summary is just left out; make the summaries call fail when it is asked for.
* **Icons in browser tests** - intercept `https://media.steampowered.com/**` in Playwright, so nothing leaves the machine.
* **`backend/Directory.Build.props`** - warnings are errors, and a missing XML doc on a public member fails the build. Docs go on private members too.
* **Environment** - .NET SDK 10.0.116, Node 22. Never run `playwright install`. Put temporary files in the scratchpad, and stop every process you start, including children of `npx` and `next start`. Browser tests use ports 5198 and 5199.
* **Tests**
  - `src/app.tests/steam-intersect/_lib/getCommonGames.test.ts` and the `getOwnedGames` cases in `_lib/steam/client.test.ts` are ported to xUnit. The originals stay and are re-run unchanged.
  - `ProfileLookupTests` and `SteamIntersectEndpointsTests` have `ISteamClient` stand-ins that need the new method.
  - `Opening_a_shared_link_logs_no_steam_id_at_the_shipped_levels` expects the not-found page; sub-task 2 gives its web root a results page.
  - `frontend/e2e/{home,not-found,steam-intersect}.spec.ts` are re-run. "Create group" tests now open a working results page.

## 1. **Game libraries and comparison rules**
  - **Status**: Done
  - **Note**: `CommonGamesError.cs` holds the failure reasons, as `LookupError.cs` does for lookup. `SteamIdentity.Trim` is now public, so ids are trimmed exactly as JavaScript trims them in the browser. App ids are `long`, so a very large one can't make a library unreadable.
  - **TODO**: Add the library call and the comparison. Return typed results and don't catch unexpected exceptions in `CommonGames`.
  - **Files**: `backend/src/Arsenal.Domain/Steam/SteamGame.cs`, `backend/src/Arsenal.Application/Steam/ISteamClient.cs`, `backend/src/Arsenal.Application/SteamIntersect/CommonGames.cs`, `backend/src/Arsenal.Application/SteamIntersect/CommonGamesResult.cs`, `backend/src/Arsenal.Application/SteamIntersect/ExcludedProfile.cs`, `backend/src/Arsenal.Infrastructure/Steam/SteamApiClient.cs`, `backend/src/Arsenal.Infrastructure/Steam/SteamApiResponses.cs`, `backend/tests/Arsenal.UnitTests/CommonGamesTests.cs`, `backend/tests/Arsenal.UnitTests/SteamApiClientTests.cs`, `backend/tests/Arsenal.UnitTests/ProfileLookupTests.cs`, `backend/tests/Arsenal.Api.Tests/SteamIntersectEndpointsTests.cs`
  - **Acceptance criteria**:
    - Every case in `getCommonGames.test.ts` and every `getOwnedGames` case is ported, except alphabetical order, which moves to sub-task 4.
    - New tests cover a null library reused for 5 minutes, failures not cached, malformed ids never sent to Steam, duplicates counted once, at most 10 library calls at once, the order of profiles, exclusions and games, and a nameless game.
    - The library call is added to `AllCalls`, so the shared failure, timeout, no-key and malformed-JSON tests cover it.
    - `dotnet test backend/Arsenal.slnx` passes with no warnings.

## 2. **Endpoint and fake libraries**
  - **Status**: Done
  - **Note**: Checked against the real server: a body of exactly 1 MB gives 200; one byte more gives 413, also when sent chunked. Besides `FailureId`, a rejected key, no key and Steam not running are also tested for the `api-failure` exclusions.
  - **TODO**: Add the endpoint with its 1 MB body limit. Give the fake Steam `GetOwnedGames`, with made-up games for its existing people: shared and unshared games, one without an icon, a hidden library on a public and on a private profile, a failing library, and two people who share nothing.
  - **Files**: `backend/src/Arsenal.Api/Endpoints/SteamIntersectEndpoints.cs`, `backend/src/Arsenal.Api/Program.cs`, `backend/tests/Arsenal.FakeSteam/FakeSteamData.cs`, `backend/tests/Arsenal.FakeSteam/FakeSteamServer.cs`, `backend/tests/Arsenal.Api.Tests/SteamIntersectEndpointsTests.cs`
  - **Acceptance criteria**:
    - Tests cover the exact success JSON, each exclusion reason, each failure code with its exclusions, missing, null, blank and malformed bodies, more than 100 ids, no key, and Steam not running.
    - Repeating a request makes no Steam calls.
    - With all logs captured at Trace, no key, Steam ID or name appears in them, and no key appears in any response. This is checked for success, a Steam error and Steam not running.
    - All lookup tests still pass, and `dotnet test backend/Arsenal.slnx` passes.
    - One-off check against the real server: a body over 1 MB gets 413. The in-memory test server is not expected to enforce the limit.

## 3. **Results page**
  - **Status**: Done
  - **Note**: All 42 screenshot pairs match. 28 are byte-identical. In 8 (results with exclusions and the limit message), up to 19 card-corner pixels differ by 1/255 in colour. The 6 of the failed update differ only in the Update button, as intended.
  - **TODO**: Port the results page, its loading state and the results half of the store. Results state stays separate from selection state, so Back keeps the lookup and selection.
  - **Files**: `frontend/src/steam-intersect/ResultsPage.tsx`, `frontend/src/steam-intersect/ResultsView.tsx`, `frontend/src/steam-intersect/ResultsLoading.tsx`, `frontend/src/steam-intersect/BackLink.tsx`, `frontend/src/steam-intersect/store.ts`, `frontend/src/steam-intersect/api.ts`, `frontend/src/steam-intersect/types.ts`, `frontend/src/pages.ts`, `frontend/src/routes.tsx`, `frontend/e2e/home.spec.ts`
  - **Acceptance criteria**:
    - In `frontend/`, `npm run lint`, `npm run typecheck` and `npm run build` pass, and so does `npm run test:e2e -- --trace off`. The served title and description table in `home.spec.ts` includes the results page.
    - Side-by-side screenshots match the Next.js app in light and dark at phone, tablet and desktop widths, for the loading, results with exclusions, no common games, limit message, failed load, failed update and too-few-ids states. In the failed update state the Update button differs on purpose. This is a one-off check and is not committed: a scratchpad script points the Next.js app at the fake, and images are mocked in both apps.

## 4. **Browser tests for results**
  - **Status**: Done
  - **Note**: Helpers both specs use moved to `e2e/steam-intersect-helpers.ts`. `steam-intersect.spec.ts` also intercepts game icons now, as its "Create group" tests open real results. With the abort handling removed, all four late-reply tests failed, so they do catch the problem.
  - **TODO**: Cover the results page. Hold, abort or answer requests in the browser to test loading, late replies and Arsenal being unreachable.
  - **Files**: `frontend/e2e/steam-intersect-results.spec.ts`; `frontend/e2e/steam-intersect.spec.ts` only if helpers need sharing
  - **Acceptance criteria**: `npm run test:e2e -- --trace off` passes in `frontend/` with `STEAM_API_KEY` unset in the shell. Tests cover:
    - a shared link opened directly, and opening from "Create group"
    - duplicate, blank, spaced and malformed ids, and fewer than 2 ids showing the notice without a request
    - the loading state, and browser Back during it
    - alphabetical order, the count, icon and placeholder, and the "you" badge on the first readable profile
    - both exclusion wordings, no common games, and nobody readable
    - Arsenal unreachable on load and on Update, with the excluded line kept on Update
    - toggling, the limit message, when Update is enabled, "Loading…", and a retry that works after a failure
    - late replies ignored for both load and Update, after leaving and after the link's ids change without a page load
    - Back keeping the input, list and selection

    Backend tests, frontend lint, typecheck and build, and root lint, tests and build are all re-run and pass.

## Review

Findings from the sub-agent review.

Fixed:
- **Returning to results lost the scroll position and looked everything up again.** The Next.js app shows them at once, where the user left off, for both browser Back and Forward (checked). The store now keeps the last opened group, in memory only. Returning to the same ids with Back or Forward shows it without a request, as first opened: everyone selected, with the original games. Leaving the page resets the results in the store, so they are ready before the page first renders; the scroll position can only be restored if they are. "Create group", a reload and different ids still look the group up. Browser tests cover Back, Forward, "Create group" and a reload. The Back and Forward tests failed with either half of the fix removed.
- **No test for cancelling a comparison.** Added one: it throws, and no library call starts beyond the 10 running.

Only the last successfully opened group is kept. Going back to an earlier group, or to one that failed to load, looks it up again.

Rejected: none.
