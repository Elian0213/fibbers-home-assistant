<div align="center">

<img src="https://raw.githubusercontent.com/Elian0213/fibbers-home-assistant/main/docs/images/logo.svg" alt="Fibbers" width="260">

### A phone-first dashboard plugin for Home Assistant

A bottom navigation bar that stays pinned to the screen, modal sheets you drag up from the bottom,
and 48 cards that read their own entities and follow your light/dark theme. One file, installed
through the Marketplace (HACS before Home Assistant 2026.11). It changes nothing else about your Home Assistant.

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
- **Windows.** A tap on a temperature, a motion sensor, the weather, a room, the alarm or the alert
  opens a window with the detail, in the look of the cards.
- **Cards size themselves** in a Sections view, so there's no `grid_options`.

Tested on Home Assistant 2026.9.

## Install

1. Add `https://github.com/Elian0213/fibbers-home-assistant` as a custom repository:
   - Home Assistant 2026.11 and later has HACS built in: **Settings → Marketplace → Add from link**.
   - Before that, with category **Dashboard**: **HACS → ⋮ → Custom repositories**, or
     [open this repository in HACS](https://my.home-assistant.io/redirect/hacs_repository/?owner=Elian0213&repository=fibbers-home-assistant&category=plugin).
2. Install Fibbers there.
3. The resource is normally added for you. If not: **Settings → Dashboards → ⋮ → Resources → Add**, URL
   `/hacsfiles/fibbers-home-assistant/fibbers.js`, type **JavaScript module**.
4. Hard-refresh the browser (Ctrl/Cmd-Shift-R).

The cards are now in the card picker; search for "fibbers". On Home Assistant 2026.6 and later the
picker also suggests them for an entity: a lamp or a light group, a temperature or humidity sensor,
another sensor with a number, a weather entity, a media player, a thermostat, a person, and the
number, dropdown, toggle and date and time helpers. The help link in the editor of a card opens its
page in the demo.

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

Every card has a visual editor. List options (alert checks, chips, entity filters, rows) are
edited as a list of small forms on Home Assistant 2025.7 and later, and as YAML before that. Deeply
nested options (a sheet's cards, the remote's per-device `commands`) are a YAML field.

**[docs/setup.md](docs/setup.md)** has five whole pages to paste (Home, Lights, Music, TV and More),
with the entities and helpers they need. A whole view built only from Fibbers is on the
[Usage](https://elian0213.github.io/fibbers-home-assistant/?path=/docs/getting-started-usage--docs)
page; screenshots of every card are in [docs/GALLERY.md](docs/GALLERY.md).

## Cards

All tags start with `custom:fibbers-`.

| Group | Cards |
| --- | --- |
| Shell and navigation | `nav`, `back`, `sheet`, `section`, `greeting`, `collapse` |
| Rooms, lights and scenes | `room`, `light-group`, `light-row`, `light-detail`, `scene`, `chips`, `master` |
| Status and data | `alert`, `stat`, `graph`, `entities`, `rows`, `presence`, `backup`, `weather`, `sysmon` |
| Devices | `media`, `climate`, `remote` ([docs/remote.md](docs/remote.md)), `scheduler`, `alarm` |
| Inputs | `number`, `select`, `toggle`, `datetime` |
| Finance, with Fibbers Bridge | `finance-title` · Today: `today`, `insights`, `week`, `money-flow`, `goal` · Plan: `savings-circle`, `move-next`, `day-pace`, `plan-links` · Past: `period`, `savings-growth`, `category-trend` · Accounts: `accounts`, `money-flow-list`, `questions`, `bank-status` |

`collapse` is a card with a `title`, an `icon` and one line beside the title (`summary`, or the state
of `summary_entity`, or its `summary_attribute`) that opens to show the cards in `cards`. It
remembers on each device whether it is open, under `id` or else its title; `open: true` opens it the
first time.

## Home pages

Five pages: **Home**, **Lights**, **Music**, **TV** and **More**. A page shows the state of the
house; a tile, a room or a row opens a window with the rest. The views, the helpers and what a page
shows when something is missing are in **[docs/setup.md](docs/setup.md)**.

`fibbers-rows` is a list of rows that each open something:

```yaml
type: custom:fibbers-rows
rows:
  - { entity: sensor.kitchen_temperature, name: Inside }
  - { entity: binary_sensor.kitchen_motion, name: Motion, related: [input_boolean.kitchen_motion_light] }
  - { domain: automation, name: Automations }
  - name: System
    icon: solar:cpu-bold-duotone
    secondary: Memory, storage and network
    tap_action: { action: navigate, navigation_path: /lovelace/system }
```

| Row option | What it does |
| --- | --- |
| `entity` | The row shows its name, its area and its state, a sensor its number on the right. A tap opens its window |
| `domain: automation` | One row for all automations: how many there are and how many are off. A tap opens the Automations window |
| `name`, `icon` | Instead of those of the entity |
| `secondary` | The second line, instead of the area and the state |
| `tap_action` | Instead of the window, for example `navigate` to a view |
| `related` | Entities that belong to a motion sensor, such as the switch of the light it turns on. Its window has a switch for each |

The options the pages use on the other cards:

| Card | Option | What it does |
| --- | --- | --- |
| `alert` | `variant: compact` | One line, "3 things need you", that opens the Needs you window. Nothing wrong: the card takes no room |
| `graph` | `variant: tile` | The value, the lowest of last night and the last 24 hours. Opens the Temperature window |
| `weather` | `variant: tile` | The temperature, one line of forecast and the next 24 hours. Opens the Weather window |
| `goal` | `variant: home` | The savings goal as a tile, with what is left of today's budget. Opens its window. Needs Fibbers Bridge |
| `goal` | `name`, `budget`, `amounts` | With `variant: home`: the title, the day budget sensor for "Left today", and `amounts: false` for only the percentage |
| `goal` | `today_path`, `plan_path` | With `variant: home`: where "Left today" and "Open the plan" lead |
| `alarm` | `variant: compact` | One row with the time and a switch. Opens the Alarm window |
| `room` | `scenes` | The scenes in the window of the room. The tile opens that window, its round button switches the lights |
| `light-group` | `scenes` | The scenes in the window of the room. The card has a slider while a lamp is on and none when all are off, and its name opens that window |
| `greeting` | `people` | Who is home, next to the title |
| `section` | `variant: page`, `entity` | The title of a page. With `entity`, a light group, how many of its lamps are on |
| `select` | `header: false` | Only the chips, for under a section title. With `chips_max`, the last chip opens a window with every option |
| `select` | `player` | The media player that plays the option, for radio stations. The window says "Playing" at the chosen station while that player plays, and "Chosen" otherwise or without `player` |
| `presence` | `count: false` | Without "2 home" |
| `nav` | `more_info: true` | Every card on the page, also Home Assistant's own, opens the Fibbers window of a light, a player, a thermostat, a sensor with a number, a motion sensor and a weather entity |

## Finance

Four pages: **Today** (what can we spend), **Plan** (do we reach the goal), **Past** (where did it
go) and **Accounts** (what is on each account). A page shows numbers; every amount, day, bill and
category opens a window with the detail. They need
[Fibbers Bridge](https://github.com/Elian0213/fibbers-bridge) 0.16 with its bank and household
setup. The card reference is in **[docs/finance.md](docs/finance.md)**.

<img src="docs/images/finance/today.png" alt="The Today page" width="200"> <img src="docs/images/finance/plan.png" alt="The Plan page" width="200"> <img src="docs/images/finance/past.png" alt="The Past page" width="200"> <img src="docs/images/finance/accounts.png" alt="The Accounts page" width="200">

Make a dashboard (here `dashboard-finance`) and paste these views in the raw configuration editor.
Change the paths and accounts to your own; without `accounts` the cards take every bank account the
bridge knows.

```yaml
views:
  - title: Today
    path: today
    type: sections
    max_columns: 3
    sections:
      - type: grid
        column_span: 3
        cards:
          - { type: custom:fibbers-finance-title, page: today }
          - type: custom:fibbers-nav
            hide_ha_tabs: true
            tabs: &tabs
              - { name: Today, icon: solar:sun-bold-duotone, path: /dashboard-finance/today }
              - { name: Plan, icon: solar:wallet-money-bold-duotone, path: /dashboard-finance/plan }
              - { name: Past, icon: solar:calendar-bold-duotone, path: /dashboard-finance/past }
              - { name: Accounts, icon: solar:card-bold-duotone, path: /dashboard-finance/accounts }
              - { name: Home, icon: solar:home-2-bold-duotone, path: /lovelace/0 }
      - type: grid
        column_span: 1
        cards:
          - type: custom:fibbers-today
            tap_action: { action: navigate, navigation_path: /dashboard-finance/accounts }
          - type: custom:fibbers-insights
            tap_action: { action: navigate, navigation_path: /dashboard-finance/accounts }
      - type: grid
        column_span: 2
        cards:
          - type: custom:fibbers-week
          - type: custom:fibbers-money-flow
          - type: custom:fibbers-goal
            variant: compact
            tap_action: { action: navigate, navigation_path: /dashboard-finance/plan }
  - title: Plan
    path: plan
    type: sections
    # Two columns, so the two cards of 12 stand beside each other when there is room.
    max_columns: 2
    sections:
      - type: grid
        column_span: 2
        cards:
          - { type: custom:fibbers-finance-title, page: plan }
          - type: custom:fibbers-savings-circle
          - type: custom:fibbers-move-next
            grid_options: { columns: 12 }
          - type: custom:fibbers-day-pace
            grid_options: { columns: 12 }
          - type: custom:fibbers-plan-links
          - { type: custom:fibbers-nav, hide_ha_tabs: true, tabs: *tabs }
  - title: Past
    path: past
    type: sections
    max_columns: 2
    sections:
      - type: grid
        column_span: 2
        cards:
          - { type: custom:fibbers-finance-title, page: past }
          - type: custom:fibbers-period
          - type: custom:fibbers-savings-growth
          - type: custom:fibbers-category-trend
          - { type: custom:fibbers-nav, hide_ha_tabs: true, tabs: *tabs }
  - title: Accounts
    path: accounts
    type: sections
    max_columns: 2
    sections:
      - type: grid
        column_span: 2
        cards:
          - { type: custom:fibbers-finance-title, page: accounts }
          - type: custom:fibbers-accounts
            variant: compact
            accounts: &accounts
              - { name: Joint, entity: sensor.examplebank_joint_balance }
              - { name: Sam, entity: sensor.examplebank_sam_balance }
              - { name: Robin, entity: sensor.examplebank_robin_balance }
          - { type: custom:fibbers-nav, hide_ha_tabs: true, tabs: *tabs }
      # A phone: one list with three buttons.
      - type: grid
        column_span: 2
        visibility:
          - { condition: screen, media_query: "(max-width: 899px)" }
        cards:
          - { type: custom:fibbers-money-flow-list, flow: all }
          - { type: custom:fibbers-questions, categories: false }
          - { type: custom:fibbers-bank-status, accounts: *accounts }
      # A desktop: the lists beside each other.
      - type: grid
        visibility: &desktop
          - { condition: screen, media_query: "(min-width: 900px)" }
        cards:
          - { type: custom:fibbers-money-flow-list, flow: in }
          - { type: custom:fibbers-money-flow-list, flow: moved }
          - { type: custom:fibbers-questions, categories: false }
          - { type: custom:fibbers-bank-status, accounts: *accounts }
      - type: grid
        visibility: *desktop
        cards:
          - { type: custom:fibbers-money-flow-list, flow: out }
```

## Fibbers Bridge (optional)

[Fibbers Bridge](https://github.com/Elian0213/fibbers-bridge) is a separate Home Assistant
integration that gives the cards what HA doesn't expose. Fibbers detects it; there's nothing to
configure on the cards.

- **Bank data** for the finance cards above (websocket queries plus a few sensors).
- **Native Apple TV touch** for the `remote` touchpad: a horizontal drag during playback scrubs the
  app's own timeline, in any app, also one that reports no timeline to Home Assistant. Without the
  bridge the touchpad seeks apps that report a timeline and does nothing on apps that don't. Opt a device out with
  `touchpad: { native_touch: false }`.

Install: add `https://github.com/Elian0213/fibbers-bridge` under **Settings → Marketplace → Add
from link**, or before Home Assistant 2026.11 in HACS as a custom repository (category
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
nav to open Fibbers windows for `media_player`, `climate`, `light`, `weather`, numeric `sensor` and motion
`binary_sensor` entities.

## Favourite colours

The window of a light keeps favourite colours. Without a helper each browser has its own. To share
them between devices, make a text helper: **Settings → Devices & services → Helpers → Create helper
→ Text**, with the name "Fibbers light favourites", so its entity is
`input_text.fibbers_light_favourites`, and maximum length 255. A helper with another id goes in
`favourites_entity` on `fibbers-light-detail`.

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
bun run check         # prettier + typecheck + eslint + knip + unit tests + build + guards
bun run test:stories  # every story as a browser test + an axe a11y pass
bun run storybook     # Storybook with live rebuild on :6009
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the architecture and release steps, and
[docs/navigation.md](docs/navigation.md) for the navigation model.

## License

MIT © Elian Heutink
