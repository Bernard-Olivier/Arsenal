# Story: Mock Username Login

- Status: not started
- Dependency: none

## Description
Users can log in to the site with a mock authentication system: entering a username only (no password). A real identity provider (separate identity server, Google SSO) will replace this later, but for now the login page and any auth-related code live under their own `identity` directory in the Pages Router, so the API surface is reachable by third parties in the same way as the existing `src/pages/api/test.ts` connectivity endpoint.

On successful login, the user is redirected to the Transaction Visualizer tool's landing page (the upload page).

The resulting session persists independently of any data TTLs used by tools built on top of it (e.g. the 5-hour banking data cache in later stories) — the session itself does not expire on that same schedule.

## Acceptance Criteria
- A login page exists under `src/pages/identity/` where a user can submit a username with no password.
- Submitting a valid (non-empty) username creates a session for that user, set via a session cookie.
- On successful login, the user is redirected to the Transaction Visualizer tool's landing page.
- The identity/login API routes live under `src/pages/api/identity/` (or equivalent identity-scoped path), separate from any tool-specific code.
- A logged-out user attempting to access a protected tool route is redirected to the login page.
- The session does not expire alongside any tool-specific data TTL — it remains valid independently (e.g. until the browser session ends or a longer-lived expiry).

## Notes
- This is a placeholder auth system. A real identity server and Google SSO are planned for later and are out of scope here.
- No separate identity database is needed for this story — session state can be held in memory/cookie without a persisted user table.

## Open Questions
- Exact session cookie lifetime/expiry policy (e.g. browser-session cookie vs. a fixed long TTL) — to be decided during implementation.
