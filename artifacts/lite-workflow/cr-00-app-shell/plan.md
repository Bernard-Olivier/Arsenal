# cr-00 - App shell
**Base commit**: 3bd003956d96102c5a9890cfa2c637b7e8923c75

## Plan
Add `backend/` (.NET 10, Clean Architecture) and `frontend/` (Vite, React) beside the untouched Next.js app. The frontend build writes one HTML file per page, each with its own title and description, from a single page list. It builds into the Api project's `wwwroot`, and ASP.NET Core serves those pages and the API as one app. Playwright tests run against that app.

Decisions:
- **Page HTML**: `frontend/src/pages.ts` is the only page list. The backend serves the file matching the address, or `404.html` with status 404, and keeps no list of pages.
- **Projects**: all four are created now. Domain, Application and Infrastructure stay empty until cr-05, with no placeholder classes.
- **Build output**: Vite builds into `backend/src/Arsenal.Api/wwwroot` (gitignored). The frontend must be built before running or publishing the backend.
- **Trailing slashes**: pages and `/api/test` redirect with 308 to the address without the slash, as today.
- **Ports**: backend 5080, Vite dev server 5173 with `/api` proxied to the backend, browser tests 5199. Next.js keeps 3000.
- **Unknown `/api` addresses**: 404 with a ProblemDetails JSON body.
- **Caching**: HTML is `no-cache`; hashed files under `/assets/` are `public, max-age=31536000, immutable`.
- **Steam Intersect**: `/steam-intersect` shows only its title and description until cr-05. `/steam-intersect/results` is a 404 until cr-10.

## API Design
* **`backend/src/Arsenal.Api/Endpoints/TestEndpoints.cs`** - maps `/api/test` for every HTTP method.
* **`backend/src/Arsenal.Api/Pages/PageEndpoints.cs`** - the fallback that serves page HTML or `404.html`.
* **`frontend/src/pages.ts`** - the page list: path, title and description per page, plus the not-found entry. Read by both the build and the running app.
* **`frontend/src/shared/usePageMetadata.ts`** - updates the title and description on in-app navigation.
* **`frontend/vite.config.ts`** - includes the build step that writes the HTML files, and the dev proxy.

## Context
* **`src/app/page.tsx`, `src/app/_components/ToolCard.tsx`** - home page and card to port. Replace the Next `Link` with React Router's and keep every class name.
* **`src/app/steam-intersect/layout.tsx`** - the title and description shell to port.
* **`src/app/steam-intersect/page.tsx`** - holds the title "Steam Intersect | Arsenal" and its description.
* **`src/app/layout.tsx`** - holds the site title and description, `lang="en"`, and the `html` (`h-full antialiased`) and `body` (`min-h-full flex flex-col`) classes. React mounts in a root element inside `body`, so that element must keep the same full-height flex layout.
* **`src/app/globals.css`** - theme variables and dark mode. Geist is loaded today but never visible: `body` is Arial and nothing uses `font-sans` or `font-mono`. Leave out Geist and its two `--font-*` variables.
* **`src/app/favicon.ico`** - copy to `frontend/public/`.
* **`src/pages/api/test.ts`** - returns `{"message":"Hello from arsenal test API route!","timestamp":"2027-01-01T18:13:58.412Z"}` in that property order, as `application/json; charset=utf-8`, for every method.
* **Today's 404 page** - status 404, browser tab title "404: This page could not be found.", the site default description, and a `noindex` robots tag.
* **Today's served HTML** - has the charset, `width=device-width, initial-scale=1` viewport and favicon tags.
* **Root config** - `tsconfig.json` includes `**/*.ts` and `**/*.tsx`, and the root ESLint covers every folder, so both must exclude `backend` and `frontend`. `vitest.config.ts` only includes `src/**` and needs no change. Root `.gitignore` anchors `/node_modules` and `/build`, so the new folders need their own `.gitignore`.
* **Versions**
  - TypeScript 6.0.x: `typescript-eslint` needs below 6.1, so not 7.
  - React Router 8 needs React 19.2.7 or later and Node 22.22 or later. Use a newer React 19.2 patch than the root app's 19.2.4.
  - Vite 8, `@vitejs/plugin-react` 6, Tailwind and `@tailwindcss/vite` 4, ESLint 10, `eslint-plugin-react-hooks` 7.
  - `xunit.v3` 4, `xunit.runner.visualstudio` 4, `Microsoft.NET.Test.Sdk` 18, `Microsoft.AspNetCore.Mvc.Testing` 10.0.x (not 11).
  - `@playwright/test` exactly 1.63.0. Its Chromium revision matches the installed one, so set no browser path. Never run `playwright install` in this environment.
