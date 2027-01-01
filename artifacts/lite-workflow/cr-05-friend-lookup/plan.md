# cr-05 - Friend lookup
**Base commit**: 40ece864a28db0a024e1e4f253f4804052936510

## Plan
Port the Steam identity parsing, lookup, cache and Steam client to the four backend projects, and serve them through one lookup endpoint. Port the selection step to React. A fake Steam, used by both xUnit and Playwright, stands in for the real one.

Decisions:
- **Endpoint**: `POST /api/steam-intersect/lookup`, so the identity stays out of addresses and logs. Failures are ProblemDetails with a `code`.
- **Sorting**: the browser sorts the friend list with `localeCompare`, as today. The backend does not sort.
- **Cache**: vanity matches and profile batches are kept for 5 minutes. Friend lists, failures and "no match" are never cached. An entry is still valid at exactly 5 minutes. All expired entries are removed on each write.
- **Duration text**: worked out for each response from the cached last-logoff time. The text itself is never cached.
- **API key**: stays in the Steam request address, as today. HTTP client loggers are removed. The Steam client logs only the Steam endpoint path and the status code or exception type, never the exception, address or body.
- **No API key**: the app starts, logs one warning naming `STEAM_API_KEY`, and serves everything else. Invalid input still gets `invalid-input`; valid input gets `api-failure` without contacting Steam.
- **Steam address**: `STEAM_API_BASE_URL` overrides `https://api.steampowered.com`. The app refuses to start unless the override is an http or https loopback address.
- **Logging**: `Microsoft.AspNetCore` logs at Warning, so opening a `?ids=` link writes no Steam IDs. Startup messages stay.
- **Test identities**: made up, with IDs such as `10000000000000001`. The old tests contain what appears to be a real person's Steam ID and vanity name; never copy those.
- **Ports**: fake Steam 5198 in browser tests, beside the app on 5199.

## API Design
* **`POST /api/steam-intersect/lookup`** - body `{"input":"..."}`.
  - Success: 200 with `{ self, friends }`. Each profile has `steamId`, `name`, `avatarUrl`, `isPrivate`, `personaState` and `offlineDuration`. `offlineDuration` is text such as "3 hours" or "just now", or null when the person is not offline or the time is unknown.
  - Failure: ProblemDetails with `code`: `invalid-input` (400, also for a missing or null input), `not-found` (404), `private-list` (403) or `api-failure` (502).
* **Domain `Steam/`** - `SteamIdentity` (parsing), `SteamProfile` (with the raw last-logoff time) and `OfflineDuration`.
* **Application `Steam/`** - `ISteamClient`, `SteamResult<T>` and `SteamError` (`PrivateList`, `ApiFailure`), shared by all tools.
* **Application `SteamIntersect/`** - `ProfileLookup`, `LookupResult` (success or failure) and `LookupError`.
* **Infrastructure `Caching/`** - `ICache` with `bool TryGet<T>(string key, out T? value)` and `void Set<T>(string key, T value, TimeSpan timeToLive)`. `TryGet` lets cr-10 cache a null game library. `InMemoryCache` is a thread-safe singleton using `TimeProvider`.
* **Infrastructure `Steam/`** - `SteamApiClient`, its response models and options.
* **`backend/tests/Arsenal.FakeSteam`** - a small web app that answers like Steam. Nothing in `src/` references it, so it is never published.
* **`frontend/src/steam-intersect/api.ts`** - calls the endpoint and returns success or an error code. Anything it doesn't recognise becomes `api-failure`, including no connection, an unknown `code` or a reply that isn't JSON.

