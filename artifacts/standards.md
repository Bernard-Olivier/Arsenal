# Standards

## Project

Full-stack website, hosts multiple tools. ASP.NET Core (.NET 10) backend in `backend/`, React and TypeScript frontend in `frontend/`, deployed as one app.

- **Wrapper**: Home page is wrapper for all tools. Every page uses the shared root layout, `frontend/src/shared/RootLayout.tsx`.
- **Separate tools**: Tools don't reference each other. Each tool must add or remove without breaking wrapper site or other tools.
- **Shared files**: Code shared across tools goes in `frontend/src/shared/`, or in a folder named after what it does in the matching backend project (e.g. `backend/src/Arsenal.Application/Steam/`). No duplicating per tool.
- **Abstraction**: Shared systems (e.g. caching) go through one common interface, so implementation can change without touching tools.
- **Styling**: Component styling pulls from the shared design tokens in `frontend/src/index.css`, not one-off hardcoded values, for consistent look across tools.
- **Secrets and personal data**: Never commit or log keys or personal data. Tests and examples use made-up identities only.

## Design Principles

- **Clean Architecture**: Dependencies point inward only, toward the Domain project. Business logic, orchestration, infrastructure stay separated.
- **Services**: Group logic into services to decouple parts of app.

## C# Standards
- Follow standard .NET conventions. Nullable reference types are on and warnings are errors.
- Every type, function and member has an XML doc comment (`/// <summary>`), private ones included. Use `<param>`/`<returns>` where the signature alone isn't self-evident. Tests are the exception: the names of test methods, fields and constants describe them.
- Return expected failures as typed results. Exceptions are for bugs and broken configuration.
- Use minimal API endpoints, one file per tool. Failures are ProblemDetails with a machine-readable `code` and a matching HTTP status.
- Pass the `CancellationToken` on to every outside call.
- Take the current time from `TimeProvider`, so tests can control it.

## TS Standards
- Follow standard TypeScript best practices, in strict mode.
- Every function and every property (type/interface members, class fields) has a JSDoc description (`/** ... */`). Use `@param`/`@returns` where the signature alone isn't self-evident.

## React
- Use Zustand for state management.
- One self-contained store per tool, with data and actions together.
- Each tool calls the backend through its own `api.ts`, which returns failures as results instead of throwing.

## Testing
- **Backend**: xUnit unit tests for logic, plus endpoint tests against the fake Steam.
- **Frontend**: Playwright browser tests against the real app. No frontend unit tests.
