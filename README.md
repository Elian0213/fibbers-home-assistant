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
| Shell and navigation | `nav`, `back`, `sheet`, `section`, `greeting` |
| Rooms, lights and scenes | `room`, `light-group`, `light-row`, `light-detail`, `scene`, `chips`, `master` |
| Status and data | `alert`, `stat`, `graph`, `entities`, `presence`, `backup`, `weather`, `sysmon` |
| Devices | `media`, `climate`, `remote` ([docs/remote.md](docs/remote.md)), `scheduler`, `alarm` |
| Inputs | `number`, `select`, `toggle`, `datetime` |
| Finance, with Fibbers Bridge | Today: `today`, `next-steps`, `goal`, `money-flow` · Plan: `transfer-plan`, `period-math`, `what-if`, `bills`, `income` · Past: `month-strip`, `month-summary`, `standouts`, `category-list` · Accounts: `accounts`, `transactions`, `questions`, `bank-status` |
| Finance, classic | `agreements`, `expense`; deprecated: `finance`, `finance-overview`, `savings-goal`, `savings-forecast`, `budget`, `groceries`, `savings-account`, `bank-periods` |

## Finance

Four finance pages, each a view of one dashboard: **Today** (what can we spend), **Plan** (are we
on track), **Past** (where did it go) and **Accounts** (what is on each account). Every card
answers one question, its title, in words first and with at most three numbers. They need
[Fibbers Bridge](https://github.com/Elian0213/fibbers-bridge) 0.10 with its bank and household
setup; the card reference is in **[docs/finance.md](docs/finance.md)**.

Make a dashboard (here `dashboard-finance`) and give it these four views in the raw configuration
editor. Each page is a `sections` view of up to three columns: a card fills its section, the
sections give the page its layout on a wide screen, and on a phone they stack in this order.

```yaml
# Today: what can we spend today, and what next?
- title: Today
  path: today
  type: sections
  max_columns: 3
  sections:
    - type: grid
      column_span: 3
      cards:
        - type: custom:fibbers-today
        - type: custom:fibbers-nav    # the bar below, on every page
          hide_ha_tabs: true
          tabs: &tabs
            - { name: Today, icon: solar:sun-bold-duotone, path: /dashboard-finance/today }
            - { name: Plan, icon: solar:wallet-money-bold-duotone, path: /dashboard-finance/plan }
            - { name: Past, icon: solar:calendar-bold-duotone, path: /dashboard-finance/past }
            - { name: Accounts, icon: solar:card-bold-duotone, path: /dashboard-finance/accounts }
            - { name: Home, icon: solar:home-2-bold-duotone, path: /lovelace/0 }
    - type: grid
      column_span: 2
      cards:
        - type: custom:fibbers-next-steps
    - type: grid
      column_span: 1
      cards:
        - type: custom:fibbers-goal
          variant: compact
          tap_action: { action: navigate, navigation_path: /dashboard-finance/plan }
    - type: grid
      column_span: 3
      cards:
        - type: custom:fibbers-money-flow
```

```yaml
# Plan: are we on track for the goal?
- title: Plan
  path: plan
  type: sections
  max_columns: 3
  sections:
    - type: grid
      column_span: 3
      cards:
        - type: custom:fibbers-goal
          variant: full
        - { type: custom:fibbers-nav, hide_ha_tabs: true, tabs: *tabs }
    - type: grid
      column_span: 2
      cards:
        - type: custom:fibbers-transfer-plan
    - type: grid
      column_span: 1
      cards:
        - type: custom:fibbers-period-math
    - type: grid
      column_span: 1
      cards:
        - type: custom:fibbers-what-if
    - type: grid
      column_span: 1
      cards:
        - type: custom:fibbers-bills
    - type: grid
      column_span: 1
      cards:
        - type: custom:fibbers-income
```

```yaml
# Past: which months were heavy, and where did the money go?
- title: Past
  path: past
  type: sections
  max_columns: 3
  sections:
    - type: grid
      column_span: 3
      cards:
        - type: custom:fibbers-month-strip
        - type: custom:fibbers-month-summary
        - { type: custom:fibbers-nav, hide_ha_tabs: true, tabs: *tabs }
    - type: grid
      column_span: 1
      cards:
        - type: custom:fibbers-standouts
    - type: grid
      column_span: 2
      cards:
        - type: custom:fibbers-category-list
```

```yaml
# Accounts: what is on each account, and is the data fresh?
- title: Accounts
  path: accounts
  type: sections
  max_columns: 3
  sections:
    - type: grid
      column_span: 3
      cards:
        - type: custom:fibbers-accounts
          accounts: &accounts           # optional; else every bank balance sensor
            - { name: Joint, entity: sensor.examplebank_joint_balance }
            - { name: Sam, entity: sensor.examplebank_sam_balance }
        - { type: custom:fibbers-nav, hide_ha_tabs: true, tabs: *tabs }
    - type: grid
      column_span: 2
      cards:
        - type: custom:fibbers-transactions
          accounts: *accounts
    - type: grid
      column_span: 1
      cards:
        - type: custom:fibbers-questions
        - type: custom:fibbers-bank-status
          accounts: *accounts
```

The `&tabs` and `&accounts` anchors only reach within one YAML document: paste the four views
under one `views:` key, or write the lists out on each page. Change `/lovelace/0` to your home
page.

The cards read `sensor.household_day_budget`, `sensor.household_savings` and
`sensor.household_money_health` and the bridge's bank sensors by default; each card takes an
`entity` to point elsewhere. Lists and history come from the bridge's websocket commands. Some
of these (category changes, the what-if, payments by date, reading the bank now) need an admin
user. Where the bridge doesn't report something yet, the card says so in words instead of
working it out; [docs/bridge-requests.md](docs/bridge-requests.md) lists what is missing.

**Old cards.** `fibbers-day-budget`, `week-budget`, `money-health`, `savings-target`,
`fixed-costs`, `savings-history` and `bank-breakdown` still work: each now shows the card that
replaced it. `fibbers-finance` and its classic cards (`finance-overview`, `savings-goal`,
`savings-forecast`, `budget`, `groceries`, `savings-account`, `bank-periods`) are deprecated and
will be removed once nothing uses them; `agreements` and `expense` stay. The classic setup
without the bridge is at the end of [docs/finance.md](docs/finance.md#classic-page-deprecated).

## Fibbers Bridge (optional)

[Fibbers Bridge](https://github.com/Elian0213/fibbers-bridge) is a separate Home Assistant
integration that gives the cards what HA doesn't expose. Fibbers detects it; there's nothing to
configure on the cards.

- **Bank data** for the finance cards above (websocket queries plus a few sensors).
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
