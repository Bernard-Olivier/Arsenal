# Arsenal
A full-stack website that hosts multiple tools. ASP.NET Core serves the API and the built React frontend as one app.

## Prerequisites

* [.NET 10 SDK](https://dotnet.microsoft.com/download)
* [Node.js](https://nodejs.org) 22.22 or later
* A [Steam Web API key](https://steamcommunity.com/dev/apikey), for the Steam Intersect tool only. Everything else works without one.

Run every command below from the repository root, unless it says otherwise.

## Steam API key

Never put the key in a file in this repository. Store it in .NET user secrets, which keeps it in your user profile (unencrypted, so protect that account):

```bash
dotnet user-secrets set STEAM_API_KEY "<your key>" --project backend/src/Arsenal.Api
```

Or set it as an environment variable for the current terminal, which takes precedence:

```bash
export STEAM_API_KEY="<your key>"     # bash
$env:STEAM_API_KEY = "<your key>"     # PowerShell
```

## Running

Install the frontend packages once, and again whenever they change:

```bash
npm ci --prefix frontend
```

**As one app, as in production.** Build the frontend, then start the app and open [http://localhost:5080](http://localhost:5080):

```bash
npm run build --prefix frontend
dotnet run --project backend/src/Arsenal.Api
```

**With live reload, for frontend work.** Run each command in its own terminal and open [http://localhost:5173](http://localhost:5173). The Vite server passes `/api` on to the app:

```bash
dotnet run --project backend/src/Arsenal.Api
npm run dev --prefix frontend
```

**Without a key.** The browser tests' fake Steam also works by hand. Start it in one terminal and the app in another (shown for bash), then look up `example-user`:

```bash
dotnet run --project backend/tests/Arsenal.FakeSteam -- 5198
```
```bash
STEAM_API_KEY=fake-steam-key STEAM_API_BASE_URL=http://127.0.0.1:5198 dotnet run --project backend/src/Arsenal.Api
```

## Checks

Backend tests, from the repository root:

```bash
dotnet test backend/Arsenal.slnx
```

Frontend checks, from `frontend/` after `npm ci`:

```bash
npm run lint
npm run typecheck
npm run build
npx playwright install --with-deps chromium    # once, and after Playwright is updated
npm run test:e2e
```

The browser tests build the frontend and start the app and a fake Steam themselves, on ports 5198 and 5199. They need no API key.

## Deployment

A push to main runs all of these checks in `.github/workflows/main_arsenal.yml`. Only if they pass does it update the Azure setup in `IaC/main.bicep` and deploy the app.
