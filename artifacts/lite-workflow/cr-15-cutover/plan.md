# cr-15 - Cutover
**Base commit**: 6b43f8ae774068af182b4ae3876c1f4390043cb5

## Plan
Switch the GitHub workflow and Bicep to the new app, confirm every old test and behaviour has a match, remove the Next.js app, then update the documentation and Postman collections.

**Never run an `az`, `gh` or deployment command, including a what-if or validation against Azure.** Changes to the workflow and Bicep are file edits only. Merging and deploying are for the user.

Decisions:
- **Job order**: `build`, then `infra`, then `deploy`. Still main and manual start only. The jobs stay separate, so each holds only its own secrets.
- **Short outage at cutover**: accepted. Between `infra` and `deploy` the live app has .NET but still holds the Node package. F1 has no deployment slots to avoid it.
- **Startup command**: the Bicep sets `dotnet Arsenal.Api.dll`, to replace any Node command left in the portal.
- **Action versions**: `checkout` v7, `setup-node` v7, `setup-dotnet` v6, `upload-artifact` v7, `download-artifact` v8, `azure/login` v3. `azure/arm-deploy@v2` and `azure/webapps-deploy@v3` stay, as the newest majors.
- **HTTPS**: Azure is not set to force it, as today. Don't add `httpsOnly`.
- **Publish-time compression**: turned off. It adds `.gz` and `.br` copies to `wwwroot`, and `/index.html.gz` then returns 200 instead of 404. Pages are still compressed on request.
- **Guidance files**: `CLAUDE.md` holds the full guidance without the `@AGENTS.md` import. `AGENTS.md` is a short pointer to it and to `artifacts/standards.md`.
- **Real Steam ID and vanity name**: never write either in any artifact, command output, commit or reply. Searches print only counts and file names.

## API Design
No new modules or endpoints.

* **`.github/workflows/main_arsenal.yml`** - three jobs in strict order, as above.
* **`IaC/main.bicep`** - .NET 10 runtime and a startup command. Parameters and resources stay the same.

## Context

### Files to remove
* `src/` (all of it, including `src/app.tests/` and `src/pages/`)
* `public/` (`file.svg`, `globe.svg`, `next.svg`, `vercel.svg`, `window.svg`)
* `next.config.ts`, `postcss.config.mjs`, `tsconfig.json`, `eslint.config.mjs`, `vitest.config.ts`
* root `package.json` and `package-lock.json`

The favicon in `src/app/` is byte-identical to `frontend/public/favicon.ico`.

### Files to keep
* `.claude/`, `.github/`, `artifacts/`, `backend/`, `frontend/`, `IaC/`, `postman/`
* `.gitattributes`, `.gitignore`, `AGENTS.md`, `CLAUDE.md`, `LICENSE`, `README.md`

Nothing outside the removal list may be deleted from git. A search of `.claude/skills/` found no Next.js paths, so it needs no change. `artifacts/stories/` and `artifacts/todo.md` stay as historical records.

### Parity mapping
At planning, all 60 old tests passed. The matches below come from test names and the earlier plans; sub-task 2 checks them case by case.

| Old | New |
|---|---|
| `_lib/cache.test.ts` | `InMemoryCacheTests` |
| `_lib/steam/identity.test.ts` | `SteamIdentityTests` |
| `_lib/steam/types.test.ts` | `OfflineDurationTests` |
| `_lib/steam/client.test.ts` | `SteamApiClientTests` |
| `steam-intersect/_lib/lookupProfiles.test.ts` | `ProfileLookupTests`; "maps unexpected errors to api-failure" is in `SteamApiClientTests` |
| `steam-intersect/_lib/getCommonGames.test.ts` | `CommonGamesTests`; alphabetical order is in `steam-intersect-results.spec.ts` |
| Home page, tool card, page titles and descriptions | `home.spec.ts` |
| 404 page, slash redirects | `not-found.spec.ts`, `PageEndpointsTests` |
| Selection step and its store | `steam-intersect.spec.ts` |
| Results, loading, errors, shared links | `steam-intersect-results.spec.ts` |
| `src/pages/api/test.ts` | `TestEndpointsTests` |
| `actions.ts`, `server.ts` (API key) | `SteamIntersectEndpointsTests`, `SteamApiClientTests` |
| Styling, dark mode, responsive layout | Screenshots compared in cr-00, cr-05 and cr-10 |

Deliberate differences are in the brief's Decisions.

