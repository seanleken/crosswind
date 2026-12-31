# Crosswind

Crosswind generates realistic airline pilot rosters for flight simulator pilots. A signed-in user picks an airline, an aircraft family and a base, and gets a 28-day roster built the way that airline builds rosters, inside that airline's legal duty limits. They work through it at their own pace, marking legs as flown.

The name is only a name. Do not theme copy, code names or visuals around wind, weather or direction.

## Read first

- `docs/build-plan.md`: the slices, in order, each with acceptance criteria. Work one slice at a time.
- `docs/design-system.md` and `packages/web/src/styles/theme.css`: the look and the written UI patterns.
- `docs/mockups/`: reference screens, with a README saying which slice each belongs to.
- `seed/`: curated airline data. Every curated value has a source and a confidence level.

## Scope

In: accounts (username, password, reset, email 2FA), roster generation for four roster types, saved rosters, self-paced flying, standby reveal, calendar export, route map, weather.

Out, do not build: career progression, XP, pay, ratings, flight scoring, any simulator connection, a bidding screen, an admin UI or admin role, cargo, roster disruptions, a captain or first officer choice.

## Stack

TypeScript (strict), pnpm workspaces, Next.js App Router on Vercel, Postgres on Neon, Drizzle, Better Auth with the Drizzle adapter, Resend, Zod, Tailwind with shadcn/ui, Vitest, fast-check, Playwright, GitHub Actions, Sentry. No Docker.

Check the installed version's documentation before using Better Auth, Drizzle, Tailwind or Next.js APIs. Do not rely on memory for them.

## Layout

```
packages/domain   Pure roster engine, duty rules, types. No I/O.
packages/db       Drizzle schema, migrations, queries.
packages/web      Next.js app: routes, UI, auth wiring.
scripts/          Offline schedule imports and seeding.
seed/             Curated data: airlines, bases, roster profiles, rule sets.
docs/             Build plan, design system, research.
```

## Commands

Keep these current.

- `pnpm check`: typecheck, lint, unit and integration tests, run side by side. Must pass before any slice is called done.
- `pnpm dev`: create the local Postgres.app database if missing, migrate it and run the app. Emails, with their codes and links, are printed to the terminal. Copy `.env.example` to `.env` first. Refuses a database that is not local.
- `pnpm test:e2e`: build the app and run Playwright against a new Postgres database, dropped at the end. Needs `pnpm --filter @crosswind/web exec playwright install chromium` once.
- `pnpm db:generate --name <name>`: write a migration from `packages/db/src/schema.ts`.
- `pnpm db:migrate`: apply migrations to `DATABASE_URL`. Refuses a database that is not local unless given `--remote`.
- `pnpm db:seed`: write the curated families, aircraft types, airlines and rule sets from `seed/`. Repeatable.
- `pnpm airline <command>`: the admin tool. Working now: `fetch` (needs `AERODATABOX_API_KEY`; saves to `data/`), `import`, `bases`, `apply`, `preview` (prints a roster), `check` (500 rosters through the rule checker; `publish` runs it too), `publish`, `unpublish`. For a live airline, `import` and `apply` run the roster check first and change nothing if it fails. It defaults to the local database, has a dry-run mode, and needs an explicit flag and a typed confirmation for production. There is no admin role or admin screen in the app.

## Rules that are not negotiable

1. **`packages/domain` is pure.** No database client, no network, no file system, no `Date`, no `Math.random`. Time comes in as arguments. Randomness comes from a seeded generator passed in.
2. **Same request and seed, same roster.** A test must prove it for every roster type.
3. **The generator never reads user state.** Its input is an explicit request: airline, aircraft family, base, seniority, standby on or off, seed, plus the legs and rule set loaded by the caller.
4. **Every generated roster passes the rule checker.** The checker is a separate function from the generator. Property tests run at least 500 seeded rosters per roster type with zero violations.
5. **Imports never touch curated tables.** Schedule imports write datasets and legs only. Bases, families, roster profiles and rule sets come from `seed/`.
6. **Curated values carry provenance.** Each has `source`, `confidence` (`evidenced`, `estimated` or `assumed`) and a note. Never invent a real-world number. If one is missing, add it as `assumed` and say so in the pull request.
7. **Airports are stored by ICAO code and shown by IATA code.** Every airport record has both. A crew base is a display code plus a list of airports; most have one, and New York (`NYC`) has JFK and LGA. A trip starts and ends at the same airport.
8. **One date and time library.** All times are stored in UTC with the airport's time zone alongside. Never do time-zone arithmetic by hand.
9. **Tests never connect to Neon.** Unit and integration tests use PGlite. End-to-end tests use a throwaway Postgres database.
10. **Standby outcomes stay hidden.** They are decided at generation, stored server-side, and never sent to the client before the user reaches that day.
11. **Fetched schedule data is never committed.** The repository is public. Fetched files go in `data/`, which git ignores. Tests use made-up flights.

## Needs a human

Stop and ask before: changing anything in auth flows or session handling; writing a migration that drops or rewrites data; adding a dependency or a third-party service; changing a curated value marked `evidenced`; anything touching secrets or production data.

## UI conventions

- Dark only. Use the theme tokens; never hard-code a colour, radius or font.
- Sans (Space Grotesk) for headings, routes, buttons and prose. Mono (IBM Plex Mono) for anything read as a code, time or number.
- Times: `1055Z`, four digits, no colon. Local time second and smaller: `0555L ATL`. Durations: `07:45`.
- Duty codes: `FLT`, `LAY`, `SBY`, `OFF`, uppercase, in their duty colour, always as text.
- One accent-filled button per view.
- Real `<button>`, `<a>` and labelled inputs. Targets at least 44px tall.
- No images, illustrations or emoji.

## How to work

- Take the next unfinished slice from the build plan. Restate its acceptance criteria as tests first, then build until they pass.
- Keep changes small and reviewable. One slice may be several pull requests.
- A slice is done when its criteria pass in CI and were checked in the deployed app.
- If a criterion turns out to be wrong or impossible, say so and propose a change to the plan. Do not quietly work around it.
