# Crosswind build plan

Vertical slices for the first release of Crosswind, the roster generator that succeeds CrewBoard. Each slice is end to end: data, engine, API, UI and tests, and ends with something a user can do in the deployed app.

Status: draft for review, 31 December 2026.

## What the first release is

A signed-in user picks an airline, an aircraft family and a base, and gets a realistic 28-day roster built the way that airline builds rosters, within that airline's legal duty limits. They work through the roster at their own pace, marking legs as flown.

**Out of scope for this release:** career progression, XP, pay, ratings, flight scoring, simulator connection, a bidding screen, an admin UI, cargo operations.

## Assumptions to confirm

These were proposed in conversation but not all explicitly agreed. Each one changes the plan if it is wrong.

| # | Assumption | Status |
|---|---|---|
| A1 | Rosters are self-paced. A roster looks dated (weekdays, report times, days off) but the user advances through it when they choose. | Assumed, no objection |
| A2 | Seniority is a user-selected input (junior, mid, senior), shown only where the roster type uses it. | Agreed |
| A3 | Standby is revealed when the user reaches that day. | Agreed |
| A4 | Four roster types: fixed pattern, variable short haul, seniority trip lines, long-haul rotations. Standby is a shared ingredient. | Agreed |
| A5 | Launch airlines, one per type: Delta, Ryanair, KLM, Emirates, built in that order. | Agreed |
| A6 | Schedule data comes from the AeroDataBox API, subject to a free-tier test of its fields and coverage. Fallbacks in order: the US government on-time dataset (Delta only), the FlightAware personal key. VASchedules was dropped: its sign-up requires a virtual airline. | Agreed |
| A7 | Stack as listed below. | Drizzle and Neon agreed; rest proposed |
| A8 | Each airline and family pairing is assigned one roster type plus parameters in a seed file, with a source and a confidence level (evidenced, estimated, assumed). | Agreed in principle |
| A9 | This is a personal portfolio app with open sign-up. The AeroDataBox plan in use (Starter, $19 a month, 40,000 units) limits cached data to 7 days; plans from Growth ($99 a month) allow longer. The owner has accepted that for a personal project. | Agreed |
| A10 | A roster covers a generic 28-day block, not a named calendar month. | Agreed |
| A11 | Each roster stands alone. Nothing carries over from a previous roster. | Agreed |
| A12 | Calendar export, route map and weather are in the first release. Airport exclusions and share links are later. | Agreed |

## Stack