### Azure: confirmed
From Microsoft's docs, and the source of the .NET startup script (Oryx) and the deploy action, all on GitHub.
* `WEBSITE_RUN_FROM_PACKAGE=1` mounts the zip as a read-only `wwwroot`. The docs exclude only Python, and nothing found in the app writes there, so it stays.
* `azure/webapps-deploy@v3` zips a folder itself.
* The startup script sets `ASPNETCORE_URLS` to the right port, also when there is a startup command, and runs that command from the app folder. Without a command it runs the DLL of the single `*.runtimeconfig.json`, or Azure's default page when there is none.
* HTTPS ends at Azure's proxy, so the app receives HTTP. Its redirects are relative and it never forces HTTPS, so it needs no forwarded-headers setup.

### Azure: not confirmed
* **`DOTNETCORE|10.0`** follows the documented `DOTNETCORE|8.0` pattern, but no page stating it was found, and Bicep doesn't check the value. The user checks it before merging. `learn.microsoft.com` is blocked in this environment.
* **Existing startup command**: one may be set in the portal. Leaving `appCommandLine` out of the Bicep might not clear it.
* **F1 limits**, from memory: 60 CPU minutes a day, 1 GB memory, no Always On. Expect cold starts, as today.
* **Length of the outage**: a few minutes expected, not measured. If `deploy` fails after `infra`, the site stays down until it is re-run.

### Other facts
* **Package**: a Release publish holds `wwwroot` with `index.html`, `404.html`, `steam-intersect.html`, `steam-intersect/results.html`, the favicon and `assets/`. No FakeSteam file or test key was found in it. `wwwroot` is gitignored and written by the frontend build, so that must run before `dotnet publish`.
* **Browser tests** start the fake Steam (5198) and the app (5199) themselves, rebuild the frontend, and need no API key.
* **Today's workflow**: `infra` runs in parallel with `build`, `deploy` has no `permissions` block, and actionlint rejects `setup-node@v3`. The Bicep builds without warnings, but its usage comment says `infra/main.bicep`.
* **Postman**: neither collection holds a real Steam ID, now or in its history, despite the note in `task.md`. The real vanity name is in the description of the `vanityUrl` variable in the Steam collection. `steamId`, `vanityUrl` and `apiKey` have blank values. Both collections mention old file paths, and the Steam one mentions `.env.local`.
* **Old tests**: the real Steam ID is in `client.test.ts`, `identity.test.ts` and `lookupProfiles.test.ts`, and the vanity name is in the last two.
* **Local tools**: actionlint and the Bicep CLI (v0.50.24) are installed outside the repo. Use `bicep build --stdout` so no JSON lands in the repo.
* **Environment**: .NET SDK 10.0.116, Node 22. Never run `playwright install` here. Put temporary files in the scratchpad, and stop every process you start.
* **Tests**: `src/app.tests/**` is run one last time, then removed. `backend/tests/**` and `frontend/e2e/**` are re-run unchanged. At planning, `Arsenal.Api.Tests` passed (96). The `Arsenal.UnitTests` result was not seen, and the browser tests, frontend lint and typecheck were not run.

## 1. **Pipeline and Azure setup**
  - **Status**: Done
  - **TODO**:
    - **Workflow**: rename it for the new app, with `permissions: {}` at the top.
    - **`build`**: `contents: read` and no secrets. Uses .NET `10.0.x` and Node `22.x`. In order: .NET tests; `npm ci`, lint, typecheck and build; `npx playwright install --with-deps chromium`; browser tests; `dotnet publish -c Release`; package check; upload.
    - **Package check**: fails if any page's HTML is missing from `wwwroot`, or if a FakeSteam, `.env`, `.gz` or `.br` file is present. It also starts the published app without a key, requests `/` and `/api/test`, and stops it.
    - **`infra`**: needs `build`. `contents: read` and `id-token: write`. Gets the three Azure login values, the resource group and `STEAM_API_KEY`.
    - **`deploy`**: needs `infra`. No permissions. Gets only the publish profile.
    - **Bicep**: `linuxFxVersion: 'DOTNETCORE|10.0'`, `appCommandLine: 'dotnet Arsenal.Api.dll'`, and `IaC/main.bicep` in the usage comment. F1, the secure key parameter and `WEBSITE_RUN_FROM_PACKAGE` stay.
    - **Api project**: set `CompressionEnabled` to `false`, with a comment saying why.
  - **Files**: `.github/workflows/main_arsenal.yml`, `IaC/main.bicep`, `backend/src/Arsenal.Api/Arsenal.Api.csproj`
  - **Acceptance criteria**:
    - actionlint and `bicep build` report nothing.
    - Every `build` command passes locally in order, except `playwright install`. Publish into the scratchpad.
    - The package check passes on the real package, and fails when a page is removed or a FakeSteam file is added.
    - In the published app, `/index.html.gz` returns 404 and `/` is still compressed with Brotli.
    - Each secret appears only in the job listed for it.

