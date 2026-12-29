# The home pages

Five views built from Fibbers cards: **Home**, **Lights**, **Music**, **TV** and **More**. This page
has everything to put them into a Home Assistant: what to install, which entities and helpers they
use, the views to paste, and what a page shows when something is missing.

They are in the [live demo](https://elian0213.github.io/fibbers-home-assistant/) under **Pages →
Home**, with an invented household. Back to the [README](../README.md).

| Page   | What is on it                                                                              |
| ------ | ------------------------------------------------------------------------------------------ |
| Home   | Who is home, what needs you, inside, outside, the savings goal, the rooms, what plays, the alarm |
| Lights | All lights, a slider per room, the moods                                                   |
| Music  | The speaker, the radio stations, the televisions                                           |
| TV     | The remote, and three quick actions                                                        |
| More   | Who is home, settings, sensors, the automations, the backup                                |

## 1. Install or update the cards

Home Assistant 2026.11 and later: **Settings → Marketplace → Fibbers → Install** (or **Update**).
The first time, add the repository as the [README](../README.md#install) says. Then reload the
browser. On a phone, close the app and open it again.

The pages need Fibbers 4.0.0. No card needs a restart of Home Assistant.

## 2. Look up your entities

**Settings → Devices & services → Entities** lists what you have. The views use the ids below; you
replace them with your own in step 5.

| In the views | What it is | Needed |
| --- | --- | --- |
| `person.robin`, `person.sam` | The people of the house | Yes, at least one |
| `light.living_room`, `light.kitchen`, `light.hall`, `light.bedroom` | One light or light group per room | Yes, at least one |
| `light.all_lights` | A light group with every lamp | Yes |
| `sensor.kitchen_temperature` | A temperature sensor | For "Inside" |
| `weather.home` | Your weather entity | For "Outside" |
| `media_player.living_room` | A speaker | For Music and the player on Home |
| `media_player.television`, `remote.television` | A television and its remote | For TV |
| `media_player.apple_tv`, `remote.apple_tv` | A streaming box and its remote | For TV |
| `binary_sensor.kitchen_motion` | A motion sensor | For the "Motion" row |
| `sensor.backup_last_successful_automatic_backup` | Home Assistant makes it itself | For the "Backup" row |
| `scene.bright`, `scene.films`, … | Your scenes | For the moods and "Film light" |
| `sensor.household_savings`, `sensor.household_day_budget` | From [Fibbers Bridge](https://github.com/Elian0213/fibbers-bridge) | For "Our house" |

Nothing to try it with yet? Add a line `demo:` to `configuration.yaml` and restart: Home Assistant
then has invented lights, players, sensors and a weather entity. Look up their ids in the same
list. Remove the line when you are done.

## 3. Make the helpers

The alarm, the radio stations and the kitchen switch are helpers. Make them under **Settings →
Devices & services → Helpers → Create helper**. The entity id comes from the name, so use these
names, or change the id afterwards (the helper → the cog → **Entity ID**).

| Helper type | Name | Becomes | Settings |
| --- | --- | --- | --- |
| Toggle | Alarm | `input_boolean.alarm` | |
| Date and/or time | Alarm time | `input_datetime.alarm_time` | Time |
| Dropdown | Alarm days | `input_select.alarm_days` | Options `Every day`, `Workdays`, `Weekend` |
| Toggle | Alarm light | `input_boolean.alarm_light` | |
| Date and/or time | Alarm light start | `input_datetime.alarm_light_start` | Time |
| Toggle | Alarm radio | `input_boolean.alarm_radio` | |
| Dropdown | Alarm station | `input_select.alarm_station` | Your stations |
| Number | Alarm volume | `input_number.alarm_volume` | 0 to 100, step 1 |
| Dropdown | Radio station | `input_select.radio_station` | Your stations |
| Toggle | Kitchen motion light | `input_boolean.kitchen_motion_light` | |
| Group → Light group | Living room, Kitchen, Hall, Bedroom | `light.living_room`, … | The lamps of the room |
| Group → Light group | All lights | `light.all_lights` | Every lamp, or the four groups |

A room with one lamp needs no group: use the lamp. The days of the alarm are read from the name of
the option: one with "every day" or "daily", one with "workday" or "weekday", one with "weekend".

Or put them in `configuration.yaml` and restart:

```yaml
input_boolean:
  alarm: { name: Alarm }
  alarm_light: { name: Alarm light }
  alarm_radio: { name: Alarm radio }
  kitchen_motion_light: { name: Kitchen motion light }

input_datetime:
  alarm_time: { name: Alarm time, has_time: true, has_date: false }
  alarm_light_start: { name: Alarm light start, has_time: true, has_date: false }

input_select:
  alarm_days:
    name: Alarm days
    options: [Every day, Workdays, Weekend]
  alarm_station:
    name: Alarm station
    options: &stations [Radio One, Radio Two, Jazz Corner, Harbor FM, Classic Bay, Night Waves]
  radio_station:
    name: Radio station
    options: *stations

input_number:
  alarm_volume: { name: Alarm volume, min: 0, max: 100, step: 1 }

light:
  - platform: group
    name: Living room
    entities: [light.living_room_ceiling, light.living_room_lamp]
  - platform: group
    name: Kitchen
    entities: [light.kitchen_ceiling, light.kitchen_counter]
  - platform: group
    name: Hall
    entities: [light.hall_ceiling]
  - platform: group
    name: Bedroom
    entities: [light.bedroom_ceiling, light.bedroom_lamp]
  - platform: group
    name: All lights
    entities: [light.living_room, light.kitchen, light.hall, light.bedroom]
```

**The cards only read and set these helpers.** What happens at the alarm time, when a station is
picked or when someone walks into the kitchen is up to your automations. Examples are
[at the end](#automations-for-the-helpers).

## 4. Make the dashboard, and keep a copy

A new one: **Settings → Dashboards → Add dashboard → New dashboard from scratch**. The address it
gets, for example `dashboard-home`, is what replaces `your-dashboard` in the views.

An existing one: open it → the pencil → **⋮ → Raw configuration editor**, and copy everything into
a file on your computer first. To go back: paste it and save.

## 5. Add the views

Open the dashboard → the pencil → **⋮ → Raw configuration editor**. Paste the views you want under
`views:`, each starting with its `- title:` at the start of a line. Then replace:

- the entity ids of step 2 and 3 with your own;
- `your-dashboard` with the address of this dashboard;
- `dashboard-finance` with the address of your finance dashboard, if you have one.

Save. Every view works on its own, and every view has the same `fibbers-nav`: leave out the tabs
of views you didn't paste. Its `more_info: true` makes a tap on a sensor, the weather or a light
open the Fibbers window. `pages` are the views that belong to a tab: on those, that tab is lit.

One card instead of a view also works: **Add card → Manual**, and paste the card.

### Home

```yaml
- title: Home
  path: home
  type: sections
  max_columns: 3
  sections:
    - type: grid
      column_span: 3
      cards:
        - type: custom:fibbers-title
          variant: home
          people: [person.robin, person.sam]
        - type: custom:fibbers-list
          rows:
            - kind: needs_you
              checks:
                - type: unavailable_lights
                - type: low_battery
                  below: 20
                - type: updates
        - type: custom:fibbers-nav
          hide_ha_tabs: true
          more_info: true
          tabs:
            - { name: Home, icon: solar:home-2-bold-duotone, path: /your-dashboard/home }
            - { name: Lights, icon: solar:lightbulb-bolt-bold-duotone, path: /your-dashboard/lights }
            - { name: Music, icon: solar:music-notes-bold-duotone, path: /your-dashboard/music }
            - { name: TV, icon: solar:tv-bold-duotone, path: /your-dashboard/tv }
            - { name: More, icon: solar:widget-bold-duotone, path: /your-dashboard/more, pages: [/your-dashboard/alarm, /your-dashboard/kitchen, /your-dashboard/system] }
    # A card takes a fixed number of grid columns: one section for one or two page columns, one for three (from 1350 px, next to the open menu).
    - type: grid
      column_span: 3
      visibility:
        - { condition: screen, media_query: "(max-width: 1349px)" }
      cards:
        - type: custom:fibbers-graph
          variant: tile
          entity: sensor.kitchen_temperature
          name: Inside
          grid_options: { columns: 6 }
        - type: custom:fibbers-weather
          variant: tile
          entity: weather.home
          name: Outside
          grid_options: { columns: 6 }
        - type: custom:fibbers-goal
          variant: home
          name: Our house
          entity: sensor.household_savings
          budget: sensor.household_day_budget
          today_path: /dashboard-finance/today
          plan_path: /dashboard-finance/plan
          grid_options: { columns: 12 }
    - type: grid
      column_span: 3
      visibility:
        - { condition: screen, media_query: "(min-width: 1350px)" }
      cards:
        - type: custom:fibbers-graph
          variant: tile
          entity: sensor.kitchen_temperature
          name: Inside
          grid_options: { columns: 12 }
        - type: custom:fibbers-weather
          variant: tile
          entity: weather.home
          name: Outside
          grid_options: { columns: 12 }
        - type: custom:fibbers-goal
          variant: home
          name: Our house
          entity: sensor.household_savings
          budget: sensor.household_day_budget
          today_path: /dashboard-finance/today
          plan_path: /dashboard-finance/plan
          grid_options: { columns: 12 }
    - type: grid
      column_span: 2
      cards:
        - { type: custom:fibbers-title, variant: part, title: Rooms }
        - type: custom:fibbers-light
          size: small
          entity: light.living_room
          name: Living room
          icon: solar:sofa-2-bold-duotone
        - type: custom:fibbers-light
          size: small
          entity: light.kitchen
          name: Kitchen
          icon: solar:chef-hat-bold-duotone
        - type: custom:fibbers-light
          size: small
          entity: light.hall
          name: Hall
          icon: solar:exit-bold-duotone
        - type: custom:fibbers-light
          size: small
          entity: light.bedroom
          name: Bedroom
          icon: solar:bed-bold-duotone
        - type: custom:fibbers-buttons
          buttons:
            - name: All off
              icon: solar:power-bold-duotone
              tap_action: { action: perform-action, perform_action: light.turn_off, target: { entity_id: light.all_lights } }
            - name: Warm
              icon: solar:sun-fog-bold-duotone
              tap_action:
                action: perform-action
                perform_action: light.turn_on
                target: { entity_id: light.all_lights }
                data: { brightness_pct: 55, color_temp_kelvin: 2300 }
            - name: Bright
              icon: solar:sun-bold-duotone
              tap_action:
                action: perform-action
                perform_action: light.turn_on
                target: { entity_id: light.all_lights }
                data: { brightness_pct: 100 }
            - name: Kitchen sensor
              icon: solar:running-2-bold-duotone
              active_when: { entity: input_boolean.kitchen_motion_light, state: "on" }
              tap_action: { action: perform-action, perform_action: input_boolean.toggle, target: { entity_id: input_boolean.kitchen_motion_light } }
    - type: grid
      cards:
        - { type: custom:fibbers-title, variant: part, title: Playing and alarm }
        - type: custom:fibbers-media
          entity: media_player.living_room
          name: Living room
          compact: true
        - type: custom:fibbers-list
          rows:
            - kind: alarm
              enable: input_boolean.alarm
              time: input_datetime.alarm_time
              days: input_select.alarm_days
              light_enable: input_boolean.alarm_light
              light_start: input_datetime.alarm_light_start
              radio_enable: input_boolean.alarm_radio
              station: input_select.alarm_station
              volume: input_number.alarm_volume
              config_path: /your-dashboard/alarm
```

The two sections in the middle hold the same three tiles: one for phones and one for desktops. A
card takes a fixed number of grid columns, so two halves and a whole on a phone and three beside
each other on a desktop need a section each. The conditions are on the sections, not on the cards.

### Lights

```yaml
- title: Lights
  path: lights
  type: sections
  max_columns: 2
  sections:
    - type: grid
      column_span: 2
      cards:
        - type: custom:fibbers-title
          title: Lights
          entity: light.all_lights
        - type: custom:fibbers-light
          entity: light.all_lights
          name: All lights
          icon: solar:lightbulb-bolt-bold-duotone
        - type: custom:fibbers-buttons
          buttons:
            - name: "Off"
              icon: solar:power-bold-duotone
              tap_action: { action: perform-action, perform_action: light.turn_off, target: { entity_id: light.all_lights } }
            - name: 30%
              tap_action: { action: perform-action, perform_action: light.turn_on, target: { entity_id: light.all_lights }, data: { brightness_pct: 30 } }
            - name: 70%
              tap_action: { action: perform-action, perform_action: light.turn_on, target: { entity_id: light.all_lights }, data: { brightness_pct: 70 } }
            - name: 100%
              tap_action: { action: perform-action, perform_action: light.turn_on, target: { entity_id: light.all_lights }, data: { brightness_pct: 100 } }
            - name: Warm
              icon: solar:sun-fog-bold-duotone
              tap_action: { action: perform-action, perform_action: light.turn_on, target: { entity_id: light.all_lights }, data: { color_temp_kelvin: 2300 } }
        - type: custom:fibbers-nav
          hide_ha_tabs: true
          more_info: true
          tabs:
            - { name: Home, icon: solar:home-2-bold-duotone, path: /your-dashboard/home }
            - { name: Lights, icon: solar:lightbulb-bolt-bold-duotone, path: /your-dashboard/lights }
            - { name: Music, icon: solar:music-notes-bold-duotone, path: /your-dashboard/music }
            - { name: TV, icon: solar:tv-bold-duotone, path: /your-dashboard/tv }
            - { name: More, icon: solar:widget-bold-duotone, path: /your-dashboard/more, pages: [/your-dashboard/alarm, /your-dashboard/kitchen, /your-dashboard/system] }
    - type: grid
      column_span: 2
      cards:
        - { type: custom:fibbers-title, variant: part, title: Rooms }
        - type: custom:fibbers-light
          entity: light.living_room
          name: Living room
          icon: solar:sofa-2-bold-duotone
          grid_options: { columns: 12 }
        - type: custom:fibbers-light
          entity: light.kitchen
          name: Kitchen
          icon: solar:chef-hat-bold-duotone
          grid_options: { columns: 12 }
        - type: custom:fibbers-light
          entity: light.hall
          name: Hall
          icon: solar:exit-bold-duotone
          grid_options: { columns: 12 }
        - type: custom:fibbers-light
          entity: light.bedroom
          name: Bedroom
          icon: solar:bed-bold-duotone
          grid_options: { columns: 12 }
    - type: grid
      column_span: 2
      cards:
        - { type: custom:fibbers-title, variant: part, title: Moods }
        - type: custom:fibbers-buttons
          show: 6
          buttons:
            - { name: Bright, icon: solar:sun-bold-duotone, entity: scene.bright }
            - { name: Romantic, icon: solar:heart-bold-duotone, entity: scene.romantic }
            - { name: Cozy fire, icon: solar:fire-bold-duotone, entity: scene.cozy_fire }
            - { name: Films, icon: solar:clapperboard-play-bold-duotone, entity: scene.films }
            - { name: Ocean, icon: solar:waterdrops-bold-duotone, entity: scene.ocean }
            - { name: Sunset, icon: solar:sunset-bold-duotone, entity: scene.sunset }
            - { name: Relax, icon: solar:moon-stars-bold-duotone, entity: scene.relax }
            - { name: Read, icon: solar:notebook-bold-duotone, entity: scene.read }
            - { name: Focus, icon: solar:lightbulb-bold-duotone, entity: scene.focus }
            - { name: Night light, icon: solar:moon-bold-duotone, entity: scene.night_light }
            - { name: Party, icon: solar:confetti-bold-duotone, entity: scene.party }
```

### Music

`player` on the radio buttons is the speaker that plays the stations: the stations window says
"Playing" at the chosen station only while that speaker plays.

```yaml
- title: Music
  path: music
  type: sections
  max_columns: 2
  sections:
    - type: grid
      column_span: 2
      cards:
        - { type: custom:fibbers-title, title: Music }
        - type: custom:fibbers-nav
          hide_ha_tabs: true
          more_info: true
          tabs:
            - { name: Home, icon: solar:home-2-bold-duotone, path: /your-dashboard/home }
            - { name: Lights, icon: solar:lightbulb-bolt-bold-duotone, path: /your-dashboard/lights }
            - { name: Music, icon: solar:music-notes-bold-duotone, path: /your-dashboard/music }
            - { name: TV, icon: solar:tv-bold-duotone, path: /your-dashboard/tv }
            - { name: More, icon: solar:widget-bold-duotone, path: /your-dashboard/more, pages: [/your-dashboard/alarm, /your-dashboard/kitchen, /your-dashboard/system] }
    - type: grid
      cards:
        - { type: custom:fibbers-title, variant: part, title: Speaker }
        - { type: custom:fibbers-media, entity: media_player.living_room, name: Living room }
    - type: grid
      cards:
        - { type: custom:fibbers-title, variant: part, title: Radio }
        - type: custom:fibbers-buttons
          entity: input_select.radio_station
          player: media_player.living_room
          show: 5
        - { type: custom:fibbers-title, variant: part, title: Television }
        - { type: custom:fibbers-media, entity: media_player.apple_tv, name: Apple TV, compact: true }
        - { type: custom:fibbers-media, entity: media_player.television, name: Television, compact: true }
```

### TV

```yaml
- title: TV
  path: tv
  type: sections
  max_columns: 2
  sections:
    - type: grid
      column_span: 2
      cards:
        - { type: custom:fibbers-title, title: TV }
        - type: custom:fibbers-nav
          hide_ha_tabs: true
          more_info: true
          tabs:
            - { name: Home, icon: solar:home-2-bold-duotone, path: /your-dashboard/home }
            - { name: Lights, icon: solar:lightbulb-bolt-bold-duotone, path: /your-dashboard/lights }
            - { name: Music, icon: solar:music-notes-bold-duotone, path: /your-dashboard/music }
            - { name: TV, icon: solar:tv-bold-duotone, path: /your-dashboard/tv }
            - { name: More, icon: solar:widget-bold-duotone, path: /your-dashboard/more, pages: [/your-dashboard/alarm, /your-dashboard/kitchen, /your-dashboard/system] }
    - type: grid
      cards:
        - type: custom:fibbers-remote
          devices:
            - { name: Television, device: philips, entity: remote.television, media_player: media_player.television }
            - { name: Apple TV, device: appletv, entity: remote.apple_tv, media_player: media_player.apple_tv, sources: auto }
            - { name: Speaker, media_player: media_player.living_room }
    - type: grid
      cards:
        - { type: custom:fibbers-title, variant: part, title: Quick actions }
        - type: custom:fibbers-buttons
          buttons:
            - name: Film light
              icon: solar:clapperboard-play-bold-duotone
              tap_action: { action: perform-action, perform_action: scene.turn_on, target: { entity_id: scene.films } }
            - name: All TVs off
              icon: solar:power-bold-duotone
              tap_action:
                action: perform-action
                perform_action: media_player.turn_off
                target: { entity_id: [media_player.television, media_player.apple_tv] }
            - name: Lights off
              icon: solar:lightbulb-bold-duotone
              tap_action: { action: perform-action, perform_action: light.turn_off, target: { entity_id: light.all_lights } }
```

The remote has more options, such as other brands and what the power button does:
[remote.md](remote.md).

### More

```yaml
- title: More
  path: more
  type: sections
  max_columns: 2
  sections:
    - type: grid
      column_span: 2
      cards:
        - { type: custom:fibbers-title, title: More }
        - type: custom:fibbers-nav
          hide_ha_tabs: true
          more_info: true
          tabs:
            - { name: Home, icon: solar:home-2-bold-duotone, path: /your-dashboard/home }
            - { name: Lights, icon: solar:lightbulb-bolt-bold-duotone, path: /your-dashboard/lights }
            - { name: Music, icon: solar:music-notes-bold-duotone, path: /your-dashboard/music }
            - { name: TV, icon: solar:tv-bold-duotone, path: /your-dashboard/tv }
            - { name: More, icon: solar:widget-bold-duotone, path: /your-dashboard/more, pages: [/your-dashboard/alarm, /your-dashboard/kitchen, /your-dashboard/system] }
    - type: grid
      cards:
        - { type: custom:fibbers-title, variant: part, title: Who is home }
        - type: custom:fibbers-list
          columns: 2
          rows:
            - { entity: person.robin }
            - { entity: person.sam }
        - { type: custom:fibbers-title, variant: part, title: Settings }
        - type: custom:fibbers-list
          rows:
            - entity: input_boolean.alarm
              name: Alarm
              icon: solar:alarm-bold-duotone
              tap_action: { action: navigate, navigation_path: /your-dashboard/alarm }
            - entity: input_boolean.kitchen_motion_light
              name: Kitchen light
              icon: solar:chef-hat-bold-duotone
              secondary: Turns on when you walk in
              tap_action: { action: navigate, navigation_path: /your-dashboard/kitchen }
    - type: grid
      cards:
        - { type: custom:fibbers-title, variant: part, title: Sensors }
        - type: custom:fibbers-list
          rows:
            - { entity: sensor.kitchen_temperature, name: Inside }
            - { entity: binary_sensor.kitchen_motion, name: Motion, related: [input_boolean.kitchen_motion_light] }
        - { type: custom:fibbers-title, variant: part, title: Behind the scenes }
        - type: custom:fibbers-list
          rows:
            - { domain: automation, name: Automations, icon: solar:bolt-bold-duotone }
            - { kind: backup, entity: sensor.backup_last_successful_automatic_backup }
            - name: System
              icon: solar:cpu-bold-duotone
              secondary: Memory, storage and network
              tap_action: { action: navigate, navigation_path: /your-dashboard/system }
```

The rows "Alarm", "Kitchen light" and "System", and "All alarm settings" in the Alarm window, lead to
views of your own with the paths `alarm`, `kitchen` and `system`. Leave a row out, or make the
view. Three small ones to start from:

```yaml
- title: Alarm
  path: alarm
  type: sections
  sections:
    - type: grid
      cards:
        - { type: custom:fibbers-title, title: Alarm, back: /your-dashboard/more }
        - type: custom:fibbers-list
          rows:
            - { kind: alarm, enable: input_boolean.alarm, time: input_datetime.alarm_time, days: input_select.alarm_days }
        - { type: custom:fibbers-buttons, entity: input_select.alarm_days }
        - { type: custom:fibbers-title, variant: part, title: Light }
        - type: custom:fibbers-list
          rows:
            - { entity: input_boolean.alarm_light, name: Light }
            - { entity: input_datetime.alarm_light_start, name: Light from }
        - { type: custom:fibbers-title, variant: part, title: Radio }
        - type: custom:fibbers-list
          rows:
            - { entity: input_boolean.alarm_radio, name: Radio }
            - { entity: input_select.alarm_station, name: Station }
        - { type: custom:fibbers-value, entity: input_number.alarm_volume, name: Volume, unit: "%" }
        - type: custom:fibbers-nav
          hide_ha_tabs: true
          more_info: true
          tabs:
            - { name: Home, icon: solar:home-2-bold-duotone, path: /your-dashboard/home }
            - { name: Lights, icon: solar:lightbulb-bolt-bold-duotone, path: /your-dashboard/lights }
            - { name: Music, icon: solar:music-notes-bold-duotone, path: /your-dashboard/music }
            - { name: TV, icon: solar:tv-bold-duotone, path: /your-dashboard/tv }
            - { name: More, icon: solar:widget-bold-duotone, path: /your-dashboard/more, pages: [/your-dashboard/alarm, /your-dashboard/kitchen, /your-dashboard/system] }

- title: Kitchen
  path: kitchen
  type: sections
  sections:
    - type: grid
      cards:
        - { type: custom:fibbers-title, title: Kitchen, back: /your-dashboard/more }
        - type: custom:fibbers-list
          rows:
            - { entity: input_boolean.kitchen_motion_light, name: Light on when you walk in }
        - type: custom:fibbers-light
          entity: light.kitchen
          name: Kitchen
          icon: solar:chef-hat-bold-duotone
        - type: custom:fibbers-nav
          hide_ha_tabs: true
          more_info: true
          tabs:
            - { name: Home, icon: solar:home-2-bold-duotone, path: /your-dashboard/home }
            - { name: Lights, icon: solar:lightbulb-bolt-bold-duotone, path: /your-dashboard/lights }
            - { name: Music, icon: solar:music-notes-bold-duotone, path: /your-dashboard/music }
            - { name: TV, icon: solar:tv-bold-duotone, path: /your-dashboard/tv }
            - { name: More, icon: solar:widget-bold-duotone, path: /your-dashboard/more, pages: [/your-dashboard/alarm, /your-dashboard/kitchen, /your-dashboard/system] }

- title: System
  path: system
  type: sections
  sections:
    - type: grid
      cards:
        - { type: custom:fibbers-title, title: System, back: /your-dashboard/more }
        - type: custom:fibbers-list
          rows:
            - { kind: backup, entity: sensor.backup_last_successful_automatic_backup }
        - type: custom:fibbers-nav
          hide_ha_tabs: true
          more_info: true
          tabs:
            - { name: Home, icon: solar:home-2-bold-duotone, path: /your-dashboard/home }
            - { name: Lights, icon: solar:lightbulb-bolt-bold-duotone, path: /your-dashboard/lights }
            - { name: Music, icon: solar:music-notes-bold-duotone, path: /your-dashboard/music }
            - { name: TV, icon: solar:tv-bold-duotone, path: /your-dashboard/tv }
            - { name: More, icon: solar:widget-bold-duotone, path: /your-dashboard/more, pages: [/your-dashboard/alarm, /your-dashboard/kitchen, /your-dashboard/system] }
```

## 6. Or from the browser's console

For replacing one view without touching the others. Open the dashboard as an administrator, press
F12 and choose **Console**:

```js
const hass = document.querySelector("home-assistant").hass;
const url_path = "your-dashboard"; // the part of the address after the host
const config = await hass.callWS({ type: "lovelace/config", url_path, force: true });
copy(JSON.stringify(config, null, 2)); // your copy, now on the clipboard: save it first

const view = {/* the new view, as JSON */};
const at = config.views.findIndex((v) => v.path === view.path);
const views = at < 0 ? [...config.views, view] : config.views.with(at, view);
await hass.callWS({ type: "lovelace/config/save", url_path, config: { ...config, views } });
```

A dashboard that is managed in YAML can't be saved like this. Edit its file instead.

## 7. Check

- Every card shows something, and none shows a message.
- Tap one of each: a tile, a room, a row. A window opens, and Escape closes it.
- Look at a phone and at a wide screen.
- Turn one lamp on and off from the page.

## What you can leave out

| Without | Do this | The page then |
| --- | --- | --- |
| Fibbers Bridge | Remove the `fibbers-goal` card from both tile sections | Has "Inside" and "Outside" only. To fill the row on a desktop, give the two `grid_options: { columns: 18 }` there |
| A finance dashboard | Remove `today_path` and `plan_path` | "Left today" has no arrow, and the window has no "Open the plan" button |
| The day budget sensor | Remove `budget` | Has no "Left today" row |
| A motion sensor | Remove the "Motion" row and the "Kitchen sensor" button | |
| An alarm | Remove both "Alarm" rows | |
| Only some helpers of the alarm | Remove those options; only `time` is required | The alarm goes off every day without `days`, and has no switch without `enable` |
| A television or a box | Remove that device from `devices` and its `fibbers-media` card | |
| Scenes | Remove the "Moods" section and the "Film light" button | |
| A weather entity | Remove the `fibbers-weather` card | |

`amounts: false` on `fibbers-goal` shows only the percentage, on the tile and in its window: for a
screen that visitors see.

## What a page shows when something is missing

| What | Shows |
| --- | --- |
| An entity id that doesn't exist | The card or the row says so, with the id and the option it is in: "`light.living_rom` doesn't exist (option entity)" |
| A lamp, sensor or player that is unavailable | Its name with "Offline" in amber. No slider and no switch |
| Nothing that needs you | A `fibbers-list` with only `kind: needs_you` takes no room at all |
| A weather entity without an hourly forecast | The "Outside" tile without the graph |
| A sensor without long-term statistics | The Temperature window with 24 hours only |
| The savings sensor without a goal | "No savings goal is set yet." in the "Our house" tile |
| Light off | The slider is empty and says "Off". Slide it to turn the light on |
| Nobody home | "Nobody home" beside the greeting |
| A window whose data can't be loaded | A line that says so, and a button to try again |

## Automations for the helpers

Examples, to change to your own house. Paste one under **Settings → Automations & scenes → Create
automation → Create new automation → ⋮ → Edit in YAML**.

The kitchen light on motion, while its switch is on:

```yaml
alias: Kitchen light on motion
triggers:
  - trigger: state
    entity_id: binary_sensor.kitchen_motion
    to: "on"
conditions:
  - condition: state
    entity_id: input_boolean.kitchen_motion_light
    state: "on"
actions:
  - action: light.turn_on
    target: { entity_id: light.kitchen }
```

The station that is picked on the Music page:

```yaml
alias: Play the radio station
variables:
  addresses:
    Radio One: https://example.com/radio-one.mp3
    Radio Two: https://example.com/radio-two.mp3
triggers:
  - trigger: state
    entity_id: input_select.radio_station
conditions:
  - condition: template
    value_template: "{{ trigger.to_state.state in addresses }}"
actions:
  - action: media_player.play_media
    target: { entity_id: media_player.living_room }
    data:
      media_content_type: music
      media_content_id: "{{ addresses[trigger.to_state.state] }}"
```

A station without an address in `addresses` plays nothing.

The alarm: the light at its own time, the radio at the alarm time.

```yaml
alias: Alarm
triggers:
  - trigger: time
    at: input_datetime.alarm_light_start
    id: light
  - trigger: time
    at: input_datetime.alarm_time
    id: radio
conditions:
  - condition: state
    entity_id: input_boolean.alarm
    state: "on"
  - condition: template
    value_template: >
      {% set days = states("input_select.alarm_days") %}
      {{ days == "Every day"
         or (days == "Workdays" and now().isoweekday() <= 5)
         or (days == "Weekend" and now().isoweekday() >= 6) }}
actions:
  - choose:
      - conditions:
          - { condition: trigger, id: light }
          - { condition: state, entity_id: input_boolean.alarm_light, state: "on" }
        sequence:
          - action: light.turn_on
            target: { entity_id: light.bedroom }
            data: { brightness_pct: 100, transition: 900 }
      - conditions:
          - { condition: trigger, id: radio }
          - { condition: state, entity_id: input_boolean.alarm_radio, state: "on" }
        sequence:
          - action: media_player.volume_set
            target: { entity_id: media_player.living_room }
            data:
              volume_level: "{{ states('input_number.alarm_volume') | float(25) / 100 }}"
          - action: input_select.select_option
            target: { entity_id: input_select.radio_station }
            data:
              option: "{{ states('input_select.alarm_station') }}"
```

The last step picks the station on the Music page, so the automation above plays it.