| Layer | Choice |
|---|---|
| Language | TypeScript, strict |
| Repo | pnpm workspaces: a web app plus a pure `domain` package |
| Framework | Next.js (App Router) |
| Hosting | Vercel Hobby |
| Database | Postgres on Neon Free |
| Database layer | Drizzle |
| Auth | Better Auth with its Drizzle adapter |
| Email | Resend |
| Validation | Zod, for API inputs and seed files |
| UI | Tailwind with shadcn/ui, themed from the Crosswind design system (dark, warm charcoal, coral accent, Space Grotesk and IBM Plex Mono) |
| Dates and time zones | One library used everywhere (Luxon unless Temporal is confirmed on Vercel's Node version) |
| Tests | Vitest, fast-check, Playwright |
| CI and data imports | GitHub Actions |
| Error tracking | Sentry |
| Local development | No Docker. Postgres.app for the development database; PGlite (in-process Postgres) for unit and integration tests; an in-memory fake email sender in tests, and emails printed to the terminal in development |

## Rules for every slice

A slice is done only when all of these hold:

- Typecheck, lint, unit tests and end-to-end tests pass in CI.
- The roster engine and duty rules live in a pure package: no database, network or clock access, and all randomness comes from a seed.
- The same request and seed always produce the same roster.
- The slice is deployed and its acceptance criteria were checked in the deployed app, not only locally.
- New curated data (bases, roster parameters, rule values) carries a source and a confidence level.

## Slice order

| # | Slice | Depends on |
|---|---|---|
| 0 | Walking skeleton | None |
| 1 | Accounts | 0 |
| 2 | Pick an airline, family and base (Delta data) | 0 |
| 3 | Generate one legal trip | 2 |
| 4 | Generate a month (seniority trip lines) | 3 |
| 5 | Save rosters and see history | 1, 4 |
| 6 | Work through a roster at your own pace | 5 |
| 7 | Standby days | 6 |
| 8 | Ryanair: fixed pattern and EU rules | 4 |
| 9 | KLM: variable short haul | 8 |
| 10 | Emirates: long-haul rotations | 8 |
| 11 | Launch readiness | 1 to 7 |
| 12 | Calendar export, route map and weather | 6 |

Slices 1 and 2 can run in parallel. Slices 8, 9 and 10 can start any time after slice 4 and do not block 5 to 7.

---

## Slice 0: Walking skeleton

**Goal:** an empty app that builds, tests and deploys, so every later slice ships the same way.

**Includes:** pnpm monorepo with a Next.js web app and a pure `domain` package; strict TypeScript; lint; Drizzle with migrations; Vitest, fast-check and Playwright; a development database on Postgres.app and PGlite for tests, with no Docker; an email sender interface with a fake for tests; CI on GitHub Actions; deployment to Vercel with a Neon database; Sentry; a project instructions file for Claude Code and a `docs/` folder holding this plan.

**Acceptance criteria**

- [x] One command starts the app locally from a fresh clone, given Postgres.app running and a database URL in the environment file. No Docker is needed.
- [x] One command runs typecheck, lint and all tests, and CI runs the same command on every push.
- [x] A health page in the deployed app reads a value from the database.
- [x] A lint rule or test fails the build if the `domain` package imports the database client, a network library or reads the system clock.
- [x] A deliberately thrown error in the deployed app appears in error tracking.
- [x] The design system's colour, type, spacing and corner tokens are in the Tailwind theme under the same names, and the health page uses them.
- [x] Unit and integration tests run on PGlite with no services to start, each run from an empty database.
- [x] End-to-end tests run against a throwaway Postgres database: Postgres.app locally, and GitHub Actions' built-in Postgres service in CI. No test ever connects to Neon.
- [x] The same Drizzle migrations apply cleanly to PGlite, Postgres.app and Neon.
- [x] One date and time library is chosen, and a lint rule or test blocks the built-in `Date` in the `domain` package.

---

## Slice 1: Accounts

**Goal:** a user can create an account and sign in securely.

**User can:** sign up with a username, email and password; verify their email; sign in with username or email; sign out; reset a forgotten password; sign in with a one-time code sent by email as a second step.

**Acceptance criteria**

- [ ] Sign-up requires a unique username, a valid email and a password meeting the length rule; the account cannot sign in until the email is verified.
- [ ] Sign-in works with either username or email.
- [ ] Every page needs sign-in, except the front page, the account pages and the health page.
- [ ] With 2FA on, a correct password leads to a code prompt, and a 6-digit code is emailed. The session starts only after the correct code.
- [ ] A code expires after 5 minutes, works once, and is locked out after 3 wrong attempts.
- [ ] "Trust this device" skips the code on that device for 30 days.
- [ ] Password reset emails a single-use link that expires; using it signs out all other sessions and does not sign the user in automatically.
- [ ] Reset and sign-in responses are identical for existing and non-existing accounts.
- [ ] One-time codes are stored hashed, and the username-availability endpoint is disabled or rate limited.
- [ ] Sign-in, code entry and reset requests are rate limited per account and per IP.
- [ ] End-to-end tests cover sign-up, verification, sign-in with 2FA, and reset, reading codes and links from the fake email sender.

**Notes:** use the library's flows, not hand-written ones. Review every change in this slice by hand.

---

## Slice 2: Pick an airline, family and base

**Goal:** real Delta schedule data is in the database and the picker reflects it.

**User can:** open the generator page, choose Delta, see only the aircraft families Delta flies, choose one, and see only the bases that have departures for that family.

**Includes:** reference tables (airport, aircraft type, aircraft family, airline, base, schedule dataset, scheduled leg); seed files for families, the airline and its bases; an offline import script with one adapter per data source, starting with AeroDataBox; a fetch script that pulls a chosen complete past week (Monday to Sunday) of departures and arrivals for each of the airline's hub and base airports and saves it as a file for the import; the US rule set's limits as a seed file, since publishing needs a rule set (the checker that applies them is slice 3); a derived route view.

**Tested on 31 December 2026:** three AeroDataBox requests (Atlanta and Budapest 12 days ahead, Budapest one day back). Times matched Flightradar24 exactly. For future dates the aircraft model is generic and wrong at variant level (a Wizz A321neo came back as "Airbus A320") and there is no registration. For a past date the same flight came back as "Airbus A321 NEO" with the correct registration. So the timetable is built from past dates.

**First week to fetch:** Monday 7 to Sunday 13 December 2026, which avoids both Thanksgiving and Christmas. One request for 7 December proves the history is available before the full fetch.

**Cost:** 2 units per airport request, so 28 units per airport for a week. Delta's 8 A320 base airports need 112 requests, 224 units.

**Request settings:** `direction=Both`, `withLeg=true`, `withCodeshared=false`, `withCargo=false`, `withPrivate=false`, `withCancelled=true`, in windows of at most 12 hours.

**Acceptance criteria**

- [x] Airports are imported with ICAO and IATA codes, coordinates and time zone; every airport referenced by a leg has a time zone.
- [x] Each scheduled leg has: airline, flight number, origin, destination, local departure and arrival times, days-of-week mask, validity dates, aircraft type, block minutes, dataset and source.
- [x] The import reads source files through an adapter, so adding a second source does not change the tables or the generator.
- [x] The fetch covers seven consecutive past days of both departures and arrivals at every hub and base airport, and the import builds each leg's days of operation from them.
- [x] The import uses scheduled times only, never revised or actual times, and keeps cancelled flights, since they are part of the timetable.
- [x] A flight is dropped if its codeshare status is `IsCodeshared`; `Unknown` and `IsOperator` are kept. (Most Delta flights came back as `Unknown`.)
- [x] A flight missing an airport code or a scheduled time at either end is dropped and counted in the report.
- [x] Flight numbers are stored without the space the source includes ("DL 1699" becomes "DL1699"), and the hub's own airport, which the source omits, is filled in.
- [x] A model-name table maps the source's text ("Airbus A321 NEO", "Boeing 737-800") to ICAO type codes. A name that is generic ("Boeing 737", "Boeing 757") maps to a family with no specific type.
- [x] Each leg stores the aircraft type seen most often across the week, plus the registration per day where the source gives one.
- [x] A leg whose aircraft data was schedule-only (quality `Basic`, no registration) is marked as family-level, and the UI shows the family, not a specific type.
- [x] The import report states which week was fetched and warns if it includes a public-holiday period.
- [x] Every outbound leg from a base has at least one return leg to that base in the data; the import report lists any outstation with no way back.
- [x] The fetch script reports how many API units it used, and refuses to run past a unit budget set in its configuration.
- [ ] Ten imported flights, chosen at random, match a live flight tracker for route, departure time and aircraft family. (Not checked: Flightradar24 does not go back to the imported week. Aircraft looked right for three flights. Check against a newer week when one is imported.)
- [x] Cargo flights and codeshare duplicates are excluded.
- [x] Every aircraft type on an imported leg maps to a family or is on a curated skip list (types Crosswind does not offer, such as the 717, CRJ and Embraer jets). Anything else is reported as unmapped and stops the import. The report counts skipped flights by type.
- [x] Fetched files are never committed: they are saved to a git-ignored folder, and tests use made-up flights.
- [x] The import is repeatable: running it twice leaves the same rows, and it never changes curated tables (bases, families, roster profiles).
- [x] The picker shows the number of weekly departures for the chosen airline, family and base, and hides combinations with none.
- [x] A data page lists each dataset with its source, licence and import date.
- [x] An airline is either draft or live. Only live airlines appear in the picker; a draft airline's data is fully usable from the command line.
- [x] `airline import <code> <file>` loads a schedule file as a draft dataset and prints a report: legs, routes, aircraft types, anything unmapped or dropped.
- [x] `airline bases <code>` lists airports ranked by weekly departures per aircraft family, as candidates for the base list.
- [x] `airline apply <file>` validates a roster profile against the profile schema and loads it; an invalid file changes nothing and names the failing field.
- [x] `airline publish <code>` and `airline unpublish <code>` switch an airline between draft and live. Publish refuses if the airline has no bases, no profile or no rule set.
- [x] Every command defaults to the local database. Running against production needs an explicit flag and a typed confirmation, and every write command has a dry-run mode.

**Risks:** real aircraft detail depends on the source having live coverage at that airport; where it does not, legs fall back to family level. A past week reflects what was scheduled that week, so a holiday week gives an unusual timetable. The provider's pricing page gives at least 180 days of history on every plan; the first request confirms it. The response describes only the far end of each flight, so a hub's own details come from its appearances in other airports' data; if any are missing, a public-domain airport list is the fallback. Regional partner flights appear under the mainline airline's code. Pulling by hub and base airport captures every flight that touches one, in both directions. It misses only flights between two airports that are neither, which are rare for the launch airlines and not needed to build a roster.

---

## Slice 3: Generate one legal trip

**Goal:** prove the hard part on the smallest scale: chaining real legs into a legal multi-day trip.

**User can:** press Generate and see one trip of 1 to 4 days from their base: each day's legs in time order, report and release times, overnight stops, and totals.

**Includes:** the duty-rule engine, reading the US rule set seeded in slice 2; a trip builder; a trip view.

**Acceptance criteria**

- [x] Every trip starts and ends at the chosen base.
- [x] Within a duty day, each leg departs from the airport where the previous leg arrived, after at least the minimum turnaround.
- [x] Report time is 60 minutes before the first departure and release is 30 minutes after the last arrival (both configurable per airline).
- [x] Each duty day is within the maximum duty period for its report time and number of legs, and within the daily flight-time limit.
- [x] Rest between duty days is at least 10 hours.
- [x] All legs in a trip use aircraft from the chosen family.
- [x] The rule checker is a separate function that takes any trip and returns either "legal" or a list of named violations.
- [x] A property test generates at least 1,000 trips across random seeds and bases, and the checker reports zero violations.
- [x] Table tests feed the checker hand-written illegal trips (short rest, over-length duty, broken chain) and each is rejected for the right reason.
- [x] Generation for one trip completes in under 500 ms on the deployed app.
- [x] If no legal trip exists for the inputs, the user sees a clear message, not an error page.

---

## Slice 4: Generate a month (seniority trip lines)

**Goal:** a full Delta-style monthly roster.

**User can:** choose a seniority level, generate a 28-day roster, see it as a four-week calendar with trips, days off and totals, open any duty for detail, and regenerate for a different result.

**Acceptance criteria**

- [x] The roster covers 28 consecutive days starting on a Monday, each marked as a flying duty (`FLT`), a layover day with no report (`LAY`), a day off (`OFF`), or (from slice 7) standby (`SBY`).
- [x] Total credited hours fall inside the airline profile's range. Profiles hold per-month figures from the research, and the generator scales them to 28 days.
- [x] The roster respects the cumulative limits: 100 flight hours in any 672 hours, 60 duty hours in any 168 hours and 190 in any 672 hours, and 30 consecutive hours free of duty in any 168 hours.
- [x] Days off meet the profile's monthly minimum.
- [x] Seniority changes the result in a measurable way: across 200 seeds, senior rosters have more weekend days off and fewer early reports than junior rosters.
- [x] The whole-roster checker reports zero violations across at least 500 seeded rosters covering every base and family combination.
- [x] The same request and seed reproduce the identical roster; a "regenerate" action uses a new seed.
- [x] The month view shows block hours, duty hours, number of legs, days off and nights away.
- [x] Each roster shows which roster type and rule set produced it, and the confidence level of that airline's profile.
- [x] Generation completes in under 2 seconds on the deployed app.
- [x] `airline preview <code> --family --base --seed` prints a generated roster for a draft or live airline in the terminal.
- [x] `airline check <code>` generates at least 500 seeded rosters across the airline's bases and families and reports any rule violations. Publishing an airline is blocked until this passes.

**Profile:** the Delta A320 profile is written (`dal-a320.profile.json`). Line values, the line window, reserve days off and the short-call window come from the pilots' union handbooks and contract documents. Trip lengths, legs per day and regular-line days off come from forum posts. Standby share, call-out probability and the seniority effects are design choices marked "assumed".

**Risks:** Delta's pilot agreement became amendable on 31 December 2026, so the contract figures may change. The A320 base list comes from the union's May 2026 report and should still be checked against the schedule data.

---

## Slice 5: Save rosters and see history

**Goal:** rosters belong to accounts.

**User can:** preview as many drafts as they like, save one, see a list of saved rosters, reopen one, and delete one.

**Acceptance criteria**

- [ ] Generating does not save; only an explicit Save stores the roster.
- [ ] A saved roster stores the request, the seed, the dataset version and the full generated result, so it looks the same after a later schedule import.
- [ ] A user can see and open only their own rosters; requesting another user's roster by ID returns not found.
- [ ] The history list shows airline, family, base, roster type, date saved and progress.
- [ ] Deleting a roster asks for confirmation and removes it and its flown records.
- [ ] Unsigned visitors are redirected to sign-in from all roster pages.

---

## Slice 6: Work through a roster at your own pace

**Goal:** the roster becomes something you fly, not just read.

**User can:** see their current duty, open a flight-plan link for the next leg, mark legs as flown, finish a duty and move to the next, with days off passing automatically.

**Acceptance criteria**

- [ ] A saved roster has exactly one current position; the home page shows the next leg to fly.
- [ ] Legs can only be marked flown in order within a duty.
- [ ] Completing the last leg of a duty advances to the next duty; days off in between are skipped and shown as passed.
- [ ] A user can skip a leg or a whole duty; skipped items are recorded as skipped, not flown.
- [ ] Each leg has a link that opens SimBrief pre-filled with airline, flight number, origin, destination and aircraft type.
- [ ] Each flown leg stores airline, flight number, origin, destination, aircraft type, block minutes and the time it was marked. This record is the hand-off point for a future career phase.
- [ ] Progress (legs flown, hours flown, duties left) is shown on the roster and in history.
- [ ] A user can have more than one roster in progress and switch between them.
- [ ] No feature depends on the real date or time.

---

## Slice 7: Standby days

**Goal:** rosters include standby, and the outcome is a surprise.

**User can:** choose whether a roster includes standby; see standby days in a roster; and on reaching one, press a button to report and find out whether they are called out and to what.

**Decided for this release:** one kind of standby (on call at home at short notice); a call-out is a single duty that starts and ends at base on that day; the generator has a standby on/off switch. Multi-day call-outs, airport standby and long-notice reserve come later.

**Acceptance criteria**

- [ ] The generator has a standby switch, on by default. With it off, the roster contains no standby days and still meets its hours and days-off targets.
- [ ] Junior rosters on the trip-lines type contain more standby days than senior ones; the share per seniority level is a profile parameter.
- [ ] A standby day shows its window (start and end time) and type (short call).
- [ ] A standby day becomes actionable only when it is the user's current item; a "Report for standby" button triggers the reveal.
- [ ] A call-out shows a call time and a report time, with the gap between them set by the profile (research found about 2 to 3 hours for short call).
- [ ] An assigned duty starts and ends at base within that single day.
- [ ] A released day is marked done and the user moves to the next item.
- [ ] The outcome is not visible in the month view, the API response or the page source before the user reaches that day.
- [ ] An assigned duty is legal: it fits within the standby window's rules and does not break rest or cumulative limits for the rest of the roster. The checker confirms this in a property test.
- [ ] The outcome is derived from the roster's seed, so reopening the roster never changes it.
- [ ] Call-out probability is a profile parameter, labelled "assumed" (no sourced value exists).

---

## Slice 8: Ryanair (fixed pattern)

**Goal:** a second airline, a second roster type and a second rule set.

**User can:** pick Ryanair, the 737 family and a base, and get a fixed-pattern roster of day trips.

**Includes:** adding Ryanair entirely through the command-line tool (import, bases, apply, preview, check, publish), as the first test of the add-an-airline process; seed data for its bases; the EU rule set; the fixed-pattern roster type.

**Acceptance criteria**

- [ ] Ryanair's legs import with no change to the import code beyond seed data, and all of its operating units appear to the user as one airline.
- [ ] Every base offered in the picker has enough departures and returns to fill a duty day.
- [ ] The roster follows the profile's pattern (default 5 days on, 4 off) for the whole month.
- [ ] Work blocks alternate between early and late duties; no block mixes the two.
- [ ] Every duty starts and ends at the base, with no nights away.
- [ ] Each duty has 2 to 4 legs.
- [ ] EU limits hold: duty period within the table for report time and legs, 100 flight hours in 28 days, rest of at least the previous duty or 12 hours at base, and 36 hours including 2 local nights in every 168 hours.
- [ ] The seniority control is hidden for this roster type.
- [ ] The whole-roster checker reports zero violations across at least 500 seeded rosters.

**Risks:** Ryanair operates under several airline codes and has many bases, so base seed data is the bulk of the manual work in this slice.

---

## Slice 9: KLM (variable short haul)

**Goal:** the third roster type.

**User can:** pick KLM, a short-haul family and Amsterdam, and get a roster with no fixed pattern.

**Acceptance criteria**

- [ ] Work blocks and days off vary in length within the profile's limits; no repeating fixed pattern.
- [ ] The roster mixes single-day duties and tours of 2 or more days with overnight stops.
- [ ] Days off meet the profile's monthly minimum, and block hours fall in the profile's range.
- [ ] Standby days appear with the call-out notice times from the profile.
- [ ] EU limits hold, including rest away from base (at least the previous duty or 10 hours).
- [ ] The whole-roster checker reports zero violations across at least 500 seeded rosters.

**Risks:** research found KLM's rolling four-week roster and request system but no firm figure for monthly hours or days off. Those parameters start as "estimated".

---

## Slice 10: Emirates (long-haul rotations)

**Goal:** the fourth roster type, and the first with time zones and extra crew.

**User can:** pick Emirates, a widebody family and Dubai, and get a roster of long-haul rotations with layovers and recovery days.

**Acceptance criteria**

- [ ] Each rotation is an outbound flight, a layover, and a return to base (multi-sector rotations allowed where the schedule has them).
- [ ] Layover length falls in the profile's range, and recovery days follow each rotation per the profile.
- [ ] All times are shown in both local time and base time, and durations are correct across time zones and date changes.
- [ ] Flights above the two-pilot flight-time limit are marked as needing an extra pilot, and the longer duty limit for that crew size is applied.
- [ ] Monthly block hours fall in the profile's range and days off meet its minimum (research found a minimum of 8).
- [ ] The whole-roster checker reports zero violations across at least 500 seeded rosters.
- [ ] The roster states which rule set was used and that it is a stand-in.

**Risks:** the UAE duty rules found in research were an unofficial, probably outdated copy. Use the best-sourced rule set of the same family as a labelled fallback until the current rules are read.

---

## Slice 11: Launch readiness

**Goal:** safe to share the link.

**Acceptance criteria**

- [ ] A scheduled GitHub Actions job exports the database daily, and a restore from one export has been tested once (Neon Free keeps only a 6-hour restore window).
- [ ] Public sign-up is open by default, and an environment setting can close it.
- [ ] No uptime monitor or scheduled ping keeps the database awake.
- [ ] A user can delete their account and all their data.
- [ ] A privacy page says what is stored (username, email, rosters) and why.
- [ ] An about page credits every data source with its licence, and explains what "evidenced", "estimated" and "assumed" mean.
- [ ] Generation endpoints are rate limited per user.
- [ ] Email sends from a verified custom domain with SPF, DKIM and DMARC set.
- [ ] The app works on a phone-width screen for the picker, month view and current-duty page.
- [ ] Error tracking is alerting to an inbox you read.

---

## Slice 12: Calendar export, route map and weather

In the first release. Build in any order after slice 6.

| Feature | Acceptance criteria |
|---|---|
| Calendar export | A user can pin a roster to a start date and download an iCal file whose events match the roster's duties in the correct time zones. |
| Route map | A duty's legs are drawn on a map (carried over from CrewBoard). |
| Weather | The next leg shows current METAR for origin and destination (carried over from CrewBoard). |

---

## Adding an airline

The same steps apply to every new airline, all from the command line:

1. `airline import` the schedule file as a draft.
2. `airline bases` to see candidate bases, then write the base list into the seed file.
3. Research and review a roster profile: one of the four roster types, its parameters, and a source and confidence level for each.
4. `airline apply` the profile.
5. `airline preview` a few rosters and read them.
6. `airline check`, then `airline publish`.

An airline that fits an existing roster type and rule set needs no code. A new regulator needs a rule file. A fifth roster type is engineering work.

## Open items

| Item | Why it matters | Who |
|---|---|---|
| Buy a domain | Resend needs one to send to addresses other than your own (to be confirmed at sign-up) | You, before slice 1 ships |
| Find the current UAE duty rules | Slice 10 uses a stand-in until then | Research |
| Confirm A1 and the proposed parts of the stack | Each changes several slices | You |

## Kept for a later phase

Career progression and pay, flight scoring, a bidding screen, an admin screen in the app (the command-line tool covers this for now, and needs no admin role), heuristics for assigning roster types to airlines without data, more airlines, airport exclusions, share links, rosters that continue from the previous one, and a switch to openly licensed schedule data if the app opens to the public. The flown-leg record from slice 6 and the generator's explicit request (which never reads user state) are the two hooks those features will attach to.
