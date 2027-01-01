# cr - Arsenal rewrite in C# and React
* **Branch**: claude/affectionate-galileo-px7ple
* **Goal**: Replace the Next.js app with a C# backend and a React + TypeScript frontend, for the same users and with the same behaviour.

## Requirements
1. The home page shows the tool menu. Current URLs, page titles, wording, styling, dark mode and responsive layout stay the same.
2. Steam Intersect lookup accepts a vanity name, SteamID64 or profile URL. It keeps the same friend list, name filter, 2-10 selection limits and error messages.
3. Results keep the shareable `?ids=` links, common games, excluded profiles, toggling, Update button, and loading and error states.
4. `GET /api/test` returns the same response for external apps.
5. Steam responses stay cached in memory for 5 minutes, and the API key never reaches the browser or logs.
6. The Next.js code is removed. The GitHub workflow, Bicep, README, `CLAUDE.md`, `AGENTS.md`, `artifacts/standards.md` and Postman collection are updated to match.

## Out of Scope
* New features (including the `artifacts/todo.md` item), redesign, accounts or a database.
* An image proxy: browsers load Steam avatars and icons directly from Steam. The user accepted that this exposes visitors' IP addresses to Steam.

## Approach
* **Backend**: .NET 10 with Domain, Application, Infrastructure and Api projects (Clean Architecture, dependencies point inward), using minimal API endpoints. Expected failures are returned as typed results.
* **Frontend**: Vite, React 19, strict TypeScript, React Router, Zustand and Tailwind v4, reusing existing components where possible.
* **Layout**: `backend/` and `frontend/`. ASP.NET Core serves the built frontend as one app on the existing single Azure Web App (Linux, F1).
* **Conventions**: tools stay independent of each other, with JSDoc in TypeScript and XML docs in C# on every function and member.
* **Config**: still `STEAM_API_KEY`, using .NET user secrets or an environment variable locally. Never committed.
* **Cutover**: the Next.js app is removed only once the new app matches it. Merging to main deploys the new app.

## Testing
* **Backend**: port all existing tests to xUnit, and add API endpoint tests against a fake Steam.
* **Frontend**: `@playwright/test` is a dev dependency in `frontend/`, run with `npm run test:e2e`. Tests run in Chromium against the real ASP.NET Core app with a fake Steam, so they need no API key and use only made-up profiles. They cover:
  * the home page and navigation
  * lookup, including each error message
  * filtering and the 2-10 selection limits
  * results, including opening a shared link directly, excluded profiles, toggling and Update, and loading and error states
* **CI**: the GitHub workflow runs the .NET tests, frontend lint, typecheck and build, and the Playwright tests. Deployment only goes ahead if they all pass.
* No frontend unit tests.