* **Running the backend** - `dotnet run --project <Api> --no-launch-profile` runs in Production with the project folder as content root, so `wwwroot` is found from any folder (checked).
* **Conventions** - JSDoc on every TypeScript function and member, XML docs on every C# function and member, tools independent of each other.
* **Tests** - `src/app.tests/**` (60 tests, all passing at baseline) is re-run unchanged. Root lint and build also pass at baseline; run `npm ci` at the root first, as `node_modules` is not installed.

## 1. **Backend solution and `/api/test`**
  - **Status**: Done
  - **Note**: Uses `xunit.v3.mtp-off`, the official xUnit v3 package without Microsoft.Testing.Platform: plain `xunit.v3` 4 makes `dotnet test <solution>` fail on the .NET 10 SDK. The JSON 404 is in its own file, `Endpoints/UnknownApiEndpoints.cs`.
  - **TODO**: Create the solution and projects with inward-only references (Api to Application and Infrastructure, Infrastructure to Application, Application to Domain). In `Directory.Build.props` set .NET 10, nullable, warnings as errors and generated XML docs, so a missing doc on a public member fails the build; exempt test projects from the docs rule. Add `/api/test` for every HTTP method, with the timestamp from an injected `TimeProvider`, formatted culture-independently with milliseconds and `Z`. Return a ProblemDetails JSON 404 for any other `/api` address, including `/api` itself.
  - **Files**: `backend/Arsenal.slnx`, `backend/Directory.Build.props`, `backend/.gitignore`, `backend/src/Arsenal.Domain/Arsenal.Domain.csproj`, `backend/src/Arsenal.Application/Arsenal.Application.csproj`, `backend/src/Arsenal.Infrastructure/Arsenal.Infrastructure.csproj`, `backend/src/Arsenal.Api/Arsenal.Api.csproj`, `backend/src/Arsenal.Api/Program.cs`, `backend/src/Arsenal.Api/Endpoints/TestEndpoints.cs`, `backend/src/Arsenal.Api/Properties/launchSettings.json`, `backend/tests/Arsenal.Api.Tests/Arsenal.Api.Tests.csproj`, `backend/tests/Arsenal.Api.Tests/TestEndpointsTests.cs`
  - **Acceptance criteria**: `dotnet build backend/Arsenal.slnx` and `dotnet test` on the same solution pass with no warnings. Tests cover the exact message, timestamp format and content type, GET and at least one other method, and unknown `/api` addresses returning a 404 that is not HTML.

## 2. **Frontend with home, Steam Intersect shell and not-found page**
  - **Status**: Done
  - **Note**: `frontend/src/shared/RootLayout.tsx` was added to hold the metadata hook and scroll handling in one place for every page.
  - **TODO**: Set up Vite, React, strict TypeScript, React Router, Tailwind v4 and ESLint, with `dev`, `build`, `lint` and `typecheck` scripts. Port the home page, tool card, tool shell, styles and favicon. Add the not-found page reading "404 | This page could not be found.", also used for unknown in-app routes. Add `pages.ts`, the build step that writes one HTML file per page plus `404.html` (with the `noindex` tag), and `usePageMetadata`. Scroll to the top on navigation, as Next.js does. Build into the Api `wwwroot`, emptying it first. Exclude `backend` and `frontend` from the root TypeScript and ESLint config. Do not add Zustand; it waits for cr-05.
  - **Files**: `frontend/package.json`, `frontend/package-lock.json`, `frontend/index.html`, `frontend/vite.config.ts`, `frontend/tsconfig.json`, `frontend/eslint.config.js`, `frontend/.gitignore`, `frontend/public/favicon.ico`, `frontend/src/main.tsx`, `frontend/src/routes.tsx`, `frontend/src/pages.ts`, `frontend/src/index.css`, `frontend/src/home/HomePage.tsx`, `frontend/src/home/ToolCard.tsx`, `frontend/src/shared/NotFoundPage.tsx`, `frontend/src/shared/usePageMetadata.ts`, `frontend/src/steam-intersect/SteamIntersectLayout.tsx`, `tsconfig.json`, `eslint.config.mjs`
  - **Acceptance criteria**: In `frontend/`, `npm run lint`, `npm run typecheck` and `npm run build` pass. Each generated HTML file holds its own title and description, matching today's. At the root, `npm run lint`, `npm test` and `npm run build` still pass with both new folders present, including `frontend/node_modules`.

