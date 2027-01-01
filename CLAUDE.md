# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) and other coding agents when working with code in this repository.

Arsenal is a website that hosts multiple tools, currently one: Steam Intersect. The backend is ASP.NET Core on .NET 10 and the frontend is React 19 with strict TypeScript. ASP.NET Core serves the built frontend, so they deploy as one app.

Read `artifacts/standards.md` for the coding rules.

## Commands

From the repository root:

- `dotnet run --project backend/src/Arsenal.Api` — run the app on http://localhost:5080; its pages need a frontend build first
- `dotnet test backend/Arsenal.slnx` — run all backend tests
- `dotnet test backend/tests/Arsenal.UnitTests --filter "FullyQualifiedName~CommonGamesTests"` — run one test class

From `frontend/`:

- `npm ci` — install packages
- `npm run dev` — Vite dev server on http://localhost:5173; passes `/api` on to the app, which must also be running
- `npm run build` — build into the API project's `wwwroot`, which is gitignored and never edited by hand
- `npm run lint` and `npm run typecheck`
- `npm run test:e2e` — browser tests; needs Chromium from `npx playwright install chromium`
- `npm run test:e2e -- e2e/home.spec.ts` — run a single test file

Real Steam lookups need `STEAM_API_KEY`, from .NET user secrets or an environment variable (see `README.md`). Never commit it. The tests use a fake Steam and need no key.

## Architecture

### Backend (`backend/`)

Clean Architecture, one project per layer under `backend/src/`. Dependencies point inward only.

- `Arsenal.Domain` — plain types and rules, such as `SteamIdentity` and `OfflineDuration`. Depends on nothing.
- `Arsenal.Application` — the use cases, and the interfaces they need from outside, such as `ISteamClient`. Expected failures are returned as typed results, not thrown.
- `Arsenal.Infrastructure` — implements those interfaces: the Steam client, its settings and the cache. Registered in `backend/src/Arsenal.Infrastructure/DependencyInjection.cs`.
- `Arsenal.Api` — minimal API endpoints in `backend/src/Arsenal.Api/Endpoints/`, page serving in `backend/src/Arsenal.Api/Pages/`, and `backend/src/Arsenal.Api/Program.cs`, which wires everything together.

`GET /api/test` is a connectivity check for external apps, not part of any tool. Keep its response as it is.

### Frontend (`frontend/`)

Vite, React Router, Zustand and Tailwind CSS v4 (no config file; the design tokens are in `frontend/src/index.css`).

- `frontend/src/pages.ts` — the address, title and description of every page. The build writes one HTML file per entry, and the server answers only those addresses; anything else gets the 404 page.
- `frontend/src/routes.tsx` — the component shown at each address. Every address needs an entry in both files.
- `frontend/src/home/` — the home page with the tool menu.
- `frontend/src/shared/` — code used by more than one tool or page.
- `frontend/src/steam-intersect/` — the Steam Intersect tool.

Don't make requests to the API inside React's async `startTransition`: it freezes React Router navigation until they finish. Use plain pending state.

### Steam Intersect

From Steam outward to the browser:

- `backend/src/Arsenal.Infrastructure/Steam/SteamApiClient.cs` — calls the Steam Web API (`ResolveVanityURL`, `GetFriendList`, `GetPlayerSummaries`, `GetOwnedGames`). Answers are cached for 5 minutes through `ICache`, except friend lists and failures.
- `backend/src/Arsenal.Domain/Steam/SteamIdentity.cs` — reads user input (vanity name, SteamID64 or profile URL) as a typed identity.
- `backend/src/Arsenal.Application/SteamIntersect/ProfileLookup.cs` and `CommonGames.cs` beside it — the tool's two use cases.
- `backend/src/Arsenal.Api/Endpoints/SteamIntersectEndpoints.cs` — `POST /api/steam-intersect/lookup` and `POST /api/steam-intersect/common-games`. Failures are ProblemDetails with a machine-readable `code`.
- `frontend/src/steam-intersect/api.ts` — calls those endpoints. Never throws: failures come back as results.
- `frontend/src/steam-intersect/store.ts` — the tool's Zustand store, for both the selection and results steps.
- `frontend/src/steam-intersect/SelectionPage.tsx` and `ResultsPage.tsx` beside it — the tool's two pages.

Steam identities are personal data. Keep them in request bodies, out of API addresses, and never log them. The API key must never reach the browser or the logs. This is why `Microsoft.AspNetCore` logs at Warning and the Steam HTTP client has no loggers.

### Adding a tool

1. Backend: put domain rules in `Arsenal.Domain`, use cases in their own folder in `Arsenal.Application`, outside calls in `Arsenal.Infrastructure`, and endpoints under `/api/<tool>/` in their own file, mapped in `Program.cs`.
2. Frontend: create `frontend/src/<tool>/` with its pages, `api.ts` and `store.ts`.
3. Add its pages to `frontend/src/pages.ts` and `frontend/src/routes.tsx`, and a card to the list in `frontend/src/home/HomePage.tsx`.
4. Add unit, endpoint and browser tests.

Tools never reference each other. Move code that two tools need to a shared place (see `artifacts/standards.md`).

## Testing

- `backend/tests/Arsenal.UnitTests/` — xUnit tests of the domain, use cases, cache and Steam client, with stand-ins for what they call.
- `backend/tests/Arsenal.Api.Tests/` — tests of the endpoints and page serving, against the fake Steam.
- `backend/tests/Arsenal.FakeSteam/` — a fake Steam Web API with made-up people and games, also used by the browser tests.
- `frontend/e2e/` — Playwright tests in Chromium, against the real app and the fake Steam. They build the frontend and start both servers themselves, on ports 5198 and 5199. There are no frontend unit tests.

Use made-up identities only, never a real Steam ID, vanity name or key.

## Deployment

`.github/workflows/main_arsenal.yml` runs on a push to main. It runs all checks, then updates the Azure setup (`IaC/main.bicep`), then deploys. Nothing in Azure changes unless every check passes.

## Planning artifacts

- `artifacts/lite-workflow/` — briefs, tasks and plans for current work. Check a task's **Status** before assuming something is or isn't built, and verify it against the code.
- `artifacts/stories/` — stories for the first version of the site, before it was rebuilt in C# and React. Kept as history: their paths and technical details no longer apply.
