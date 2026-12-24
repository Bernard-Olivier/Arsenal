# Testing

## Backend
- Unit test logic (`_lib/`) with Vitest. See `CLAUDE.md` for the test layout.

## Frontend
Verify every UI change in a real browser with Playwright before calling it done.

- **Ad hoc only**: Write scripts in the session scratchpad or temp directory. Don't commit scripts or screenshots, and don't add `@playwright/test` or a test suite.
- **Loading Playwright**: Scripts outside the repo can't resolve `playwright` by name. Run them from the project root and use:
  ```js
  import { createRequire } from "node:module";
  const { chromium } = createRequire(process.cwd() + "/package.json")("playwright");
  ```
- **Server**: Use a running dev server if there is one, otherwise start `npm run dev` in the background. Only stop a server you started.
- **Check**:
  - The changed behaviour, by using the page as a user would.
  - Console errors, uncaught page errors and failed requests.
  - Screenshots at desktop (1280x800) and mobile (390x844) widths. Look at them.
- **Waiting**: Wait for elements or state, not fixed timeouts. Don't use `networkidle`, the dev server keeps a connection open.
- **Report**: Say what was checked and what wasn't. If the browser check couldn't run, say so.

If Chromium is missing, run `npx playwright install chromium`.

## Steam data
- Steam calls run server-side, so `page.route()` can't mock them. Full flows need `STEAM_API_KEY` in `.env.local`.
- Profiles and friend lists are personal information. Use a test account or one whose owner agreed, and don't put real Steam IDs, names or keys in scripts, tests or commits.
- Delete screenshots that show real profiles once checked.