## 3. **Serve the pages from ASP.NET Core**
  - **Status**: Done
  - **Note**: Repeated slashes (`/a//b`) also redirect with 308 to the single-slash address, as Next.js does today. Page addresses answer GET and HEAD only; other methods get 405, as today. All 12 screenshots were byte-identical to the Next.js app.
  - **TODO**: Serve static files from `wwwroot` and, for other addresses, the matching page HTML. Unknown pages and missing files get `404.html` with status 404. Direct `.html` addresses also return 404, as today; leaving `.html` out of the static file types sends them to the fallback. Add the cache headers and the 308 trailing-slash redirect, keeping any query string and never redirecting to another host (for example from `//example.com/`).
  - **Files**: `backend/src/Arsenal.Api/Program.cs`, `backend/src/Arsenal.Api/Pages/PageEndpoints.cs`, `backend/tests/Arsenal.Api.Tests/PageEndpointsTests.cs`
  - **Acceptance criteria**: Tests use a temporary web root, so they need no frontend build. They cover known pages, unknown pages, missing assets, direct `.html` addresses, unknown `/api` addresses still returning JSON, cache headers and redirects. With the real build, `curl` on `/`, `/steam-intersect` and `/nope` shows the right status, title and description. Side-by-side screenshots of the home page and the Steam Intersect title and description match the Next.js app in light and dark at three widths (phone, tablet, desktop); this is a one-off check and is not committed.

## 4. **Playwright browser tests**
  - **Status**: Done
  - **TODO**: Add `@playwright/test` 1.63.0 (exact) as a dev dependency and the `test:e2e` script. The config builds the frontend, starts the real ASP.NET Core app in Production mode on port 5199, and runs Chromium only. Never reuse a server that is already running. Use no machine-specific paths, so it works in CI and with a normally installed browser. Write the server setup as a list, so cr-05 can add the fake Steam. Include the config and tests in lint and typecheck.
  - **Files**: `frontend/playwright.config.ts`, `frontend/e2e/home.spec.ts`, `frontend/e2e/not-found.spec.ts`, `frontend/package.json`, `frontend/package-lock.json`, `frontend/tsconfig.json`, `frontend/.gitignore`
  - **Acceptance criteria**: `npm run test:e2e -- --trace off` passes in `frontend/` with no frontend built beforehand. Tests cover the home heading, tagline and card, following the card to `/steam-intersect` (including its tab title), and the not-found text with status 404. Backend tests, frontend lint and typecheck, and root lint, tests and build are all re-run and pass.

## Review

Findings from the sub-agent review.

Fixed:
- Pages and static assets are compressed with Brotli or gzip, as Next.js did with gzip; `/api` responses are not.
- A missing frontend build now fails with an error that names the fix, `npm run build` in `frontend/`.
- The `/api/test` timestamp test uses a clock with a non-UTC local zone, so it fails if the endpoint uses local time.

Rejected:
- **`/api/test` matches regardless of case** (`/API/test` is a 404 today). Accepted as a deliberate difference: ASP.NET Core routing ignores case by default, every address that works today still works, and no external app can depend on the 404.
