# Cloning APL's career, inventing its rosters

A web MVP of A Pilot's Life – Chapter 2 (APL v2) is feasible for one TypeScript developer in roughly 35 to 54 working days (a judgement-based estimate) and can run for $0 to about $8 a month. Three findings reshape the scope. First, APL v2 has no roster: it produces a short list of real-route legs with no dates, duty days or rest rules, so airline-specific rostering is new design work, not cloning. Second, APL's flight score comes entirely from simulator telemetry, and score drives XP, pilot rating and hiring odds, so a web version needs a substitute input before "identical progression" means anything. Third, most of the progression model is published (rank thresholds, rating formula, distance factors, offer rules, pay formula, contracts), but several values are unpublished or rest on April 2022 beta screenshots and on automated extraction of the manual, so an exact copy is not possible today. Schedule data is the main external dependency: APL's own supplier (VASchedules) sells airline packs from £5 but publishes no redistribution licence, and the only clearly licence-clean free route is deriving timetables from open ADS-B flight logs. Rostering evidence is solid for European low-cost carriers, US bidding and the regulators' flight-time rules, thin for most legacy and Gulf carriers, and absent for many airlines including Kenya Airways.

## APL v2 is a route-list generator wrapped in a server-side career

APL v2 is a Windows desktop client talking to a server-side account. Its official feature set covers a job market, a schedule generator, simulator-tracked flight scoring, weekly pay by contract type, a shop, leaderboards, events, reports and 30 achievements ([SimBitWorld features](https://www.simbitworld.com/projects/features_apl_v2.html), [manual rev 2.3](https://www.simbitworld.com/docs/SBW_APL_MANUAL_V2.pdf)). The manual describes no exams, training flights, loans, expenses, sick leave or vacation. Only flight tracking and scoring need the simulator, through FSUIPC or XPUIPC; ranks, rating, job market, contracts, pay, shop, schedule generation, logbook, reports, achievements, leaderboards and events are all account logic that a web app can reproduce ([manual](https://www.simbitworld.com/docs/SBW_APL_MANUAL_V2.pdf)). No web version of APL and no way to log an APL flight without telemetry was found, and the one similarly named GitHub project is an unrelated offline logbook ([GitHub](https://github.com/Gilsonmmjr22/My-Pilot-s-Life)).

The schedule generator is simpler than the product's marketing suggests. The player picks a haul length (short, medium, long), one of three types (round trips from a hub, random, random continued), a hub and optionally an aircraft, and receives legs drawn from the current employer's real routes, restricted to aircraft families the pilot holds a licence for ([manual](https://www.simbitworld.com/docs/SBW_APL_MANUAL_V2.pdf), [changelog](https://www.simbitworld.com/docs/SBW_APL_V2_CHANGELOG.txt)). Regeneration is unlimited. A first-party sample schedule shows **five legs whose departure times are not chronological** (08:44, 14:30, 17:00, 13:34, 17:40), while a 2025 user complaint implies about ten legs per schedule; the leg count is unconfirmed ([gallery image 04](https://www.simbitworld.com/media/images/gallery/apl_v2/04.png), [AVSIM](https://www.avsim.com/forums/topic/669514-a-pilots-life-disappointing/page/2/)). Users confirm that departure time affects nothing and that consecutive legs are not sequenced in time ([MSFS Forums](https://forums.flightsimulator.com/t/anyone-used-a-pilots-life-chapter-2/516061?page=7)). The definitions of the three schedule types and the nautical-mile bands behind short, medium and long are not published.

This matters for the first core requirement. In APL, schedule content depends on the career only through employer and owned licences, so "random schedule generation not tied to progression" amounts to removing those two filters and letting the user pick any airline, base and aircraft. Just Flight's Fly the Line already ships that idea as a "Schedule Mode" with no career mechanics, and a 2022 AVSIM request for exactly this (a random roster from real routes for any airline) found APL closest but locked to career mode ([Just Flight](https://www.justflight.com/product/fly-the-line-short-haul-edition), [AVSIM](https://www.avsim.com/forums/topic/623571-looking-for-a-random-roster-generator/)). One APL rule to carry over or consciously drop: flights from APL's separate random-flight tool earn no XP, no pay and do not move the rating ([manual](https://www.simbitworld.com/docs/SBW_APL_MANUAL_V2.pdf)).

The product itself is in maintenance. A developer statement relayed from Discord in April 2025 describes a one-person side project provided as-is and not in active development, while small builds continue (2.2.1.188 in December 2026) ([AVSIM](https://www.avsim.com/forums/topic/669514-a-pilots-life-disappointing/), [SimMarket](https://secure.simmarket.com/simbitworld-a-pilots-life-chapter-2.phtml)). It sells for €30 plus VAT as a one-off purchase ([SimBitWorld](https://www.simbitworld.com/projects/apl_v2.html)). SimBitWorld's terms and conditions were not read, so any restrictions on reusing its mechanics, name or text are unknown.

## Most of the progression model is published; a handful of values are not

Progression runs on two independent axes. XP sets pilot rank, with automatic promotion and no hour or flight-count requirement. Pilot rating, a 0 to 100 average of flight scores, combines with rank to decide which airline tiers (one to five stars) make offers and how likely an application is to succeed. Pay is an hourly rate from pilot rank plus airline rank, paid weekly with a contract modifier ([manual](https://www.simbitworld.com/docs/SBW_APL_MANUAL_V2.pdf)). No XP loss, demotion or performance-based firing exists; contracts end only through inactivity or resignation.

Every value below carries a reliability label. **M** means the official manual, read through an automated extraction tool that returned the same numbers across several passes; nobody on this research has eyeballed the PDF, so check the tables before hard-coding them. **S** means read from SimBitWorld's own gallery screenshots of an April 2022 pre-release beta build, so values may have changed. **U** means user-reported on forums or blogs. **I** means inferred by the researchers.

| Element | Rule or value | Label | Source |
|---|---|---|---|
| Starting state | Junior First Officer, rating 90, $5,000 bank | M, $5,000 also U | [manual](https://www.simbitworld.com/docs/SBW_APL_MANUAL_V2.pdf), [forum](https://forums.flightsimulator.com/t/anyone-used-a-pilots-life-chapter-2/516061?page=5) |
| Ranks by XP | JFO 0–2,000; FO 2,000–5,000; SFO 5,000–10,000; Captain 10,000–20,000; Senior Captain L1 20,000–50,000; L2–L10 in 30,000 steps to 320,000 | M, corroborated U | [manual](https://www.simbitworld.com/docs/SBW_APL_MANUAL_V2.pdf), [blog](https://grizzlybearsims.com/captain-at-last-my-journey-through-a-pilots-life-career-mode/) |
| Rank value for pay and hiring | 1 to 5; all Senior Captain levels count as 5 | M | [manual](https://www.simbitworld.com/docs/SBW_APL_MANUAL_V2.pdf) |
| Pilot rating | (mean of last 10 scores + mean of all scores) / 2 | M | [manual](https://www.simbitworld.com/docs/SBW_APL_MANUAL_V2.pdf) |
| XP distance factor | under 50 nm 20%; 50–150 nm 50%; 150–600 nm 80%; 600–2,500 nm 100%; over 2,500 nm 120% | M | [manual](https://www.simbitworld.com/docs/SBW_APL_MANUAL_V2.pdf) |
| XP formula | score × distance factor × (1 + education bonus) | I, from seven logbook rows in S | [gallery image 06](https://www.simbitworld.com/media/images/gallery/apl_v2/06.png) |
| Diverted flight XP | Reduced; amount unpublished | M (existence only) | [manual](https://www.simbitworld.com/docs/SBW_APL_MANUAL_V2.pdf) |
| Auto offers | Rating under 85: 3–5 offers, no tier above own rank; 85–95: 4–6 offers, up to rank + 1; over 95: 5–7 offers, up to rank + 2 | M | [manual](https://www.simbitworld.com/docs/SBW_APL_MANUAL_V2.pdf) |
| Offer timing | Offers expire after 7 real days; accepting one blocks new offers for 7 days | M | [manual](https://www.simbitworld.com/docs/SBW_APL_MANUAL_V2.pdf) |
| Applications | Need a matching licence, open positions and a contract at least 7 days old; reviewed weekdays at 07:20 UTC once a day old | M | [manual](https://www.simbitworld.com/docs/SBW_APL_MANUAL_V2.pdf) |
| Hourly pay | rank × $5 + airline rank × $5 + $10 + job-availability bonus | M; bonus size unpublished | [manual](https://www.simbitworld.com/docs/SBW_APL_MANUAL_V2.pdf) |
| Pay cycle | Paid Monday for Monday 00:00 to Sunday 23:59 UTC; only contract flights count | M | [manual](https://www.simbitworld.com/docs/SBW_APL_MANUAL_V2.pdf) |
| Contracts | Worry-free: no target, ends after 3 months idle. Hours: 5 h a week, ±10%. Flights: 10 flights a week, ±25% | M | [manual](https://www.simbitworld.com/docs/SBW_APL_MANUAL_V2.pdf) |
| Licence prices (per family) | $1,500 A220, ATR, 717 and others; $2,000 CRJ, E-Jet, DHC; $2,500 A320, 737; $3,000 A330, A340, 757, 767; $4,000 A350, 777, 787; $5,000 A380, 747 | S, partly corroborated U (2023) | [gallery image 09](https://www.simbitworld.com/media/images/gallery/apl_v2/09.png), [forum](https://forums.flightsimulator.com/t/anyone-used-a-pilots-life-chapter-2/516061?page=5) |
| Education items | Ten items, +0.25% to +3% XP each, $2,500 to $30,000 | S | [gallery image 08](https://www.simbitworld.com/media/images/gallery/apl_v2/08.png) |
| Investment items | Ten items, +0.5% to +50%, $5,000 to $500,000 | S | [gallery image 08](https://www.simbitworld.com/media/images/gallery/apl_v2/08.png) |
| Flight skips | 5 free a month; packs $500 for 5, $900 for 10, $1,300 for 15 | M | [manual](https://www.simbitworld.com/docs/SBW_APL_MANUAL_V2.pdf) |
| Tickets | Fly outside the employer's network for XP only; $50 minimum; price formula unpublished | M | [manual](https://www.simbitworld.com/docs/SBW_APL_MANUAL_V2.pdf), [changelog](https://www.simbitworld.com/docs/SBW_APL_V2_CHANGELOG.txt) |
| Positions per airline | 5 to 385 in a 17-airline sample; shared across all players | S | [gallery image 02](https://www.simbitworld.com/media/images/gallery/apl_v2/02.png) |

The manual publishes approximate acceptance chances for applications at four rating levels and says the exact formula is proprietary ([manual](https://www.simbitworld.com/docs/SBW_APL_MANUAL_V2.pdf)). A clone has to interpolate between these grids; that interpolation is a design choice, not a recovered rule. All values are label M and should be checked against the PDF.

| Rating | Pilot rank | Tier 1 | Tier 2 | Tier 3 | Tier 4 | Tier 5 |
|---|---|---|---|---|---|---|
| 100 | 1 | 69 | 55 | 42 | 28 | 11 |
| 100 | 2 | 80 | 66 | 49 | 32 | 20 |
| 100 | 3 | 90 | 78 | 58 | 46 | 30 |
| 100 | 4 | 100 | 84 | 69 | 53 | 39 |
| 100 | 5 | 100 | 96 | 81 | 61 | 48 |
| 80 | 1 | 60 | 47 | 33 | 19 | 8 |
| 80 | 2 | 67 | 53 | 42 | 30 | 16 |
| 80 | 3 | 77 | 63 | 47 | 35 | 25 |
| 80 | 4 | 83 | 73 | 58 | 42 | 31 |
| 80 | 5 | 92 | 79 | 66 | 53 | 41 |
| 50 | 1 | 46 | 37 | 24 | 14 | 4 |
| 50 | 2 | 51 | 41 | 31 | 20 | 10 |
| 50 | 3 | 53 | 46 | 33 | 27 | 16 |
| 50 | 4 | 58 | 49 | 39 | 29 | 19 |
| 50 | 5 | 63 | 57 | 47 | 36 | 25 |
| 20 | 1 | 29 | 23 | 16 | 9 | 2 |
| 20 | 2 | 30 | 23 | 18 | 10 | 4 |
| 20 | 3 | 35 | 27 | 19 | 13 | 6 |
| 20 | 4 | 37 | 29 | 21 | 13 | 10 |
| 20 | 5 | 35 | 32 | 26 | 14 | 11 |

### Where the published model runs out

Four gaps block an exact copy. The **job-availability bonus** is unpublished but material: the base formula tops out at $60 an hour, yet a blogger recorded $60.87 to $70.17 as a Senior First Officer and up to $80.67 as a Captain in 2025, and beta screenshots show Junior First Officer offers from $18.96 to $39.10 ([blog](https://grizzlybearsims.com/captain-at-last-my-journey-through-a-pilots-life-career-mode/), [gallery image 02](https://www.simbitworld.com/media/images/gallery/apl_v2/02.png)). The $18.96 offer sits below the $20 floor the formula gives a rank-1 pilot at a tier-1 airline, so either the bonus can be negative or the formula changed after the beta; the changelog's note that airlines with few vacancies offer lower salaries fits the first reading ([changelog](https://www.simbitworld.com/docs/SBW_APL_V2_CHANGELOG.txt)). That reading is an inference.

The **airline tier list** is not public. The website's airline list has only name, IATA and ICAO columns; star ratings, hubs and job counts live inside the app ([SimBitWorld](https://www.simbitworld.com/projects/apl_v2.html)). A screenshot yields 17 samples, such as Air France at five stars with 208 positions and Air Creebec at one star with 10 ([gallery image 02](https://www.simbitworld.com/media/images/gallery/apl_v2/02.png)). Tier and job count appear to scale with airline size, which is an inference from that sample. The MVP has to assign its own tiers.

The **shop item semantics** conflict between sources. The manual describes investment items as adding income per flight hour, while the beta screenshot shows them as percentage money bonuses, and what base the percentage applies to is unknown ([manual](https://www.simbitworld.com/docs/SBW_APL_MANUAL_V2.pdf), [gallery image 08](https://www.simbitworld.com/media/images/gallery/apl_v2/08.png)). Both item lists were scrollable, so further rows may exist. Current 2026 prices are unverified beyond user reports of $2,500 for the A320 and 737 licences in 2025.

The **XP formula** is reverse-engineered. Six of seven logbook rows fit score × factor × education bonus exactly (for example 93 × 0.8 = 74.40), but one row shows an unexplained 1.05 multiplier ([gallery image 06](https://www.simbitworld.com/media/images/gallery/apl_v2/06.png)). The 30 achievements are not enumerated anywhere public, and the mechanism by which community choices change open positions is undocumented. The SimBitWorld Discord, which requires an account and was not read, is the likeliest place these gaps are answered ([Discord invite](https://discord.com/invite/UgwbNvB)).

### Flight score needs a new input once the simulator is gone

APL scores each flight out of 100 from per-second telemetry across twelve stages: pitch, bank and G limits, lights, flaps, gear, speed caps by phase, pause and slew detection, and landing rate and G ([manual](https://www.simbitworld.com/docs/SBW_APL_MANUAL_V2.pdf)). The point weights are mostly unpublished. A beta flight report shows a "General" category worth 35 of 100 with pitch and bank at 7 points each, and the manual's example of one failed check scoring 98 suggests about 2 points for a typical check ([gallery image 06](https://www.simbitworld.com/media/images/gallery/apl_v2/06.png)). The landing thresholds (300 and 500 fpm, 1.5 and 2.5 G) were read inconsistently by the extraction tool and need checking in the PDF.

A web version needs four inputs per completed flight: score, distance, block hours and a diverted flag. Distance and hours come from the schedule; score does not. Competing products show the available patterns. CrewLife accepts manual submissions at reduced XP, phpVMS pays separate manual and tracked rates, Aviator Ledger imports simulator log files instead of holding a live connection, and FlightDuty simply lets pilots reserve and mark flights complete ([flightsim.to](https://flightsim.to/forums/thread/192/i-ve-been-building-a-virtual-airline-career-platform-for-the-past-year-now-looking-for-testers), [phpVMS docs](https://next.phpvms.net/docs/v8/concepts/deeper-dive.md), [AVSIM](https://www.avsim.com/forums/topic/694137-aviator-ledger-%E2%80%94-browser-based-airline-career-simulator/), [IF Community](https://community.infiniteflight.com/t/flightduty-a-new-airline-career-platform-for-flight-sim-pilots/1248019)). The candidate substitutes are therefore a self-reported score or landing rate, a fixed default score, or light verification such as matching a SimBrief flight plan, whose latest-plan fetch needs only a username ([Navigraph docs](https://developers.navigraph.com/docs/simbrief/fetching-ofp-data)). Whichever is chosen feeds the same rating and XP formulas, so the progression engine stays identical in structure even though its input is not.

## Features beyond the core, most costing days

The menu below combines APL's own modules, the requests APL users most often make, and features seen in competing products. Effort ratings are the researchers' judgement for a solo TypeScript developer (S = days, M = one to two weeks, L = multi-week), not sourced figures; blank means not estimated. None needs a simulator.

| Feature | In APL v2 | Effort | Notes and source |
|---|---|---|---|
| Job market with offers, applications and timers | Yes | S–M | Core to "identical progression"; the 7-day waits are APL's most common complaint ([SimMarket reviews](https://secure.simmarket.com/simbitworld-a-pilots-life-chapter-2.phtml)) |
| Three contract types and weekly pay | Yes | M | Needs a weekly job |
| Aircraft-family licences gating airlines and routes | Yes | S–M | Not gated by experience in APL ([AVSIM](https://www.avsim.com/forums/topic/663818-ms-2024-career-mode-airline-vs-a-pilots-life-v2/)) |
| Shop: education and investment boosters, skips, tickets | Yes | | Ticket price formula unpublished |
| Logbook with filters, notes, print | Yes | S | |
| Reports on flights, hours, XP, finance | Yes | | |
| Achievements (30 in APL) | Yes | S–M | Names unknown; must be invented |
| Leaderboards (wealth, XP, per airline) | Yes | S | Weak without flight verification |
| Weekly events and community tours | Yes | M | Liked by users ([MSFS Forums](https://forums.flightsimulator.com/t/anyone-used-a-pilots-life-chapter-2/516061?page=8)) |
| Shared, limited positions per airline | Yes | | Mechanism undocumented; pointless with few users |
| SimBrief deep link and flight-plan fetch | Yes | S | In-app plan generation needs an API key from SimBrief ([Navigraph docs](https://developers.navigraph.com/docs/simbrief/using-the-api)) |
| Friends, inbox, photo album, checklists | Yes | | Low priority |
| Restart career | Yes | S | |
| Career, free-play and schedule-only modes | No | S | Fly the Line pattern; serves core feature one directly |
| Range slider, no duplicates, unflown-route filter, custom legs | No (requested) | S–M | Top APL requests ([AVSIM](https://www.avsim.com/forums/topic/669514-a-pilots-life-disappointing/)) |
| Multiple careers per account | No (requested) | | APL allows one per licence key ([MSFS Forums](https://forums.flightsimulator.com/t/anyone-used-a-pilots-life-chapter-2/516061?page=8)) |
| Instant or shorter job changes | No (requested) | S | A configuration change to timers |
| Dated roster with sequenced legs, duty days and days off | No (requested) | M–L | The differentiator; see rostering section |
| Flight-time-limit enforcement | No | M | Aviator Ledger and CrewLife do FAA Part 117 only |
| Standby and reserve call-outs, deadhead duties | No | S–M each | Not found in any competitor page read |
| Seniority number and line or preference bidding | No | M–L | Needs simulated colleagues |
| Written checkrides or quizzes | No | M | Content-heavy; CrewLife has them |
| Calendar (iCal) export of the roster | No | S (1–2 days) | Not found in any competitor |
| Installable PWA | No | S (1–3 days) | |
| VATSIM-based flight verification | No | M | Usage terms not verified |
| Simulator log-file import | No | M–L | Aviator Ledger pattern |
| Briefing page with weather and loads | Partly | S–M | |
| Discord webhook, stats sharing card | No | S | |

The competitive picture supports building this. The new browser-based career sites (Aviator Ledger, FlightDuty, CrewLife, FS Pilot Career) are all free and show little visible community traction, and none found combines per-airline rostering variety, a no-simulator flow and a pilot-only career ([AVSIM](https://www.avsim.com/forums/topic/694137-aviator-ledger-%E2%80%94-browser-based-airline-career-simulator/), [flightsim.to](https://flightsim.to/websites/fs-pilot-career)). Marketing pages not mentioning a feature is not proof it does not exist.

## One TypeScript monolith on a $7 server covers auth, rosters and jobs

The recommended shape is a pnpm monorepo with a pure-TypeScript domain package (roster engine, rule sets, progression rules, no I/O), a database package and one web app. Keeping the engine and progression as pure functions makes the hosting choice reversible. That structure and the stack choices below are the researchers' recommendations; the prices and limits are sourced and were checked on 30 December 2026.

**Authentication.** Better Auth is the only option checked that covers all three required pieces with first-party plugins and no per-user fee: a username plugin (sign-up still needs an email), a two-factor plugin whose one-time code can be delivered through your own email function, and password reset ([username](https://better-auth.com/docs/plugins/username), [2FA](https://better-auth.com/docs/plugins/2fa.md), [email OTP](https://better-auth.com/docs/plugins/email-otp.md)). The hosted alternatives checked do not fit: Clerk keeps multi-factor on its $25 plan and does not list email codes as a second factor, and Supabase Auth's factors are authenticator app and phone only ([Clerk](https://clerk.com/pricing.md), [Supabase](https://supabase.com/docs/guides/auth/auth-mfa.md)). Lucia is deprecated, and Auth.js is now maintained by the Better Auth team, which recommends Better Auth for new projects ([Lucia](https://github.com/lucia-auth/lucia), [Better Auth blog](https://better-auth.com/blog/authjs-joins-better-auth)). Three hardening steps are needed on top of defaults: the email-OTP plugin stores codes in plain text unless set to hashed, the username-availability endpoint enables enumeration unless disabled, and reset responses should be identical for existing and non-existing accounts ([email OTP](https://better-auth.com/docs/plugins/email-otp.md), [username](https://better-auth.com/docs/plugins/username), [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)). OWASP notes debate over whether email counts as true multi-factor, since it depends wholly on mailbox security ([OWASP MFA](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html)). Because reset links and second-factor codes land in the same mailbox, email 2FA adds little against a compromised mailbox; the same plugin supports authenticator apps and backup codes at almost no extra cost.

**Email.** Every 2FA login sends one email, so the daily cap matters more than the monthly one. Resend's free tier allows 3,000 a month and 100 a day; Brevo allows 300 a day; Amazon SES costs $0.10 per 1,000 ([Resend](https://resend.com/pricing.md), [Brevo](https://www.brevo.com/pricing/), [SES](https://aws.amazon.com/ses/pricing/)). Better Auth's 30-day trusted-device option keeps a small user base inside the free tier. A custom sending domain is the one cost no free tier removes.

**Data, jobs and roster generation.** Postgres with Drizzle fits relational schedule data and lets pg-boss handle queues and cron inside the same database ([pg-boss](https://raw.githubusercontent.com/timgit/pg-boss/master/README.md)). The job list is short: a seasonal schedule import run by hand or from CI, weekly pay, application reviews and housekeeping. A monthly roster for one pilot is a small search problem; a randomised greedy builder with backtracking, seeded for reproducibility, should run inside a normal request in milliseconds to low hundreds of milliseconds. That figure is reasoning, not a benchmark. The generator should take an explicit request (airline, base, aircraft type, period, rule set, seed) and never read career state, while progression consumes only completed logbook entries. That separation is what delivers "not tied to progression" structurally.

**Hosting.** No free always-on host comes without a catch.

| Tier | Stack | Monthly | Main catches | Sources |
|---|---|---|---|---|
| $0 | Vercel Hobby + Neon Free + Resend Free | $0 | Non-commercial only; cron once a day; database suspends after 5 idle minutes | [Vercel](https://vercel.com/docs/plans/hobby.md), [Vercel cron](https://vercel.com/docs/cron-jobs/usage-and-pricing), [Neon](https://neon.com/pricing.md) |
| $0 | Oracle Always Free ARM VM running Node + Postgres + pg-boss | $0 | Idle instances can be reclaimed; self-managed backups | [Oracle](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) |
| $5 | Cloudflare Workers Paid + D1 | $5 | SQLite dialect; not full Node; the free plan's 10 ms CPU cap is too tight for password hashing and roster search | [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/index.md), [limits](https://developers.cloudflare.com/workers/platform/limits/index.md) |
| $7–8 | Hetzner CX23 (EU) with Docker Compose | $6.49 plus IPv4 | Self-managed patching and backups; IPv4 add-on price not verified | [Hetzner](https://docs.hetzner.com/general/infrastructure-and-availability/price-adjustment/) |
| $8–12 | Railway Hobby: app + Postgres | Usage-based | $5 minimum; the estimate is the researchers' arithmetic | [Railway](https://railway.com/pricing) |
| About $21 | Render: web $7, Postgres $6, worker $7, cron $1 | $21 | Managed, no sleep | [Render](https://render.com/pricing) |

The single Hetzner server is the most robust choice under $10 for a constraint-based generator with scheduled jobs. Vercel plus Neon is the fastest free prototype, but the non-commercial rule (taken from a secondary source) blocks donations or paid tiers later ([flaviocopes](https://flaviocopes.com/hosting-free-tiers.md)). Supabase's free tier pauses projects after a week of inactivity and Render's free Postgres expires after 30 days, so neither suits a long-lived hobby app ([Supabase](https://supabase.com/pricing), [Render article](https://render.com/articles/platforms-with-a-real-free-tier-for-developers-in-2026.md)). The front-end framework is an open choice: TanStack Start, React Router and Next.js were compared, while SvelteKit, Nuxt and others were not researched.

**Effort.** The researchers' estimate is 35 to 54 working days for the MVP: auth 4–6, schema and seed data 2–3, schedule import for two or three airlines 4–8, roster engine 8–12 (plus 2–4 per additional rostering model), roster UI 4–6, flight completion and logbook 3–4, progression engine and career UI 5–8, tooling and polish 5–7. The roster engine and the schedule import are the two modules most likely to overrun.

## No real timetable is both cheap and clearly licensed without asking

FSElite's launch coverage names APL's schedule supplier as VASchedules (virtualairlineschedules.net), and a forum user repeated it in 2022; SimBitWorld's own pages name no provider ([FSElite](https://fselite.net/content/simbitworld-a-pilots-life-chapter-2-released/), [MSFS Forums](https://forums.flightsimulator.com/t/anyone-used-a-pilots-life-chapter-2/516061?page=3)). Whether it is still the source in 2026 is unconfirmed. VASchedules claims over 600 airlines with packs refreshed every 30 days, priced from £5 one-off, with fields covering flight number, days flown, local and Zulu times, aircraft type and registration ([VASchedules](https://www.virtualairlineschedules.net/)). Its legal page carries no licence terms for purchased data, and its upstream sources are unnamed ([VASchedules legal](https://www.virtualairlineschedules.net/legal)). Serving that data to other users of a public web app needs written permission.

| Source | What it gives | Cost | Licence position | Verdict |
|---|---|---|---|---|
| VASchedules packs | Real flight numbers, times, days, types | From £5 one-off | No published data licence | Best fit if permission is granted ([site](https://www.virtualairlineschedules.net/)) |
| Open ADS-B flight logs (MrAirspace, built on adsb.lol) | Observed flights with registration, type, airline, callsign, airports, actual times; quarterly files | Free | ODbL 1.0 | Licence-clean default; times are observed, not scheduled ([GitHub](https://github.com/MrAirspace/aircraft-flight-schedules)) |
| VRS standing data, OurAirports | Airlines, airports, aircraft types, callsign routes | Free | CC0; public domain | Reference data for any option ([VRS](https://github.com/vradarserver/standing-data), [OurAirports](https://ourairports.com/data/)) |
| US DOT on-time data | Scheduled and actual times for US domestic flights | Free | US federal dataset; licence statement not verified | Good for a US major's domestic network ([BTS](https://transtats.bts.gov/DatabaseInfo.asp?QO_VQ=EFD)) |
| AeroDataBox | Airport boards, future schedules 180–365 days | $7.50–19 | 7-day cache on cheap plans, never permanent copies; long caching from $75 | Validator or gap filler ([pricing](https://aerodatabox.com/pricing/)) |
| Aviation Edge | Routes and future schedules | $7 first month, then $299 | Terms not read | Not recommended ([site](https://aviation-edge.com/premium-api/)) |
| Aviationstack | Schedules and routes | $49.99 | Terms not read | Top of budget ([pricing](https://aviationstack.com/pricing)) |
| FlightAware personal tier | Flights and schedules | $5 of free usage | Personal use only; no public service | Private prototyping only ([licence](https://www.flightaware.com/commercial/aeroapi/AeroAPI_Personal_License_Jul2026_v2.pdf)) |
| OAG, Cirium | Canonical industry schedule files | Quote only | Enterprise contracts | Out of scope ([OAG](https://www.oag.com/file-based-schedule-data)) |
| OpenSky, Eurocontrol research archive | Flight data | Free | Research only; no public posting | Do not use ([OpenSky](https://opensky-network.org/about/terms-of-use), [Eurocontrol](https://www.eurocontrol.int/sites/default/files/2025-04/eurocontol-aviation-data-repository-research-terms-of-use.pdf)) |
| Lufthansa and Schiphol APIs | One airline group; one airport | Free | No stored or redistributed database | Unsuitable ([Lufthansa](https://developer.lufthansa.com/General_Terms_and_Conditions), [Schiphol](https://www.schiphol.nl/en/developer-center/terms-and-conditions-developer-center)) |
| OpenFlights routes | Route pairs, no times or flight numbers | Free | ODbL | Frozen at June 2014 ([OpenFlights](https://openflights.org/data.php)) |

Amadeus's self-service API, a former hobbyist option, was shut down on 17 July 2026 ([PhocusWire](https://www.phocuswire.com/amadeus-shut-down-self-service-apis-portal-developers)).

The recommended plan runs two tracks. Email VASchedules for a web-app licence and download its free 5% sample, and in parallel build the open pipeline: filter the ADS-B logs by airline, take four to eight recent weeks, cluster by route, weekday and departure time, keep legs seen in most weeks, and round to five minutes. That derivation method is the researchers' design, not a tested recipe. Its known weak points come from the dataset's own caveats: times are approximate lift-off and touchdown, incomplete tracks create duplicates, and coverage stops where the receiver network does ([GitHub](https://github.com/MrAirspace/aircraft-flight-schedules)). Callsigns are not flight numbers, and coverage for specific carriers, particularly African ones, is untested. The researchers read ODbL as requiring attribution and offering any publicly used derived database under the same licence; that reading came from summaries, not the licence text.

Whatever the source, the design is the same: an internal leg table modelled on the industry's seasonal format (carrier, flight number, origin, destination, local times, days-of-week mask, validity dates, aircraft type, block minutes, source and licence tag per row), loaded by an offline script twice a year at the IATA season changes. No live API calls happen at request time. Because scope is passenger operations, the import must drop cargo carriers (APL's own airline list includes them) and codeshare duplicates. A synthetic generator built from route lists and great-circle block times is the fallback for airlines with no usable data; it gets city pairs right and invents times and flight numbers.

## Seven roster archetypes and a few rule families cover the documented airlines

Real crew scheduling is a two-stage process: build anonymous multi-day trips ("pairings") that cover the timetable, then distribute them to named pilots. Airlines differ mainly in the second stage ([academic paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC9444359)). North American carriers award by seniority, increasingly through preferential bidding systems (PBS) in which software builds each pilot's line from ranked preferences; ALPA confirms United on Jeppesen, Alaska and JetBlue on NAVBLUE, and Air Canada and WestJet on AD OPT ([ALPA 2026](https://alpa-sitecore-prod-558390-cd.azurewebsites.net/articles/2026/06/pilot-schedulers-compare-pbs-notes)). European low-cost carriers run fixed repeating patterns. European legacy carriers mostly use optimiser-built rosters that pilots influence through requests. Gulf carriers assign monthly rosters with limited bidding. The popular claim that Europe and Asia use "fair share" rostering is directly evidenced only for Swiss, whose 2010 vendor release describes a blend of preferential bidding and fair share ([Jeppesen](https://news.jeppesen.com/news-room/jeppesen-provide-crew-pairing-rostering-bidding-management-system-swiss-international-air-lines/)).

The researchers propose seven reusable archetypes, so that each airline becomes a configuration record. The archetypes are synthesis; the per-airline evidence varies sharply in quality. Figures attributed to readyfortakeoffbook.com are that site's own editorial estimates compiled from job adverts and forums, usable as ranges only; pilotjobsnetwork.com is a crowd-edited wiki with dated fields; forum posts are anecdotal and often old.

| Airline | Archetype | Key parameters found | Evidence |
|---|---|---|---|
| Ryanair | Fixed pattern, day trips | 5 on / 4 off alternating earlies and lates; 5/3 in Germany since 2026; home every night | Trade press, forum, wiki ([FlightGlobal](https://flightglobal.com/pilots-ponder-new-ryanair-45-rostering-deal/66249.article), [wiki](https://www.pilotjobsnetwork.com/jobs/Ryanair)) |
| easyJet UK | Fixed pattern plus periodic reserve | 5/3/5/4; 4 weeks of reserve in every 17 | Wiki ([pilotjobsnetwork](https://pilotjobsnetwork.com/jobs/easyJet_(UK_Contract))) |
| Wizz Air | Fixed pattern | 5/4; near 900 h a year | Wiki ([pilotjobsnetwork](https://www.pilotjobsnetwork.com/jobs/Wizz_Air)) |
| Norwegian, Vueling | Fixed pattern | 5/4 | Editorial estimate; wiki ([Norwegian](https://readyfortakeoffbook.com/blogs/pilot-conditions/norwegian-air-shuttle), [Vueling](https://pilotjobsnetwork.com/jobs/Vueling)) |
| FlySafair | Was fixed 6-2-6-3; open roster since 2025 | Next month known around the 20th | News ([TimesLIVE](https://www.timeslive.co.za/news/south-africa/2025-07-21-inside-the-solidarity-pilots-and-flysafair-dispute-which-led-to-flight-cancellations/)) |
| KLM | Assigned rolling roster with requests | 4-week horizon issued weekly; standby call-out 60 or 90 minutes | Primary ([KLM](https://careers.klm.com/en/faq/cockpit/), [TU Delft](https://repository.tudelft.nl/file/File_92747743-7cbe-4cbe-9873-f2c2afbd74b5?preview=1)) |
| SAS | Fixed Group or Variable Group | New pilots start Variable; at least 11 days off | Primary ([SAS](https://www.sasgroup.net/career/teams/pilot-jobs/pilot-faq-2-2-2/)) |
| British Airways | Seniority preferential bidding over short-haul tours and long-haul trips | Junior 777 pilots about 5 trips a month | Forum only ([PPRuNe](https://www.pprune.org/terms-endearment/649631-british-airways-direct-entry-pilot-35.html)) |
| Lufthansa | Variable roster | Minimum 10 days off, usually 12–13; 74.5 h guaranteed | Wiki; request mechanics not found ([pilotjobsnetwork](https://pilotjobsnetwork.com/jobs/Lufthansa_German_Airlines)) |
| United, JetBlue, Alaska, Air Canada | Seniority PBS plus reserve lines | Vendor confirmed; contract numbers not retrieved | Primary for system only ([ALPA](https://alpa-sitecore-prod-558390-cd.azurewebsites.net/articles/2026/06/pilot-schedulers-compare-pbs-notes)) |
| Delta | PBS plus reserve | Line value 72–82 h; 18 on-call days on reserve | 2009 forum guide, likely outdated ([APC](https://www.airlinepilotforums.com/mergers-acquisitions/35565-unofficial-guide-delta-scheduling-definitions.html?nojs=1)) |
| Southwest | AM or PM lines bid by seniority | About 15 working days a month | Forum ([APC](https://www.airlinepilotforums.com/southwest/103678-share-your-typical-swa-schedule-here-2.html)) |
| Emirates | Assigned hub long haul | Minimum 8 days off; 85–92 block hours a month | Wiki, press, forum ([wiki](https://www.pilotjobsnetwork.com/jobs/Emirates), [Gulf News](https://gulfnews.com/business/aviation/emirates-hiring-how-much-do-pilots-earn-in-dubai-airline-reveals-salary-and-benefits-1.500627568)) |
| Qatar Airways | Assigned hub long haul | About 75 h; 12–14 days off | Wiki ([pilotjobsnetwork](https://www.pilotjobsnetwork.com/jobs/Qatar_Airways)) |
| Qantas long haul | Seniority-allocated pattern lines and blank lines | 28- or 56-day bid periods | Primary but 2013 ([Fair Work Commission](https://www.fwc.gov.au/documents/awardsandorders/html/pr536132.htm)) |
| Copa | Seniority PBS, mostly day out-and-backs | Roster out around the 20th; 66 h guarantee | Editorial estimate; wiki ([RFT](https://readyfortakeoffbook.com/blogs/pilot-conditions/copa-airlines)) |
| Ethiopian, Royal Air Maroc, Turkish (expat contracts) | Commuting block cycles | 20 on / 10 off; 23/7; 3 weeks on / 1 off | Old forum posts; editorial estimates ([PPRuNe](https://www.pprune.org/african-aviation/517641-ethiopian-airlines-777-conditions-2.html), [RFT](https://readyfortakeoffbook.com/blogs/pilot-conditions/royal-air-maroc)) |
| Brazilian carriers | Monthly assigned roster under statute | 10 days off a month including a Saturday–Sunday pair | Primary law; airline practice not found ([Lei 13.475](https://planalto.gov.br/ccivil_03/_Ato2015-2018/2017/Lei/L13475.htm)) |

Nothing roster-specific was found for **Kenya Airways**, Jambojet, South African Airways, Airlink, RwandAir, EgyptAir, Air Peace, Air Arabia, flynas, LATAM, GOL, Azul, Aeromexico, ANA, JAL, Korean Air, Air India, AirAsia, Cebu Pacific, the Chinese majors or Air New Zealand. For Kenya Airways the only finds were a 2019 news item on a union sick-absence clause and a blog's fleet count ([The Star](https://www.the-star.co.ke/news/2019-09-06-kq-blames-pilots-union-cba-in-operational-hitches)). These airlines can ship only as a generic model labelled as such. Two parameters every archetype needs have no sourced value anywhere: how often a standby pilot is actually called out, and how often a published roster changes. Both must be tuned as game design.

Typical numbers cluster tightly enough to set defaults: most scheduled-passenger pilots fly roughly 60 to 90 block hours and get 10 to 16 days off a month, with low-cost carriers seasonal and bounded by the 900-hour annual cap, and Gulf carriers at the top of the hours range. Long-haul trips at European legacy carriers run two to four duty days with 24 to 48 hour layovers and three to five recovery days, per editorial estimates ([RFT Air France](https://readyfortakeoffbook.com/blogs/pilot-conditions/air-france)). Common practice puts report time about 60 minutes before a short-haul departure and 90 before long haul, with narrowbody turnarounds of 25 to 45 minutes ([FlightDeckFriend](https://www.flightdeckfriend.com/ask-a-pilot/how-many-hours-can-pilots-work-a-day), [Landing Atlas](https://landingatlas.net/knowledge/topics/turnaround)).

### The flight-time rules share one shape

Every regulator read uses the same structure: a lookup table giving the maximum flight duty period by report time and number of sectors, cumulative caps over rolling windows, a daily rest floor, and a weekly reset. One generic rule-set schema with swapped data therefore covers all of them.

| Regulator | Two-pilot duty range (h) | Flight time 28 days / year | Daily rest home / away (h) | Weekly rest | Text read |
|---|---|---|---|---|---|
| EASA (EU) | 9–13 | 100 / 900 | max(duty, 12) / max(duty, 10) | 36 h with 2 local nights per 168 h | Primary ([EASA](https://www.easa.europa.eu/en/document-library/easy-access-rules/online-publications/easy-access-rules-air-operations?page=33)) |
| FAA Part 117 (US) | 9–14 | 100 per 672 h / 1,000 | 10 / 10 | 30 h per 168 h | Primary ([eCFR](https://www.ecfr.gov/current/title-14/chapter-I/subchapter-G/part-117)) |
| Transport Canada | 9–13 | 112 / 1,000 | 12 / 10 | 1 day per 168 h | Primary guidance; duty table via ALPA ([TC](https://tc.canada.ca/en/aviation/reference-centre/advisory-circulars/advisory-circular-ac-no-700-047)) |
| CASA (Australia) | 7.5–13 | 100 / 1,000 | 12 / 10 | 36 h with 2 local nights; 6 days off per 28 | Primary, 2019 compilation ([CAO 48.1](https://www.legislation.gov.au/F2019L01070/2019-11-18/2019-11-18/text/original/epub/OEBPS/document_1/document_1.html)) |
| DGCA (India) | 10–13 | 100 / 1,000 | max(duty, 12) | 48 h with 2 local nights | Primary text via third-party host ([DGCA](https://images.assettype.com/barandbench/2025-12-05/t1ej91il/DGCA_CAR_.pdf)) |
| Hong Kong CAD 371 | 9–14 | 100 / 900 | max(duty, 12) | 7 days off per 28 | Primary ([CAD 371](https://www.cad.gov.hk/english/pdf/CAD371.pdf)) |
| Brazil RBAC 117 | 9–13 | 90 / 900 (jets) | 12 | 10 days off a month | Primary ([RBAC 117](https://pergamum.anac.gov.br/arquivos/RBAC117EMD01.pdf)) |
| China CCAR-121 | 9–14 | 100 per month / 900 | 10 | 48 h per 168 h | Unofficial 2015 translation ([translation](https://crewscheduling.wordpress.com/wp-content/uploads/2015/03/ccar121-subpart-p-2015.pdf)) |
| UAE (legacy rule) | 9–14 | 100 / 900 | 12 | 7 days off per 28 | Unofficial 2014–15 blog, probably superseded ([blog](https://understandinggcaafdtl.wordpress.com/understanding-the-new-regulation/application-of-regulations/)) |

Three caveats shape implementation. The UK rules were not read, so treating UK carriers as EASA is an assumption. Brazil's aeronaut law sets tighter figures (80 hours a month, 800 a year for jets) than the regulator's appendix, and which applies depends on collective agreements ([Lei 13.475](https://planalto.gov.br/ccivil_03/_Ato2015-2018/2017/Lei/L13475.htm)). India's night-duty limits remain under temporary relaxations extended to 31 March 2027 ([Free Press Journal](https://www.freepressjournal.in/india/dgca-extends-pilot-rest-rule-deadline-to-march-2027-airlines-get-five-month-relief)). No numbers were obtained for **Kenya**, Qatar, Japan or Ethiopia; Kenya's 2018 regulations place fatigue rules in regulations 249–256, but the numeric text was not reached, and a 2026 legal notice that may amend them could not be fetched ([KCAA](https://www.kcaa.or.ke/sites/default/files/regulation/Legal_Notice_No_126.pdf)). Hong Kong's primary text is the suggested fallback for Gulf and other carriers with rules in the same UK-derived family, which is a design choice rather than a verified equivalence.

For an MVP the engine needs the duty table lookup, the cumulative windows, daily and weekly rest, a cap on consecutive night or early duties, and a crew-size rule for long sectors (US rules allow two pilots up to 8–9 flight hours, three up to 13, four up to 17) ([eCFR](https://www.ecfr.gov/current/title-14/chapter-I/subchapter-G/part-117)). Split duty, reduced rest, full acclimatisation tracking and fatigue-management variations can be dropped. Standby follows three recurring tiers across regulators (airport standby counted fully as duty, home standby capped at 12 to 16 hours and partly counted, long-notice reserve not counted), which maps cleanly onto a single parameter block per rule set.

## Decisions to make and what remains unknown

The research changes the framing of the project. APL's career can be reproduced closely but not identically, and the roster layer the user wants for realism is a new product feature that APL never had. The two halves also pull in different directions: APL's progression ignores time entirely, while a dated roster makes time central. The cleanest resolution is the one the architecture already implies. Treat the roster as a source of flyable legs and the career as a consumer of completed flights, and let the user decide per session whether a flight counts.

| Decision | Options | What the research supports |
|---|---|---|
| Score substitute | Self-reported score or landing rate; fixed default; SimBrief or log verification | No default; this choice determines whether rating and hiring odds mean anything |
| How "identical" progression must be | Copy published values and label invented ones; or wait for Discord and manual verification | Bonus formula, tier list, acceptance interpolation and achievements must be invented either way |
| Do free-play flights earn XP | APL: random-tool flights earn nothing; career flights require employer and licence | Decide whether "not tied to progression" means a separate mode or an ungated career |
| Keep APL's waiting timers | 7-day offer lock and next-day reviews, or shortened | The waits are APL's most frequent complaint |
| Schedule data track | VASchedules with permission; open ADS-B derivation; both | Start both; VASchedules' reply decides |
| First airlines | Pick by evidence and data, or by preference | Ryanair or easyJet, KLM, a US carrier and Emirates or Qatar have the best combined roster evidence; Kenya Airways can only be generic |
| Roster depth in the MVP | APL-style leg list only; one dated archetype; several | Each extra rostering model adds an estimated 2–4 days |
| Hosting | Free serverless prototype or a $7 server | The free Vercel tier rules out any future monetisation |
| Second factor | Email only, or email plus authenticator app | Same plugin supports both |

What remains unknown falls into four groups. On APL itself: the job-availability bonus, the per-airline tier list and hubs, the acceptance formula between the four grids, per-check score weights and landing bands, the diversion XP reduction, ticket pricing, the achievement list, the three schedule-type definitions, legs per schedule and haul bands, current shop prices, and the content of SimBitWorld's terms. On data: VASchedules' licence position and price list, and whether open ADS-B coverage is adequate for the chosen airlines. On rostering: the airlines listed above with nothing found, the mechanics of the Lufthansa and Air France preference systems, current contract numbers for US majors, and any sourced standby call-out or roster-change rates. On regulation: Kenya, Qatar, Japan and Ethiopia limits, the current UAE and China rules, and UK differences from EASA. Two cheap actions close the largest gaps: open the APL manual PDF and verify the tables by eye, and have someone with a Discord account search the SimBitWorld server's FAQ.
