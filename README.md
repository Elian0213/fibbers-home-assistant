<div align="center">

<img src="https://raw.githubusercontent.com/Elian0213/fibbers-home-assistant/main/docs/images/logo.svg" alt="Fibbers" width="260">

### A phone-first dashboard plugin for Home Assistant

A bottom navigation bar that stays pinned to the screen, modal sheets you drag up from the bottom,
and 40+ cards that read their own entities and follow your light/dark theme. One file, installed
through HACS. It changes nothing else about your Home Assistant.

[![Validate](https://github.com/Elian0213/fibbers-home-assistant/actions/workflows/validate.yml/badge.svg)](https://github.com/Elian0213/fibbers-home-assistant/actions/workflows/validate.yml)
[![CI](https://github.com/Elian0213/fibbers-home-assistant/actions/workflows/ci.yml/badge.svg)](https://github.com/Elian0213/fibbers-home-assistant/actions/workflows/ci.yml)
[![HACS Custom](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://hacs.xyz)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=Elian0213&repository=fibbers-home-assistant&category=plugin)

<img src="https://raw.githubusercontent.com/Elian0213/fibbers-home-assistant/main/docs/images/hero.png" alt="A Fibbers dashboard with the pinned bottom nav bar" width="300"> &nbsp; <img src="https://raw.githubusercontent.com/Elian0213/fibbers-home-assistant/main/docs/images/sheet.png" alt="A light-control sheet dragged up from the bottom" width="300">

**[Live demo](https://elian0213.github.io/fibbers-home-assistant/)**: every card in your browser, each with its YAML. No Home Assistant needed.

</div>

---

## What it does

On a phone, Lovelace puts the tabs at the top, `position: fixed` scrolls with the page inside a
view, and pinning a bar usually takes `card-mod`. Fibbers handles this without a theme repo,
`kiosk-mode` or `card-mod`:

- **The bottom bar stays on screen.** It renders into `document.body`, so it pins to the window on
  desktop and mobile and respects the iOS safe area.
- **Back goes back.** Fibbers keeps its own navigation stack in `sessionStorage`, so _Back_ returns
  to where you came from instead of the dashboard root.
- **Sheets.** Hash-routed bottom sheets drag to dismiss and become centred dialogs on desktop.
- **Cards compute their own state.** Room tiles count their lights (_Off_ / _N of M on_ /
  _Offline_) without templates; the alert card checks for offline lights, low batteries and pending
  updates.
- **Language and theme follow Home Assistant.** English and Dutch ship today (English is the
  fallback); numbers and dates use your locale.
- **Cards size themselves** in a Sections view, so there's no `grid_options`.

Tested on Home Assistant 2026.9.

## Install

1. **[Open this repository in HACS](https://my.home-assistant.io/redirect/hacs_repository/?owner=Elian0213&repository=fibbers-home-assistant&category=plugin)**,
   or add it under **HACS → ⋮ → Custom repositories** with category **Dashboard**.
2. **Download** Fibbers in HACS.
3. HACS normally adds the resource. If not: **Settings → Dashboards → ⋮ → Resources → Add**, URL
   `/hacsfiles/fibbers-home-assistant/fibbers.js`, type **JavaScript module**.
4. Hard-refresh the browser (Ctrl/Cmd-Shift-R).

The cards are now in the card picker; search for "fibbers".

## Quick start

Paste this as a new **Sections** view:

```yaml
type: sections
sections:
  - type: grid
    cards:
      - type: custom:fibbers-greeting
      - type: custom:fibbers-section
        label: Rooms
      - type: custom:fibbers-room
        name: Living room
        icon: solar:sofa-2-bold-duotone
        entities:
          - light.living_room
      - type: custom:fibbers-alert
        checks:
          - type: unavailable_lights
          - type: updates
      # takes no room in the grid: the bar is pinned to the bottom of the screen
      - type: custom:fibbers-nav
        theme: fibbers # optional: also tint HA's own header, sidebar and dialogs
        hide_ha_tabs: true
        tabs:
          - { name: Home, icon: solar:home-2-bold-duotone, path: /lovelace/0 }
          - { name: Lights, icon: solar:lightbulb-bolt-bold-duotone, path: /lovelace/1 }
```

Every card has a visual editor. List options (alert checks, chips, entity filters, agreements) are
edited as a list of small forms on Home Assistant 2025.7 and later, and as YAML before that. Deeply
nested options (a sheet's cards, the remote's per-device `commands`) are a YAML field.

A full "Huis" view built only from Fibbers is on the
[Usage](https://elian0213.github.io/fibbers-home-assistant/?path=/docs/getting-started-usage--docs)
page; screenshots of every card are in [docs/GALLERY.md](docs/GALLERY.md).

## Cards

All tags start with `custom:fibbers-`.

| Group | Cards |
| --- | --- |
| Shell and navigation | `nav`, `back`, `sheet`, `collapse`, `section`, `greeting` |
| Rooms, lights and scenes | `room`, `light-group`, `light-row`, `light-detail`, `scene`, `chips`, `master` |
| Status and data | `alert`, `stat`, `graph`, `entities`, `presence`, `backup`, `weather`, `sysmon` |
| Devices | `media`, `climate`, `remote` ([docs/remote.md](docs/remote.md)), `scheduler`, `alarm` |
| Inputs | `number`, `select`, `toggle`, `datetime` |
| Finance | `finance` (the whole page), `finance-overview`, `savings-goal`, `savings-forecast`, `budget`, `groceries`, `savings-account`, `agreements`, `expense` |
| Finance, with Fibbers Bridge | `day-budget`, `week-budget`, `income`, `fixed-costs`, `money-health`, `savings-target`, `savings-history`, `bank-breakdown`, `bank-periods`, `accounts`, `transactions` |

## Finance

`fibbers-finance` is a household budget page: the plan you're on, what's left per day until payday,
a savings goal, the agreements you made, and a way to log a cash expense. Setup and the maths are in
**[docs/finance.md](docs/finance.md)**.

- **Without Fibbers Bridge** the figures come from helpers and sensors that the
  [`packages/finance.yaml`](packages/finance.yaml) package creates; you feed it the spending per
  category. The pay period runs from a fixed day of the month.
- **With [Fibbers Bridge](https://github.com/Elian0213/fibbers-bridge) 0.11** the bridge works out
  the household's day budget, how it is doing and its savings from every linked bank, and the
  cards read those sensors:
  - `fibbers-day-budget`: what is left today (amber when today went over), tomorrow, the week from
    tomorrow, and the coming or last week per day.
  - `fibbers-money-health`: "how are we doing?" as a verdict, the signals behind it and numbered
    advice.
  - `fibbers-week-budget`: the week from tomorrow as a total and seven day columns, with last
    week's spend.
  - `fibbers-income` and `fibbers-fixed-costs`: this period's incomes (in, expected, late) and
    fixed costs (paid, still to pay). `fibbers-day-budget` with `money_tiles: true` adds what is on
    the accounts, still coming in and still to pay.
  - `fibbers-savings-target` with `variant: compact`: balance against the goal, where the current
    pace ends and what is short; tap through to the full card with what-ifs and a chart.
    `variant: explain` shows how that pace and shortfall add up.
  - `fibbers-savings-history`: the savings account per month, net or in and out, with the values
    on the bars and the figures of a month on hover or tap.
  - `fibbers-transactions`: recent transactions per account as a sortable table or per day, with
    filters and a search.

  Three more query the bank data directly (an admin user is needed): `fibbers-bank-breakdown`
  (spending by period, category, shop or day), `fibbers-bank-periods` (income, fixed, variable and
  saved per salary period) and `fibbers-accounts` (balances and the latest transactions).

[`examples/finance-view.yaml`](examples/finance-view.yaml) is a ready-made phone view: the day
budget, money health and savings first, income, fixed costs and accounts folded away in
`fibbers-collapse` cards; two columns on a desktop.
[`examples/savings-view.yaml`](examples/savings-view.yaml) is the savings view it taps through to:
the goal explained, the history, and the week budget beside the transactions.

## Fibbers Bridge (optional)

[Fibbers Bridge](https://github.com/Elian0213/fibbers-bridge) is a separate Home Assistant
integration that gives the cards what HA doesn't expose. Fibbers detects it; there's nothing to
configure on the cards.

- **Bank data** for the finance cards above (household sensors plus websocket queries).
- **Native Apple TV touch** for the `remote` touchpad: a horizontal drag during playback scrubs the
  app's own timeline, in any app, Netflix included. Without the bridge the touchpad seeks apps that
  report a timeline and does nothing on apps that don't. Opt a device out with
  `touchpad: { native_touch: false }`.

Install: add `https://github.com/Elian0213/fibbers-bridge` in HACS as a custom repository (category
**Integration**), restart, and add the integration. The bridge's README has the bank setup.

## Theming

Cards follow your Home Assistant theme: light on a light theme, dark on a dark one. Nothing else in
Home Assistant changes.

The nav card's optional `theme:` also tints Home Assistant's own header, sidebar and more-info
dialogs while that dashboard is open:

```yaml
type: custom:fibbers-nav
theme: fibbers # fibbers (dark) · fibbers-light · auto · fibbers-global · none (default)
tabs: [...]
```

`auto` follows Home Assistant's light/dark setting. `fibbers-global` applies the palette to all of
Home Assistant for the browser session; for a permanent version install
[`themes/fibbers.yaml`](themes/fibbers.yaml) as a Home Assistant theme. Add `more_info: true` to the
nav to open Fibbers dialogs for `media_player`, `climate`, `light` and numeric `sensor` entities.

## Icons

Fibbers ships the Solar Bold Duotone set. Icons the code uses are inlined in the bundle; any other
`solar:*-bold-duotone` name is loaded once from `icons.full.json`, next to `fibbers.js`. `mdi:` icons
use Home Assistant's own `ha-icon`.

## Development

Lit and Tailwind CSS v4, bundled by Vite into `dist/fibbers.js`. The bundle is committed because
HACS serves it: edit `src/`, then `bun run build`.

```bash
bun install
bun run build         # src/ -> dist/fibbers.js
bun run check         # prettier + typecheck + eslint + unit tests + build + guards
bun run test:stories  # every story as a browser test + an axe a11y pass
bun run storybook     # Storybook with live rebuild on :6009
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the architecture and release steps, and
[docs/navigation.md](docs/navigation.md) for the navigation model.

## License

MIT © Elian Heutink
