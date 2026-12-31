# Crosswind mockups

Reference designs for screens that are built plainly today or come in later slices. They show layout, spacing, wording and states. They are not code to copy: build with the app's components and the Tailwind theme in `packages/web/src/styles/theme.css`.

Each screen is a standalone HTML file with a PNG of the same screen beside it. The HTML uses the design system's token names (`var(--surface)`, `text-data-lg`, `var(--radius-md)`), so each element maps onto the theme. `mockup.css` only supplies those tokens for the mockups.

The airline, airports, flight numbers and times are made up, because this repository is public and fetched schedule data is never committed. Keep it that way when a mockup is added or changed.

| File | Screen | Slice | What it changes or adds |
|---|---|---|---|
| `month-view.html` | 28-day roster | 4 (built), 5, 7 | Trips drawn as one joined block with a header; a `LAY` code for layover days; days off outlined and quieter; a legend; standby tiles; each trip links to its detail; a Save button |
| `duty-detail.html` | Trip detail | 3 and 4 | One trip day by day: report, release, FDP and block per duty; leg rows; layover lines; a quiet row for a layover day |
| `current-duty.html` | Current duty (home) | 6 | The next duty with the next leg highlighted, one primary action, SimBrief and Skip per leg, progress tiles, the week strip |
| `standby-reveal.html` | Standby day | 7 | Three states of the same day: waiting, called out, released |
| `history.html` | Saved rosters | 5 | List rows with progress, Open and Delete; the empty state |
| `sign-in.html` | Sign in and code entry | 1 | The form pattern for all account screens, including an error and the 2FA code step |

## Rules the mockups follow

- Duty codes: `FLT` flying duty, `LAY` layover with no flying, `SBY` standby, `OFF` day off. `LAY` is new: a day away from base with no report is not a flying duty.
- A trip is one visual block. Its header gives trip number, length and block hours.
- One accent-filled button per view. Secondary actions are outlined or plain links.
- Times in UTC first (`1925Z`), local second and smaller (`1425L ATL`). Durations with a colon (`07:25`).
- Aircraft shows the specific type where the data has it, and the family otherwise.
- A standby outcome is never shown before the user reports.

## Not mocked

Sign-up, password reset, settings, the data page, privacy and about. Build them from the form and page patterns in `docs/design-system.md` and the sign-in mockup.

## Screens not yet covered by a slice decision

- The sidebar shows "Current duty" and "Roster" as separate items. That assumes one roster is active at a time in the navigation, with others reached from History.

## Picker: step by step (chosen)

`picker-b-step-by-step.html` replaces the live "New roster" page, which stacks large tiles and needs scrolling. Two other layouts were considered and dropped.

- Five steps, one question per screen: airline, aircraft family, base, seniority, standby.
- The numbered steps across the top show each answer once given, and each completed step is a link back to it.
- The mockup shows step 3 (base). The other steps use the same layout with their own tiles: seniority keeps its one-line descriptions, and standby is On or Off.
- Back and Continue sit under the tiles. On the last step the primary button reads "Generate roster".
- A step with a single option (one airline, one family today) is still shown, already selected, so the flow stays the same when more are added.
- Seniority is skipped for roster types that do not use it.

## Where the app differs for now

- The picker has four steps. Standby is added in slice 7, when it does something.
- The sidebar lists only pages that exist. Current duty, Roster and History arrive with slices 5 and 6, and Sign out with slice 1.
- "Regenerate" is the filled button on the roster until slice 5 adds "Save roster".
- The calendar legend has no `SBY` until slice 7.
- `LAY` reads "Layover, no report": a duty that starts the evening before can land after midnight on that day.