## 2. **Confirm parity, then remove the Next.js app**
  - **Status**: Done
  - **Note**: parity confirmed before removal. All 60 old tests passed, and every case was read and compared with its match below (test names, not paraphrases, on the right). No case or behaviour is without a match.
    - **`cache.test.ts` (6) → `InMemoryCacheTests`**: stored value → `Returns_a_stored_value_before_it_expires`; missing key → `Has_no_value_for_a_missing_key`; expired → `Has_no_value_once_it_has_expired`; exact boundary → `Keeps_the_value_at_exactly_the_time_limit`; overwrite → `Replaces_an_existing_value_and_its_time_limit`; structured → `Stores_structured_values`.
    - **`types.test.ts` (5) → `OfflineDurationTests`**: just now, singular, plural, rounding down → `Rounds_down_to_the_largest_whole_unit` (30 s, 1 hour, 3 hours, 2 days); future → `A_logoff_in_the_future_is_just_now`.
    - **`identity.test.ts` (12) → `SteamIdentityTests`**: 17 digits → `A_17_digit_id_is_a_steam_id`; too short or long, and non-numeric → `Anything_else_is_not_a_steam_id`; bare id, `/profiles/` URL, whitespace → `Reads_a_steam_id`; bare name, `/id/` URL, no scheme → `Reads_a_vanity_name`; empty, invalid `/profiles/` id, invalid characters → `Rejects_anything_else`.
    - **`client.test.ts` (19) → `SteamApiClientTests`**:
      - Player mapping (2): public and private → `Player_summaries_become_profiles`.
      - Vanity (4): success with key → `A_vanity_name_resolves_to_its_steam_id`; no match → `An_unmatched_vanity_name_gives_null_and_is_asked_again`; cached → `Resolved_vanity_names_are_reused_for_five_minutes_whatever_their_case`; non-OK → `An_error_status_is_a_failure_and_is_not_cached`.
      - Friends (3): ids → `Friend_ids_are_returned_in_steams_order`; 401 → `Status_401_means_the_friend_list_is_private`; uncached → `Friend_lists_are_always_fetched_again`.
      - Summaries (5): order, and omitted ids → `Profiles_keep_the_requested_order_and_leave_out_unknown_ids`; no ids → `Asking_for_no_profiles_sends_no_request`; batches → `Profiles_are_fetched_in_batches_of_100`; cached → `Profiles_are_reused_for_five_minutes`.
      - Games (5): mapping, and empty icon → `Owned_games_keep_steams_order_and_get_an_icon_address`; no games field, and cached → `Libraries_are_reused_for_five_minutes_even_when_hidden`; non-OK → `An_error_status_is_a_failure_and_is_not_cached`.
    - **`lookupProfiles.test.ts` (10) → `ProfileLookupTests`**: invalid input → `Unreadable_input_is_invalid_and_never_reaches_steam`; vanity first → `A_vanity_name_is_resolved_before_fetching_friends`; id skips it → `A_steam_id_needs_no_resolving`; no vanity match → `An_unknown_vanity_name_is_not_found`; self and friends → `Self_and_friends_are_returned_separately`; no summary → `An_id_without_a_profile_is_not_found`; private list, and API failure → `A_failed_friend_list_call_fails_the_lookup`; unexpected error → `SteamApiClientTests.Exceptions_are_failures`; privacy flags → `Privacy_flags_are_kept`.
    - **`getCommonGames.test.ts` (8) → `CommonGamesTests`**: intersection → `Games_everyone_owns_are_found_in_the_order_of_the_first_library`, with alphabetical order in the browser test "a shared link opened directly shows the group and its games in name order"; private → `A_private_profile_with_a_hidden_library_is_private`; hidden library → `A_public_profile_with_a_hidden_library_is_unavailable`; no summary → `An_id_without_a_profile_is_unavailable_under_its_raw_id`; all excluded → `Nobody_readable_is_a_failure_naming_everyone`; summaries fail → `A_failed_profiles_call_is_a_failure_naming_everyone_by_raw_id`; one library fails → `A_failed_library_call_leaves_that_person_out_and_keeps_the_rest`; nothing shared → `Sharing_nothing_is_a_success_without_games`.
    - **Mapping rows without old tests**: each old page, component, the store, the server actions, `server.ts` and `/api/test` was read against the new code and its tests. A scripted comparison of class names and wording per component found no differences beyond the brief's Decisions, lazy-loaded images, and the loading wrapper being a `div`. The global colours and dark mode match, apart from the unused Geist variables. The favicon is byte-identical.
  - **TODO**:
    - Before removing anything, run the 60 old tests and check every case, and every row of the parity mapping, against its match. Record the result in this sub-task's **Note**. If anything has no match, stop and report it.
    - Remove the files in the removal list.
    - In `.gitignore`, drop the Next.js, Vercel, Yarn and pnpm lines. Keep `.env*` (a local `.env.local` may hold the real key), `node_modules`, and the OS, IDE and `*.pem` lines.
      - Changed while building: the template's `/coverage`, `/build` and `*.tsbuildinfo` lines were dropped too, as nothing in the new app writes those files.
    - Delete this checkout's untracked leftovers: `.next/`, root `node_modules/`, `next-env.d.ts` and `tsconfig.tsbuildinfo`.
  - **Files**: everything in the removal list, `.gitignore`, `artifacts/lite-workflow/cr-15-cutover/plan.md`
  - **Acceptance criteria**:
    - All 60 old tests pass just before removal, and each has a named match.
    - Git shows deletions only from the removal list, and everything in the keep list is still there.
    - Backend tests, frontend lint, typecheck and build, and browser tests pass afterwards, with the `Arsenal.UnitTests` result seen.
    - No leftover files appear as untracked.