## Decisions
* Friend lists stay uncached, as today; all other Steam responses are cached for 5 minutes. (cr-05)
* The backend works out the "last online" duration text, so its tests port to xUnit. (cr-05)
* When the browser can't reach Arsenal, or the server has no API key, the nearest existing error message shows. (cr-05, cr-10)
* Unknown pages show "404 | This page could not be found." with status 404. (cr-00)
* Each page's title and description stay in the served HTML, so link previews keep working. (cr-00, cr-05, cr-10)
* The pipeline still runs on main only, and the infrastructure step now waits for all checks. (cr-15)
* The frontend build writes one HTML file per page from a single page list, straight into the API project's gitignored `wwwroot`; ASP.NET Core serves the matching file. (cr-00)
* All four Clean Architecture projects are created up front; Domain, Application and Infrastructure stay empty until cr-05. (cr-00)
* Addresses with a trailing slash keep redirecting (308) to the address without it. (cr-00)
* The Geist fonts are dropped: today's site loads them but never displays them. (cr-00)
* Pages and static assets are compressed (Brotli or gzip), as Next.js does today; `/api` responses are not. (cr-00)
* API addresses ignore upper and lower case, unlike today. Accepted as harmless. (cr-00)
* Lookup is `POST /api/steam-intersect/lookup` with the identity in the body, so Steam identities stay out of addresses and logs. Failures return ProblemDetails with a `code` and a matching HTTP status. (cr-05)
* `Microsoft.AspNetCore` logs at Warning, so opening a shared `?ids=` link doesn't write Steam IDs to the logs. Per-request log lines are lost. (cr-05)
* With no API key, clearly invalid input still shows the invalid-input message; anything else shows Steam unreachable. (cr-05)
* Expired cache entries are deleted on each write, so personal data isn't kept indefinitely. (cr-05)
* `STEAM_API_BASE_URL` can override the Steam address for tests, and only accepts loopback addresses so the key can't be sent elsewhere. (cr-05)
* The existing tests and Postman collection contain what appears to be a real person's Steam ID and vanity name. New tests use made-up identities; cr-15 removes the old ones. (cr-05, cr-15)
* A late reply from an earlier lookup is ignored, so it can't replace a newer list. Today's app lets it. Deliberate small improvement. (cr-05)
* Requests to Arsenal must not run inside React's async `startTransition`: it freezes React Router navigation until they finish. Use plain pending state. (cr-05, cr-10)
* Results come from `POST /api/steam-intersect/common-games`, with the ids in the body. Failures also list who was excluded, as a failed Update refreshes that line today. (cr-10)
* Malformed ids in a link are never sent to Steam; they are listed as unavailable. Spaces around ids are ignored. (cr-10)
* There is still no cap on the number of ids, but each request makes at most 10 library calls at a time and its body is limited to 1 MB. (cr-10)
* The browser sorts games in `en-US` order, so everyone with a link sees the same order. (cr-10)
* Update stays enabled after a failure, so "Try again" works. Today it stays disabled until someone is toggled. Deliberate small improvement. (cr-10)
* If Arsenal can't be reached on Update, the failure message shows with 0 games and the excluded line stays as it was. Today the page crashes. (cr-10)
* The browser keeps the last opened group in memory, so browser Back and Forward return to it at the same scroll position with no new request, as today. Earlier groups are looked up again. (cr-10)
* The pipeline runs `build`, then `infra`, then `deploy`, each with only the permissions and secrets it needs. GitHub actions move to current major versions. (cr-15)
* The Bicep sets the startup command to `dotnet Arsenal.Api.dll`, replacing any leftover Node command. (cr-15)
* A short outage at cutover is accepted: avoiding it needs deployment slots, which the F1 plan doesn't have. (cr-15)
* Publish-time compression is off, because it makes addresses such as `/index.html.gz` return 200. Pages are still compressed when served. (cr-15)
* `CLAUDE.md` holds the full guidance and `AGENTS.md` becomes a short pointer to it. (cr-15)
* Pages are drawn in the browser, so the served HTML holds only the title and description. Visitors without JavaScript, and crawlers that don't run it, see a blank page. This follows from the agreed Vite approach. (all tasks)
* The pipeline runs one deployment at a time, so an older version can't overwrite a newer one. (cr-15)

## For the user
* Live check with a real `STEAM_API_KEY`: none is available in the build environment.
* Decide whether git history should be cleaned of the real Steam ID and vanity name: removing the files in cr-15 doesn't remove them from history. (cr-15)
* Consider a limit on ids per request, or rate limiting: as today, one large request can trigger many Steam calls on your API key. Out of scope here. (cr-10)
* Before merging (cr-15):
  * Check that `az webapp list-runtimes --os linux` lists .NET 10. `DOTNETCORE|10.0` follows the documented pattern but couldn't be confirmed here.
  * Note the current Startup Command in the Azure portal, in case of a rollback.
  * Confirm that the GitHub secrets are still valid.
  * Merge at a quiet time. The site is down between the infrastructure and package steps; the length hasn't been measured.
* If the package step fails: use "Re-run failed jobs". To roll back, revert the merge and restore the old startup command. (cr-15)
* After deploying: check the home page, a shared link, `/api/test` and a real lookup. (cr-15)
* In local checkouts: delete leftover `.next`, `node_modules` and `next-env.d.ts`, move the key from `.env.local` to user secrets, then delete that file. (cr-15)
* Decide whether Azure should force HTTPS. It doesn't today, so Steam identities could travel unencrypted over `http://`, but forcing it could break external apps calling `/api/test` over HTTP. (cr-15)