## Context
* **`src/app/_lib/steam/identity.ts`** - parsing to port. .NET regexes differ from JavaScript: `$` also matches before a final newline and `\d` accepts non-Latin digits, so use `\z` and `[0-9]`. Match the site address case-insensitively with the invariant culture.
* **`src/app/_lib/steam/types.ts`** - `formatOfflineDuration` goes to the backend. The state labels and colours stay in the frontend.
* **`src/app/_lib/steam/client.ts`** - the Steam calls, parameters and cache keys (the vanity key is lower-cased). Summaries go in batches of 100, one after another, in the requested order, leaving out ids Steam doesn't return. Status 401 on the friend list means it is private. `getOwnedGames` is left for cr-10.
* **`src/app/_lib/cache.ts`** - the cache to port. It only removes an expired entry when that key is read.
* **`src/app/steam-intersect/_lib/lookupProfiles.ts`** - the lookup rules. No summary for the user's own id means not found.
* **`src/app/steam-intersect/store.ts`** - port the selection half unchanged, including its sorting and filter order. Leave every `results*` member, `initResults`, `toggleResult` and `applyRecompute` for cr-10. Each profile's `isUser` is set here, as the endpoint doesn't send it.
* **`src/app/steam-intersect/_components/{GroupCreationView,LookupForm,ProfileCard}.tsx`, `_lib/errorMessages.ts`, `page.tsx`** - markup, class names and wording to port. Use `<img>` with the same width, height and class instead of `next/image`, and load it lazily as today. The page content sits in a `mt-8` wrapper.
* **`frontend/src/routes.tsx`, `steam-intersect/SteamIntersectLayout.tsx`** - the layout has an `Outlet`; the selection page becomes its index route. `/steam-intersect/results` stays a not-found page until cr-10.
* **`frontend/src/pages.ts`** - already holds the page's title and description, tested in `e2e/home.spec.ts`. No change.
* **`backend/src/Arsenal.Api/Program.cs`** - registers `TimeProvider`. Map the new endpoint before `MapUnknownApiEndpoints`. There is no `appsettings.json` yet.
* **`backend/Directory.Build.props`** - warnings are errors, and a missing XML doc on a public member fails the build.
* **Checked in a throwaway app**
  - ASP.NET Core logs incoming addresses with their query string at Information.
  - POST bodies are not logged even at Trace, including malformed JSON. Malformed JSON returns 400.
  - .NET 10 logs outgoing addresses with the query replaced by `?*`. This is only a framework default, so still call `RemoveAllLoggers`.
  - A "connection refused" exception names only the host and port.
  - In `WebApplicationFactory`, `UseSetting("STEAM_API_KEY", value)` overrides an environment variable, including with an empty value.
* **Environment** - proxy variables are set, and `NO_PROXY` covers loopback. Never run `playwright install`. Put temporary files in the scratchpad, and stop every process you start.
* **Tests**
  - `src/app.tests/_lib/cache.test.ts`, `_lib/steam/{client,identity,types}.test.ts` and `steam-intersect/_lib/lookupProfiles.test.ts` are ported to xUnit. The originals stay and are re-run unchanged.
  - `backend/tests/Arsenal.Api.Tests` and `frontend/e2e/{home,not-found}.spec.ts` are re-run. Use the same xUnit packages as `Arsenal.Api.Tests.csproj`.

## 1. **Identity, duration and lookup rules**
  - **Status**: Done
  - **TODO**: Add the Domain and Application pieces, and a unit test project for the Domain, Application and Infrastructure projects. `ProfileLookup` returns typed results and doesn't catch unexpected exceptions.
  - **Files**: `backend/src/Arsenal.Domain/Steam/SteamIdentity.cs`, `backend/src/Arsenal.Domain/Steam/SteamProfile.cs`, `backend/src/Arsenal.Domain/Steam/OfflineDuration.cs`, `backend/src/Arsenal.Application/Steam/ISteamClient.cs`, `backend/src/Arsenal.Application/Steam/SteamResult.cs`, `backend/src/Arsenal.Application/Steam/SteamError.cs`, `backend/src/Arsenal.Application/SteamIntersect/ProfileLookup.cs`, `backend/src/Arsenal.Application/SteamIntersect/LookupResult.cs`, `backend/src/Arsenal.Application/SteamIntersect/LookupError.cs`, `backend/tests/Arsenal.UnitTests/Arsenal.UnitTests.csproj`, `backend/tests/Arsenal.UnitTests/SteamIdentityTests.cs`, `backend/tests/Arsenal.UnitTests/OfflineDurationTests.cs`, `backend/tests/Arsenal.UnitTests/ProfileLookupTests.cs`, `backend/Arsenal.slnx`
  - **Acceptance criteria**: Every case in `identity.test.ts`, `types.test.ts` and `lookupProfiles.test.ts` is ported, except "maps unexpected errors to api-failure", which moves to sub-task 2. New cases reject an inner newline and non-Latin digits. `dotnet test backend/Arsenal.slnx` passes with no warnings.

