# Arsenal

Full-stack site hosting multiple independent tools. Built with Next.js (App Router), TypeScript, Tailwind CSS v4.

## Getting Started

Set `STEAM_API_KEY` in `.env.local` (needed for the Steam Intersect tool):

```bash
STEAM_API_KEY=your_key_here
```

Run the dev server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Commands

- `npm run dev` — dev server
- `npm run build` — production build
- `npm run start` — run production build
- `npm run lint` — ESLint
- `npm test` — run vitest suite
- `npx vitest run <path>` — run a single test file
- `npx tsc --noEmit` — typecheck

## Tools

- **Steam Intersect** (`src/app/steam-intersect/`) — find common games across Steam friends' libraries.
- **Bank Statement Customizer** (`src/app/bank-statement-customizer/`) — view the transactions in a Capitec CSV statement.

## Architecture

Each tool lives under `src/app/<tool>/`, independent of other tools. Code shared across tools goes in `src/app/_lib/` or `src/app/_components/`. See `.claude/rules/standards.md` for full conventions.
