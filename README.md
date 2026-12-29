<div align="center">

<img src="https://raw.githubusercontent.com/Elian0213/fibbers-home-assistant/main/docs/images/logo.svg" alt="Fibbers" width="260">

### A phone-first dashboard plugin for Home Assistant

A bottom navigation bar that stays pinned to the screen, windows with the detail behind every card,
and 24 cards that read their own entities. One file, installed
through the Marketplace (HACS before Home Assistant 2026.11). It changes nothing else about your Home Assistant.

[![Validate](https://github.com/Elian0213/fibbers-home-assistant/actions/workflows/validate.yml/badge.svg)](https://github.com/Elian0213/fibbers-home-assistant/actions/workflows/validate.yml)
[![CI](https://github.com/Elian0213/fibbers-home-assistant/actions/workflows/ci.yml/badge.svg)](https://github.com/Elian0213/fibbers-home-assistant/actions/workflows/ci.yml)
[![HACS Custom](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://hacs.xyz)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=Elian0213&repository=fibbers-home-assistant&category=plugin)

<img src="https://raw.githubusercontent.com/Elian0213/fibbers-home-assistant/main/docs/images/hero.png" alt="A Fibbers dashboard with the pinned bottom nav bar" width="300"> &nbsp; <img src="https://raw.githubusercontent.com/Elian0213/fibbers-home-assistant/main/docs/images/window.png" alt="The window of a room, with its lamps on a color wheel" width="300">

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
- **Windows.** A tap on a temperature, a lamp, a room, the weather, the alarm or an amount opens a
  window with the detail: from the bottom on a phone, in the middle on a desktop. The back button
  closes it.
- **Cards work out their own state.** A room counts its lamps ("2 of 3 on, 80%", "Offline") without
  templates; a row in a list looks for offline lights, low batteries and pending updates.
- **The language follows Home Assistant.** English and Dutch ship today (English is the
  fallback); numbers and dates use your locale.
- **Cards size themselves** in a Sections view, so there's no `grid_options`.

Needs Home Assistant 2026.10 or newer. Tested on 2026.12.

## Install

1. Add `https://github.com/Elian0213/fibbers-home-assistant` as a custom repository:
   - Home Assistant 2026.11 and later has HACS built in: **Settings → Marketplace → Add from link**.
   - Before that, with category **Dashboard**: **HACS → ⋮ → Custom repositories**, or
     [open this repository in HACS](https://my.home-assistant.io/redirect/hacs_repository/?owner=Elian0213&repository=fibbers-home-assistant&category=plugin).
2. Install Fibbers there.
3. The resource is normally added for you. If not: **Settings → Dashboards → ⋮ → Resources → Add**, URL
   `/hacsfiles/fibbers-home-assistant/fibbers.js`, type **JavaScript module**.
4. Hard-refresh the browser (Ctrl/Cmd-Shift-R).

The cards are now in the card picker; search for "fibbers". The picker
also suggests them for an entity: a lamp or a light group, a temperature or humidity sensor,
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
      - { type: custom:fibbers-title, variant: home }
      - type: custom:fibbers-list
        rows:
          - kind: needs_you
            checks:
              - { type: unavailable_lights }
              - { type: updates }
      - { type: custom:fibbers-title, variant: part, title: Rooms }
      - type: custom:fibbers-light
        size: small
        name: Living room
        icon: solar:sofa-2-bold-duotone
        entities: [light.living_room]
      # takes no room in the grid: the bar is pinned to the bottom of the screen
      - type: custom:fibbers-nav
        theme: fibbers # optional: also colors Home Assistant's own header, sidebar and dialogs
        hide_ha_tabs: true
        tabs:
          - { name: Home, icon: solar:home-2-bold-duotone, path: /lovelace/0 }
          - { name: Lights, icon: solar:lightbulb-bolt-bold-duotone, path: /lovelace/1 }
```

Every card has a visual editor. Lists, such as rows and buttons, are a YAML field in it.

**[docs/setup.md](docs/setup.md)** has eight whole pages to paste (Home, Lights, Music, TV, More,
Alarm, Kitchen and System), with the entities and helpers they need. Pictures are in
[docs/GALLERY.md](docs/GALLERY.md).

**Coming from version 3?** Most cards have another name. A script
[moves your dashboard](docs/setup.md#move-an-older-dashboard).

## Cards

All types start with `custom:fibbers-`.

| Card | What it is |
| --- | --- |
| `nav` | The bar at the bottom |
| `title` | The title of a page, a part of a page or a finance page, a greeting with who is home, a way back |
| `buttons` | Moods, radio stations, actions, everything off |
| `list` | Rows: a value, a switch, a time, people, the alarm, the backup, what needs you, or all entities that match a filter |
| `light` | A lamp, a room or the whole house |
| `value` | A number to set, or a thermostat |
| `sensor` | A number, a graph, the weather, or several numbers in one card |
| `player` | What plays, with the volume |
| `remote` | The remote of a television or an Apple TV ([docs/remote.md](docs/remote.md)) |
| Finance, with Fibbers Bridge | Today: `today`, `insights`, `week`, `money-flow`, `goal` · Plan: `savings-circle`, `move-next`, `day-pace` · Past: `period`, `savings-growth`, `category-trend` · Accounts: `accounts`, `money-flow-list`, `questions`, `bank-status` ([docs/finance.md](docs/finance.md)) |

### `title`

| Option | |
| --- | --- |
| `title` | The text |
| `variant` | `part`: a title in the middle of a page. `home`: a greeting that follows the time of the day, with who is home |
| `entity` | A light group: how many of its lamps are on. Of another entity its state |
| `back` | A path. A button goes back to where you came from, or else to this path |
| `page` | `today`, `plan`, `past` or `accounts`: the title of a finance page |
| `people`, `name_from` | With `variant: home`: who can be home, and the person whose name is in the greeting |

### `buttons`

```yaml
type: custom:fibbers-buttons
buttons:
  - { name: Films, icon: solar:clapperboard-play-bold-duotone, entity: scene.films }
  - name: Everything off
    confirm: true
    targets: { lights: [light.all_lights], media_off: [media_player.television] }
```

| Option | |
| --- | --- |
| `buttons` | Each has `name`, `icon`, and an `entity` (a scene or something to switch) or a `tap_action`. `active_when: { entity, state }` says when it is on |
| `confirm`, `targets`, `secondary` | On a button. `confirm`: it takes a second tap. `targets`: what goes off (`lights`, `switches`, `media_off`, `media_stop`), with a way to undo it. `secondary`: the second line |
| `entity` | Instead of `buttons`: a dropdown helper, with a button for each option |
| `player` | With `entity`: the player that plays the option, for radio stations |
| `show` | So many buttons, and one that shows the rest |
| `columns` | `2`: two beside each other |

### `list`

```yaml
type: custom:fibbers-list
title: Settings
rows:
  - { entity: input_datetime.day_starts, name: Day starts at }
  - { entity: input_boolean.motion_light, name: Light when we walk in }
  - { entity: binary_sensor.kitchen_motion, related: [input_boolean.motion_light] }
  - { domain: automation, name: Automations }
```

| Option of a row | |
| --- | --- |
| `entity` | What can be switched has a switch, a number its value, a time or a dropdown its choice. The rest opens its window |
| `name`, `icon`, `secondary`, `secondary_entity`, `tap_action` | Instead of what the entity gives |
| `confirm` | Ask before it switches |
| `control` | `stepper`: a number with minus and plus, by `step`, with `unit`. `switch`: a switch |
| `player` | Of a dropdown with radio stations: the player that plays them |
| `related` | What belongs to a motion sensor, for the switches in its window |
| `domain: automation` | One row for all automations |
| `kind: needs_you` | What needs you, from `checks`: `unavailable_lights`, `low_battery` (`below`), `updates` and `backup_age` (`entity`, `max_hours`). The first two can have an `exclude` or `exclude_pattern`. Nothing wrong: no row. `each: true`: a row for each thing |
| `kind: alarm` | The alarm, with `time` and further `enable`, `days`, `light_enable`, `light_start`, `duration`, `brightness`, `radio_enable`, `station`, `volume`, `status`, `lights` or `lights_label`, and `config_path`, the page behind "All alarm settings". With a `tap_action` it leads to a page |
| `kind: backup` | The last backup from `entity`, with `result`, `next` and `stale_hours` |
| `kind: bank` | A bank that asks for an approval, from Fibbers Bridge, with a button for an admin. Nothing to approve: no row |
| `window` | `savings`, `bills` or `coming_in`: a finance window |

| Option of the list | |
| --- | --- |
| `filters`, `exclude` | Instead of `rows`: every entity that matches, for example `{ domain: sensor, attributes: { device_class: battery } }` |
| `sort`, `secondary`, `max`, `empty` | With `filters`: `name` or `last_changed`; the second line; at most so many; the text when there are none |
| `show` | So many rows, and a button for the rest |
| `columns` | `2`: tiles beside each other, for people |
| `title` | The title above it |

### `light`, `value` and `sensor`

| Card | Option | |
| --- | --- | --- |
| `light` | `entity`, `entities` or `area` | A lamp or a group, several lamps, or all lamps of an area |
| | `size` | `small`: a tile for a room. `wide`: with a slider |
| | `scenes` | The scenes in its window; without it those of the area |
| | `temperature_entity`, `humidity_entity` | In the second line |
| | `favourites_entity` | The helper with the [saved colors](#saved-colors) |
| `value` | `entity` | A number helper or a thermostat |
| | `mode`, `step`, `unit` | `slider` or `stepper`; the step and the unit instead of those of the entity |
| `sensor` | `entity` | A sensor, or a weather entity for the forecast |
| | `graph` | `true`: the last 24 hours, and the lowest of last night |
| | `limit`, `limit_name` | A dashed line in the graph: a number or the helper that has it, and what it means |
| | `metrics`, `bars` | Several sensors in one card, each with `entity`, `name`, `unit`, `decimals`, `secondary` and `max`. `bars: true`: a bar under each percentage, and under what has a `max` |
| | `unit`, `decimals`, `secondary`, `absolute_time`, `tap_action` | How it is written, and what a tap does |

### `player`

| Option | |
| --- | --- |
| `entity`, `name` | The player |
| `compact` | `true`: one row |
| `players` | Instead of `entity`: a row for each player |
| `stations` | A dropdown helper with radio stations: previous and next go through it |
| `group` | Speakers that can play along |
| `favourites` | What to play with one tap: `{ name, media_content_id, media_content_type }` |

### `nav`

| Option | |
| --- | --- |
| `tabs` | `name`, `icon` and `path`. `pages`: the pages that belong to the tab, which light it too. `badge: { entity, when }`: a dot while that entity is on, or has the state in `when`. `match: prefix`: the tab is lit on every page under its path |
| `hide_ha_tabs` | `true` hides the tabs of Home Assistant, `"header"` the whole header |
| `more_info` | `true`: every card on the page, also Home Assistant's own, opens the Fibbers window of a light, a player, a thermostat, a sensor with a number, a motion sensor and a weather entity |
| `theme` | See [Theming](#theming) |
| `offset_bottom`, `extra_bottom` | Pixels between the bar and the bottom of the screen, and pixels of extra room under the last card |
| `reserve` | Pixels of room under the last card, instead of what the bar needs |
| `respect_sidebar` | `false`: the bar goes over the menu of Home Assistant |
| `auto_hide` | `true`: the bar goes away while you scroll down |

More about the bar is in [docs/navigation.md](docs/navigation.md).

## Finance

Four pages: **Today** (what can we spend), **Plan** (do we reach the goal), **Past** (where did it
go) and **Accounts** (what is on each account). A page shows numbers; every amount, day, bill and
category opens a window with the detail. They need
[Fibbers Bridge](https://github.com/Elian0213/fibbers-bridge) 0.18 with its bank and household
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
          - { type: custom:fibbers-title, page: today }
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
          - { type: custom:fibbers-title, page: plan }
          - type: custom:fibbers-savings-circle
          - type: custom:fibbers-move-next
            grid_options: { columns: 12 }
          - type: custom:fibbers-day-pace
            grid_options: { columns: 12 }
          - type: custom:fibbers-list
            rows: [{ window: savings }, { window: bills }, { window: coming_in }]
          - { type: custom:fibbers-nav, hide_ha_tabs: true, tabs: *tabs }
  - title: Past
    path: past
    type: sections
    max_columns: 2
    sections:
      - type: grid
        column_span: 2
        cards:
          - { type: custom:fibbers-title, page: past }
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
          - { type: custom:fibbers-title, page: accounts }
          - { type: custom:fibbers-list, rows: [{ kind: bank }] }
          - type: custom:fibbers-accounts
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

The cards are dark, also when Home Assistant is light. Nothing else in Home Assistant changes.

The `theme:` of the nav card also colors Home Assistant's own header, sidebar and dialogs while that
dashboard is open:

```yaml
type: custom:fibbers-nav
theme: fibbers # fibbers · fibbers-global · none (default)
tabs: [...]
```

`fibbers-global` colors all of Home Assistant for the browser session; for a permanent version
install [`themes/fibbers.yaml`](themes/fibbers.yaml) as a Home Assistant theme.

## Saved colors

The window of a light keeps the colors you save. Without a helper each browser has its own. To share
them between devices, make a text helper: **Settings → Devices & services → Helpers → Create helper
→ Text**, with the name "Fibbers light favourites", so its entity is
`input_text.fibbers_light_favourites`, and maximum length 255. A helper with another id goes in
`favourites_entity` of `fibbers-light`.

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