## 2. **Cache and Steam client**
  - **Status**: Done
  - **Note**: `TryGet` is declared `[MaybeNullWhen(false)] out T value` instead of `out T? value`, so callers need no null-forgiving operators; a stored null still works. `ManualTimeProvider.cs` was added to the unit tests, as two test classes share it. `InMemoryCache.Count` was added so the removal of expired entries can be tested.
  - **TODO**: Add the cache, the three Steam calls used here and the service registration. Turn every failure except a cancelled request into a `SteamResult`, including timeouts, malformed JSON and unexpected exceptions. Handle the missing key and check the address override at startup.
  - **Files**: `backend/src/Arsenal.Infrastructure/Caching/ICache.cs`, `backend/src/Arsenal.Infrastructure/Caching/InMemoryCache.cs`, `backend/src/Arsenal.Infrastructure/Steam/SteamApiClient.cs`, `backend/src/Arsenal.Infrastructure/Steam/SteamApiResponses.cs`, `backend/src/Arsenal.Infrastructure/Steam/SteamApiOptions.cs`, `backend/src/Arsenal.Infrastructure/DependencyInjection.cs`, `backend/src/Arsenal.Infrastructure/Arsenal.Infrastructure.csproj`, `backend/tests/Arsenal.UnitTests/InMemoryCacheTests.cs`, `backend/tests/Arsenal.UnitTests/SteamApiClientTests.cs`
  - **Acceptance criteria**: All of `cache.test.ts` is ported, and all of `client.test.ts` except the `getOwnedGames` cases. New tests cover removal of expired entries on write, no key sending no request, and malformed JSON, a timeout and an unexpected exception each giving `ApiFailure`. They also show that the override accepts loopback addresses and refuses others, including `http://localhost.example.com`. `dotnet test backend/Arsenal.slnx` passes.

## 3. **Fake Steam and lookup endpoint**
  - **Status**: Done
  - **Note**: A POST with no body and no content type never reaches the endpoint: ASP.NET Core routes it to the `/api` catch-all, which answers with a JSON 404. An empty body sent as `application/json` gets `invalid-input`, and is what the tests cover. The frontend always sends that content type.
  - **TODO**: Add the fake Steam, the endpoint, its configuration, the log levels and a `UserSecretsId`.
    - The fake listens on loopback only. xUnit starts it in-process on a free port, and `dotnet run` starts it for Playwright.
    - It answers the same way on every call and records its requests, so tests can count them.
    - It requires the test key. Its failure replies echo the request address and key, so the leak tests mean something.
    - Its data is made up. It covers a group of more than 10 selectable people, private profiles, several statuses, recent logoffs relative to now, a private friend list, an unknown profile and a Steam failure. It serves its own avatars.
    - Give it a namespaced class with `Main`: a second top-level `Program` would clash with the one `WebApplicationFactory<Program>` uses.
  - **Files**: `backend/tests/Arsenal.FakeSteam/Arsenal.FakeSteam.csproj`, `backend/tests/Arsenal.FakeSteam/Program.cs`, `backend/tests/Arsenal.FakeSteam/FakeSteamServer.cs`, `backend/tests/Arsenal.FakeSteam/FakeSteamData.cs`, `backend/src/Arsenal.Api/Endpoints/SteamIntersectEndpoints.cs`, `backend/src/Arsenal.Api/Program.cs`, `backend/src/Arsenal.Api/appsettings.json`, `backend/src/Arsenal.Api/Arsenal.Api.csproj`, `backend/tests/Arsenal.Api.Tests/SteamIntersectEndpointsTests.cs`, `backend/tests/Arsenal.Api.Tests/Arsenal.Api.Tests.csproj`, `backend/Arsenal.slnx`
  - **Acceptance criteria**:
    - Tests call the fake over real HTTP. They run as Production, so user secrets aren't loaded, and set `STEAM_API_KEY` explicitly.
    - They cover success by each input type, the exact response JSON, all four failures, a missing, null or malformed body, Steam not running, and no key with both valid and invalid input. With no key, `/api/test` still works.
    - Repeating a lookup by vanity name makes one vanity call and one summaries call, but two friend list calls.
    - With all logs captured at Trace, no key, input, name or Steam ID appears in them, and no key appears in any response. This is checked for success, a Steam error and Steam not running.
    - With the shipped log levels, opening a `?ids=` address logs no Steam ID.
    - `dotnet publish` of the Api, into the scratchpad, contains no FakeSteam file.