## 3. **Documentation and Postman**
  - **Status**: Done
  - **TODO**:
    - **`README.md`**: prerequisites (.NET 10 SDK, Node 22.22 or later); running as one app (5080, after building the frontend); running with the Vite dev server (5173); every check, including installing Chromium; supplying `STEAM_API_KEY` through .NET user secrets or an environment variable, never in a committed file.
    - **`CLAUDE.md`**: commands, structure, the Steam Intersect layers, how to add a tool, testing and planning artifacts, all for the new app.
    - **`AGENTS.md`**: the short pointer.
    - **`artifacts/standards.md`**: replace the Next.js rules and paths with the backend and frontend ones. Add C# standards, including XML docs on every function and member and typed results for expected failures. Keep the rules that still apply.
    - **Arsenal collection**: base address `http://localhost:5080`, with `/api/test`, lookup and common-games, using made-up identities.
    - **Steam collection**: made-up `steamId` and `vanityUrl`, a made-up name in the description, `apiKey` left blank, and corrected file and key references.
  - **Files**: `README.md`, `CLAUDE.md`, `AGENTS.md`, `artifacts/standards.md`, `postman/Arsenal API.postman_collection.json`, `postman/Steam Web API.postman_collection.json`
  - **Acceptance criteria**:
    - Both collections are valid JSON. Each Arsenal request, sent to the app running against the fake Steam, gets a reply from its own endpoint and not the `/api` 404.
    - A search of all files in the working tree that git tracks or would add finds neither real value. Read the values from git history in a script; print only counts and file names.
    - `README.md`, `CLAUDE.md`, `AGENTS.md` and `artifacts/standards.md` hold no Next.js guidance, and every path they name exists.
    - A fresh copy of those same files in the scratchpad builds and passes every check following only the README, except `playwright install`.

## Review

Sub-agent review findings. None were rejected.
1. **Low, fixed**: the package check passed when `wwwroot/assets` was missing, so a blank site could have been deployed. It now reads the `/assets/` addresses from the served home page, requires a `.js` and a `.css` file, and requests each one. It passes on a fresh Release publish, and fails without `assets/`, without either file, and when the home page names no stylesheet.
2. **Low, fixed**: two pushes close together could have left the older version live. The workflow now has a `deploy-arsenal` concurrency group that runs one at a time and never cancels a run in progress.
3. **Parity note, no change**: the served HTML now holds only each page's title and description, not its content, so pages need JavaScript. This follows from the agreed approach of a Vite frontend, and is recorded in the brief.
