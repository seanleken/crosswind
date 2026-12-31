# Crosswind

Crosswind generates realistic airline pilot rosters for flight simulator pilots. This system covers its look and its screen patterns. It is a first version: tokens and written patterns, with no coded components yet.

The name is only a name. Do not theme anything around wind, weather or direction.

## Principles

- **A calm crew app, dark first.** Warm charcoal ground, soft large corners, one coral accent. There is no light theme yet.
- **Spacious.** One duty or one week at a time, large and clear. Detail is one click away, not crammed in.
- **Full crew-speak.** Times in UTC with a `Z` suffix, local time second and smaller with an `L` suffix. Duty codes, IATA airport codes and ICAO aircraft types are shown as a pilot would read them.
- **Type and colour do the work.** No photographs, illustrations or logos. The wordmark is the name set in the sans face.

## Content rules

- Duty codes: `FLT` flying duty, `LAY` layover (a day away from base with no report), `SBY` standby, `OFF` day off. Uppercase, monospace, in the matching `duty-*` colour (`LAY` in `ink-muted`), and always as text. Colour never carries the meaning alone.
- Times: `1055Z`, four digits, no colon. Durations: `07:45`, with a colon. Local times: `0555L ATL`.
- Routes: `ATL to MCO`, airport codes in the sans face at `title` size, the word "to" in `ink-muted`.
- Flight numbers and aircraft types: monospace, no space (`DL1187`, `A321`).
- Labels above data are uppercase `label` style in `ink-muted` with wide letter spacing (0.08em): `REPORT`, `RELEASE`, `FDP`, `BLOCK`.
- Buttons say what they do in sentence case: "Mark DL1187 flown", "Generate roster", "Save roster".
- Every roster shows which rule set and roster type produced it, and the confidence of that airline's profile, as one `data-sm` line.

## Colour

| Token | Use |
|---|---|
| `ground` | Page background |
| `surface` | Cards, panels, day tiles |
| `surface-raised` | Active nav item, highlighted row |
| `line` | Hairline borders |
| `ink` | Primary text and data |
| `ink-muted` | Labels and secondary data |
| `accent` with `on-accent` | The single action colour: primary button, current-item ring, links |
| `duty-flight`, `duty-standby`, `duty-off` | Duty codes |
| `danger` | Errors and rule violations |

Use `accent` for one thing per view: the primary action and whatever is current. A second filled accent button on the same screen is a mistake.

## Type

Two families. `sans` (Space Grotesk) is for headings, routes, buttons and prose. `mono` (IBM Plex Mono) is for anything read as a code, a time or a number: flight numbers, times, durations, duty codes, aircraft types, totals. Both load from Google Fonts.

| Style | Use |
|---|---|
| `display` | Page heading ("Next duty") |
| `title` | Routes, card headings |
| `body`, `body-strong` | Prose, nav, buttons |
| `label` | Uppercase labels above data |
| `data-lg` | Headline figures (report time, month totals) |
| `data-code` | Duty code in a day tile |
| `data` | Times, durations and aircraft in rows |
| `data-sm` | Footnotes, tile subtext, context lines |

## Layout

- Desktop first, beside the simulator. Sidebar 220px, content padded `space-12` at the sides and 40px top and bottom, sections separated by `space-8`.
- Below about 800px the sidebar stacks above the content and grids wrap.
- Touch and click targets are at least 44px tall.

## Patterns

No components are coded yet. Build these from the tokens.

| Pattern | Spec |
|---|---|
| App shell | Sidebar on `ground` with a `line` right edge; wordmark at 18px weight 700; nav items padded `space-3` with `radius-md`; the active item on `surface-raised`; roster context (airline, family, base, month, seniority) in `data-sm` at the bottom |
| Page header | Context line in `data-sm` uppercase, then the `display` heading; progress figure right-aligned in `data` |
| Duty card | `surface`, `radius-lg`, 28px padding; a row of labelled figures (`label` over `data-lg` over `data-sm`); the primary button right-aligned; leg rows; a `data-sm` footer for layover and next report |
| Leg row | Grid: flight number, route, times, block, aircraft, flight-plan link; `radius-md`, 1px `line` border, 18px by 20px padding. The next leg sits on `surface-raised` with a 1px `accent` border and a NEXT pill |
| Pill | `radius-pill`, `accent` fill, `on-accent` text, 11px weight 700, uppercase |
| Day tile | `surface`, `radius-md`, `space-4` padding, at least 124px tall: date in `data-sm`, duty code in `data-code` in its `duty-*` colour, subtext in `data-sm`. Today has a 1px `accent` border |
| Week strip | Seven day tiles in an equal grid, gap `space-3`, under a `label` heading |
| Month grid | Rows of seven, one per week, under a legend of the duty codes. A trip is one joined `surface` block with a header (`Trip 1 · 5 days · 19:40 block`) and a `line` rule between its days; a trip that runs into the next week starts again there as "continued". Days off are outlined with a `line` border and no fill. On a narrow screen a trip takes the full width with its days stacked |
| Totals strip | Five outlined tiles (1px `line`, `radius-md`): `label` over `data-lg` |
| Primary button | `accent` fill, `on-accent` text, `body-strong`, `radius-md`, at least 48px tall, `space-6` side padding |
| Secondary button | 1px `line` border, `ink` text, same size as primary |
| Layover row | On the trip page, a day with no report: 1px `line` border, `radius-lg`, no fill, one line |
| Picker | One question per screen (airline, aircraft family, base, seniority; standby from slice 7). Numbered pills across the top show each answer and link back to it. Options are radio buttons drawn as large tiles on `surface` with `radius-md`; the chosen tile is on `surface-raised` with a 1px `accent` border; each tile shows the code in `data-code` and the name in `body` |
| Standby reveal | A day tile in `duty-standby` whose outcome is hidden until reached; on reveal it becomes either a duty card or a one-line "Released" state |
| Form field | Label in `label` above; input on `surface` with 1px `line`, `radius-md`, at least 48px tall; error text in `danger` below |
| Empty state | One `title` line, one `body` line in `ink-muted`, one primary button; no illustration |

## Icons and images

None are required. If an icon is needed, use a simple line icon at 1.5px stroke in `ink-muted`, never emoji. There is no logo: the wordmark is plain type.

## Accessibility

- `ink` and `ink-muted` pass 4.5:1 on `ground`, `surface` and `surface-raised`. `on-accent` passes on `accent`.
- Duty types are told apart by their code text as well as colour.
- Use real buttons, links and labelled inputs.