## 4. **Selection step in the frontend**
  - **Status**: Done
  - **Note**: All 30 screenshots (empty, error, list, selection limit, and a filtered list) were byte-identical to the Next.js app.
  - **TODO**: Port the selection page and add Zustand. Keep the lookup pending state, the "Finding…" label and the store's behaviour as they are today, including the lookup and selection surviving in-app navigation.
  - **Files**: `frontend/src/steam-intersect/SelectionPage.tsx`, `frontend/src/steam-intersect/LookupForm.tsx`, `frontend/src/steam-intersect/ProfileCard.tsx`, `frontend/src/steam-intersect/store.ts`, `frontend/src/steam-intersect/api.ts`, `frontend/src/steam-intersect/types.ts`, `frontend/src/steam-intersect/errorMessages.ts`, `frontend/src/routes.tsx`, `frontend/package.json`, `frontend/package-lock.json`
  - **Acceptance criteria**: In `frontend/`, `npm run lint`, `npm run typecheck` and `npm run build` pass. A lookup against the fake shows the list. Side-by-side screenshots match the Next.js app in light and dark at three widths (phone, tablet, desktop), for the empty, error, list and selection-limit states. This is a one-off check and is not committed: a scratchpad script points the Next.js app at the fake, and avatars are mocked in both apps.

## 5. **Browser tests**
  - **Status**: Done
  - **TODO**: Add the fake to Playwright's server list and give the app the test key and the fake's address. Cover the selection step. Hold or abort the lookup request in the browser to test "Finding…" and Arsenal being unreachable.
  - **Files**: `frontend/playwright.config.ts`, `frontend/e2e/steam-intersect.spec.ts`
  - **Acceptance criteria**: `npm run test:e2e -- --trace off` passes in `frontend/` with `STEAM_API_KEY` unset in the shell. Tests cover:
    - lookup by vanity name, SteamID64, and profile URL with and without the scheme, with surrounding spaces ignored
    - all four error messages, and Arsenal unreachable
    - the button disabled when empty, and disabled reading "Finding…" during a lookup
    - name order, statuses, "Last online … ago", both badges, the private tooltip, private profiles not selectable, and the user pre-selected
    - the filter ignoring case, moving matches to the top and hiding nobody, and a new lookup clearing it
    - a failed lookup clearing the list
    - the limit message and counter at 10, and "Create group" disabled below 2 and opening the exact address

    Backend tests, frontend lint, typecheck and build, and root lint, tests and build are all re-run and pass.

## Review

Findings from the sub-agent review.

Fixed:
- **Navigation froze during a lookup.** The lookup ran in an async `startTransition`, which held back React Router's navigation until it finished. The pending flag is now plain state. Browser tests cover going Back and "Create group" during a lookup; both failed on the old code.
- **A late reply could replace a newer lookup's list**, after leaving the page and coming back. Replies to earlier lookups are now ignored, using a counter outside the component. This is a deliberate small improvement: the Next.js app has the same race. Its browser test failed without the counter.
- **Trimming differed from JavaScript.** .NET removes U+0085 and keeps U+FEFF; JavaScript does the opposite. Comparing all 65,536 UTF-16 values showed no other difference. Identity parsing now trims JavaScript's set.
- **Missing XML docs on private fields** in `SteamResult` and `InMemoryCache`, and also in the fake Steam. The two message constants in the browser tests got JSDoc.
- **No test for a browser disconnecting mid-lookup.** Added one with a Steam client that waits until it is cancelled, so it doesn't depend on timing.

Rejected: none.
