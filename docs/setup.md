# The home pages

Eight views built from Fibbers cards: **Home**, **Lights**, **Music**, **TV** and **More**, and under
More **Alarm**, **Kitchen** and **System**. This page has everything to put them into a Home Assistant: what to install, which entities and helpers they
use, the views to paste, and what a page shows when something is missing.

They are in the [live demo](https://elian0213.github.io/fibbers-home-assistant/) under **Pages →
Home**, with an invented household. Back to the [README](../README.md).

| Page | What is on it |
| --- | --- |
| Home | Who is home, what needs you, inside, outside, the savings goal, the rooms, what plays, the alarm |
| Lights | All lights, every room, the moods |
| Music | The speaker, the radio stations, the televisions |
| TV | The remote, with shortcuts |
| More | Who is home, the settings, and the house |
| Alarm | When, the light, the radio, which lamps join in, and trying it |
| Kitchen | The lamp, the light on motion by day and at night, and when it turns on |
| System | What needs you, the server, the backup, the batteries, the network |

**Coming from Fibbers 3?** Most cards have another name now. [Move your dashboard](#move-an-older-dashboard)
has a script for it.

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
| `sensor.kitchen_illuminance`, `sensor.kitchen_battery` | The light level and the battery of that sensor | For Kitchen |
| `sensor.server_processor`, `…_memory`, `…_temperature`, `…_disk` | From System Monitor | For System |
| `sensor.network_down`, `sensor.network_up` | From your router | For System |
| `sensor.backup_last_successful_automatic_backup` | Home Assistant makes it itself | For the "Backup" row |
| `automation.light_in_the_morning`, `automation.radio_in_the_morning`, `automation.light_when_i_walk_in` | [Automations](#automations-for-the-helpers) you make | For the test buttons on Alarm and Kitchen |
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
| Number | Sunrise minutes, Reading lamp earlier | `input_number.sunrise_minutes`, `…reading_lamp_earlier` | 0 to 60, step 5, unit `min` |
| Number | Sunrise brightness | `input_number.sunrise_brightness` | 0 to 100, unit `%` |
| Toggle | Wake bedroom, Wake hall, Wake reading, Wake kitchen | `input_boolean.wake_bedroom`, … | |
| Dropdown | Kitchen part | `input_select.kitchen_part` | Options `By day`, `At night` |
| Date and/or time | Kitchen day from, Kitchen night from | `input_datetime.kitchen_day_from`, `…_night_from` | Time |
| Number | Kitchen day brightness, Kitchen night brightness | `input_number.kitchen_day_brightness`, `…_night_brightness` | 0 to 100, unit `%` |
| Dropdown | Kitchen day color, Kitchen night color | `input_select.kitchen_day_color`, `…_night_color` | Options `Cool white`, `Warm white`, `Orange` |
| Number | Kitchen stays on | `input_number.kitchen_stays_on` | 0 to 30, unit `min` |
| Number | Kitchen darker than | `input_number.kitchen_darker_than` | 0 to 200, step 5, unit `lx` |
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
  wake_bedroom: { name: Wake bedroom }
  wake_hall: { name: Wake hall }
  wake_reading: { name: Wake reading }
  wake_kitchen: { name: Wake kitchen }

input_datetime:
  alarm_time: { name: Alarm time, has_time: true, has_date: false }
  alarm_light_start: { name: Alarm light start, has_time: true, has_date: false }
  kitchen_day_from: { name: Kitchen day from, has_time: true, has_date: false }
  kitchen_night_from: { name: Kitchen night from, has_time: true, has_date: false }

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
  kitchen_part:
    name: Kitchen part
    options: [By day, At night]
  kitchen_day_color:
    name: Kitchen day color
    options: &colors [Cool white, Warm white, Orange]
  kitchen_night_color:
    name: Kitchen night color
    options: *colors

input_number:
  alarm_volume: { name: Alarm volume, min: 0, max: 100, step: 1 }
  sunrise_minutes: { name: Sunrise minutes, min: 0, max: 60, step: 5, unit_of_measurement: min }
  sunrise_brightness: { name: Sunrise brightness, min: 0, max: 100, step: 1, unit_of_measurement: "%" }
  reading_lamp_earlier: { name: Reading lamp earlier, min: 0, max: 60, step: 5, unit_of_measurement: min }
  kitchen_day_brightness: { name: Kitchen day brightness, min: 0, max: 100, step: 1, unit_of_measurement: "%" }
  kitchen_night_brightness: { name: Kitchen night brightness, min: 0, max: 100, step: 1, unit_of_measurement: "%" }
  kitchen_stays_on: { name: Kitchen stays on, min: 0, max: 30, step: 1, unit_of_measurement: min }
  kitchen_darker_than: { name: Kitchen darker than, min: 0, max: 200, step: 5, unit_of_measurement: lx }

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
        - { type: custom:fibbers-title, variant: home, people: [person.robin, person.sam] }
        - type: custom:fibbers-list
          rows:
            - kind: bank
            - kind: needs_you
              checks: [{ type: unavailable_lights }, { type: low_battery, below: 20 }, { type: updates }]
        - type: custom:fibbers-nav
          tabs:
            - { name: Home, icon: solar:home-2-bold-duotone, path: /your-dashboard/home }
            - { name: Lights, icon: solar:lightbulb-bolt-bold-duotone, path: /your-dashboard/lights }
            - { name: Music, icon: solar:music-notes-bold-duotone, path: /your-dashboard/music }
            - { name: TV, icon: solar:tv-bold-duotone, path: /your-dashboard/tv }
            - { name: More, icon: solar:widget-bold-duotone, path: /your-dashboard/more, pages: [/your-dashboard/alarm, /your-dashboard/kitchen, /your-dashboard/system] }
          hide_ha_tabs: true
          more_info: true
    - type: grid
      column_span: 3
      visibility: [{ condition: screen, media_query: "(max-width: 1349px)" }]
      cards:
        - type: custom:fibbers-sensor
          graph: true
          entity: sensor.kitchen_temperature
          name: Inside
          grid_options: { columns: 6 }
        - type: custom:fibbers-sensor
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
      visibility: [{ condition: screen, media_query: "(min-width: 1350px)" }]
      cards:
        - type: custom:fibbers-sensor
          graph: true
          entity: sensor.kitchen_temperature
          name: Inside
          grid_options: { columns: 12 }
        - type: custom:fibbers-sensor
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
          entity: light.living_room
          name: Living room
          icon: solar:sofa-2-bold-duotone
          size: small
        - type: custom:fibbers-light
          entity: light.kitchen
          name: Kitchen
          icon: solar:chef-hat-bold-duotone
          size: small
        - type: custom:fibbers-light
          entity: light.hall
          name: Hall
          icon: solar:exit-bold-duotone
          size: small
        - type: custom:fibbers-light
          entity: light.bedroom
          name: Bedroom
          icon: solar:bed-bold-duotone
          size: small
        - type: custom:fibbers-buttons
          buttons:
            - name: All off
              icon: solar:power-bold-duotone
              tap_action:
                action: perform-action
                perform_action: light.turn_off
                target: { entity_id: light.all_lights }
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
              tap_action:
                action: perform-action
                perform_action: input_boolean.toggle
                target: { entity_id: input_boolean.kitchen_motion_light }
              active_when: { entity: input_boolean.kitchen_motion_light, state: "on" }
    - type: grid
      cards:
        - { type: custom:fibbers-title, variant: part, title: Playing and alarm }
        - type: custom:fibbers-player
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
From 1350 px three columns fit next to Home Assistant's open menu.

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
        - { type: custom:fibbers-title, title: Lights, entity: light.all_lights }
        - type: custom:fibbers-nav
          tabs:
            - { name: Home, icon: solar:home-2-bold-duotone, path: /your-dashboard/home }
            - { name: Lights, icon: solar:lightbulb-bolt-bold-duotone, path: /your-dashboard/lights }
            - { name: Music, icon: solar:music-notes-bold-duotone, path: /your-dashboard/music }
            - { name: TV, icon: solar:tv-bold-duotone, path: /your-dashboard/tv }
            - { name: More, icon: solar:widget-bold-duotone, path: /your-dashboard/more, pages: [/your-dashboard/alarm, /your-dashboard/kitchen, /your-dashboard/system] }
          hide_ha_tabs: true
          more_info: true
    - type: grid
      cards:
        - type: custom:fibbers-light
          entity: light.all_lights
          name: All lights
          icon: solar:lightbulb-bolt-bold-duotone
        - type: custom:fibbers-list
          rows:
            - { entity: light.living_room, name: Living room, icon: solar:sofa-2-bold-duotone }
            - { entity: light.kitchen, name: Kitchen, icon: solar:chef-hat-bold-duotone }
            - { entity: light.hall, name: Hall, icon: solar:exit-bold-duotone }
            - { entity: light.bedroom, name: Bedroom, icon: solar:bed-bold-duotone }
    - type: grid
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
          tabs:
            - { name: Home, icon: solar:home-2-bold-duotone, path: /your-dashboard/home }
            - { name: Lights, icon: solar:lightbulb-bolt-bold-duotone, path: /your-dashboard/lights }
            - { name: Music, icon: solar:music-notes-bold-duotone, path: /your-dashboard/music }
            - { name: TV, icon: solar:tv-bold-duotone, path: /your-dashboard/tv }
            - { name: More, icon: solar:widget-bold-duotone, path: /your-dashboard/more, pages: [/your-dashboard/alarm, /your-dashboard/kitchen, /your-dashboard/system] }
          hide_ha_tabs: true
          more_info: true
    - type: grid
      cards:
        - type: custom:fibbers-player
          entity: media_player.living_room
          name: Living room
          stations: input_select.radio_station
    - type: grid
      cards:
        - { type: custom:fibbers-title, variant: part, title: Stations }
        - type: custom:fibbers-buttons
          entity: input_select.radio_station
          player: media_player.living_room
          show: 5
        - { type: custom:fibbers-title, variant: part, title: Television }
        - type: custom:fibbers-player
          players: [media_player.apple_tv, media_player.television]
```

`player` on the stations is the speaker that plays them: the window with all of them says "Playing"
only while that speaker plays. `stations` on the player makes its previous and next go through them.

### TV

```yaml
- title: TV
  path: tv
  type: sections
  max_columns: 1
  sections:
    - type: grid
      cards:
        - type: custom:fibbers-remote
          remember: false
          devices:
            - name: Apple TV
              device: appletv
              entity: remote.apple_tv
              media_player: media_player.apple_tv
              sources: auto
              volume_entity: media_player.television
            - name: Television
              device: philips
              entity: remote.television
              media_player: media_player.television
          shortcuts:
            - name: Film light
              icon: solar:clapperboard-play-bold-duotone
              tap_action:
                action: perform-action
                perform_action: scene.turn_on
                target: { entity_id: scene.films }
            - name: All TVs off
              icon: solar:power-bold-duotone
              tap_action:
                action: perform-action
                perform_action: media_player.turn_off
                target: { entity_id: [media_player.television, media_player.apple_tv] }
            - name: Lights off
              icon: solar:lightbulb-bold-duotone
              tap_action:
                action: perform-action
                perform_action: light.turn_off
                target: { entity_id: light.all_lights }
        - type: custom:fibbers-nav
          tabs:
            - { name: Home, icon: solar:home-2-bold-duotone, path: /your-dashboard/home }
            - { name: Lights, icon: solar:lightbulb-bolt-bold-duotone, path: /your-dashboard/lights }
            - { name: Music, icon: solar:music-notes-bold-duotone, path: /your-dashboard/music }
            - { name: TV, icon: solar:tv-bold-duotone, path: /your-dashboard/tv }
            - { name: More, icon: solar:widget-bold-duotone, path: /your-dashboard/more, pages: [/your-dashboard/alarm, /your-dashboard/kitchen, /your-dashboard/system] }
          hide_ha_tabs: true
          more_info: true
```

The remote has more options, such as other brands, what the power button does, and a keyboard:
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
          tabs:
            - { name: Home, icon: solar:home-2-bold-duotone, path: /your-dashboard/home }
            - { name: Lights, icon: solar:lightbulb-bolt-bold-duotone, path: /your-dashboard/lights }
            - { name: Music, icon: solar:music-notes-bold-duotone, path: /your-dashboard/music }
            - { name: TV, icon: solar:tv-bold-duotone, path: /your-dashboard/tv }
            - { name: More, icon: solar:widget-bold-duotone, path: /your-dashboard/more, pages: [/your-dashboard/alarm, /your-dashboard/kitchen, /your-dashboard/system] }
          hide_ha_tabs: true
          more_info: true
    - type: grid
      column_span: 2
      cards:
        - type: custom:fibbers-list
          columns: 2
          rows: [{ entity: person.robin }, { entity: person.sam }]
    - type: grid
      cards:
        - { type: custom:fibbers-title, variant: part, title: Settings }
        - type: custom:fibbers-list
          rows:
            - kind: alarm
              enable: input_boolean.alarm
              time: input_datetime.alarm_time
              days: input_select.alarm_days
              tap_action: { action: navigate, navigation_path: /your-dashboard/alarm }
            - entity: input_boolean.kitchen_motion_light
              name: Kitchen light
              icon: solar:chef-hat-bold-duotone
              secondary: Turns on when you walk in
              tap_action: { action: navigate, navigation_path: /your-dashboard/kitchen }
            - { domain: automation, name: Automations }
    - type: grid
      cards:
        - { type: custom:fibbers-title, variant: part, title: House }
        - type: custom:fibbers-list
          rows:
            - entity: binary_sensor.kitchen_motion
              name: Motion
              related: [input_boolean.kitchen_motion_light]
            - { kind: backup, entity: sensor.backup_last_successful_automatic_backup }
            - name: System
              icon: solar:cpu-bold-duotone
              secondary: Memory, storage and network
              tap_action: { action: navigate, navigation_path: /your-dashboard/system }
```

The rows Alarm, Kitchen light and System lead to the three views below. Leave a row out when you don't
use its view.

### Alarm

```yaml
- title: Alarm
  path: alarm
  type: sections
  max_columns: 2
  sections:
    - type: grid
      column_span: 2
      cards:
        - { type: custom:fibbers-title, title: Alarm, back: /your-dashboard/more }
        - type: custom:fibbers-nav
          tabs:
            - { name: Home, icon: solar:home-2-bold-duotone, path: /your-dashboard/home }
            - { name: Lights, icon: solar:lightbulb-bolt-bold-duotone, path: /your-dashboard/lights }
            - { name: Music, icon: solar:music-notes-bold-duotone, path: /your-dashboard/music }
            - { name: TV, icon: solar:tv-bold-duotone, path: /your-dashboard/tv }
            - { name: More, icon: solar:widget-bold-duotone, path: /your-dashboard/more, pages: [/your-dashboard/alarm, /your-dashboard/kitchen, /your-dashboard/system] }
          hide_ha_tabs: true
          more_info: true
    - type: grid
      cards:
        - type: custom:fibbers-list
          rows:
            - { entity: input_boolean.alarm, name: Alarm, icon: solar:alarm-bold-duotone }
            - { entity: input_datetime.alarm_time, name: Time }
        - { type: custom:fibbers-buttons, entity: input_select.alarm_days }
        - { type: custom:fibbers-title, variant: part, title: Light }
        - type: custom:fibbers-list
          rows:
            - entity: input_number.sunrise_minutes
              name: Sunrise takes
              icon: solar:sunrise-bold-duotone
              control: stepper
            - entity: input_number.reading_lamp_earlier
              name: Reading lamp
              icon: solar:lamp-bold-duotone
              secondary: Starts earlier
              control: stepper
        - type: custom:fibbers-value
          entity: input_number.sunrise_brightness
          name: Brightness at the end
    - type: grid
      cards:
        - { type: custom:fibbers-title, variant: part, title: Radio }
        - type: custom:fibbers-list
          rows:
            - entity: input_boolean.alarm_radio
              name: Radio
              icon: solar:soundwave-bold-duotone
            - entity: input_select.alarm_station
              name: Station
              icon: solar:music-notes-bold-duotone
              player: media_player.living_room
        - { type: custom:fibbers-value, entity: input_number.alarm_volume, name: Volume }
        - { type: custom:fibbers-title, variant: part, title: Lamps that join in }
        - type: custom:fibbers-list
          rows:
            - entity: input_boolean.wake_bedroom
              name: Bedroom strip
              icon: solar:bed-bold-duotone
            - entity: input_boolean.wake_hall
              name: Hall lamp
              icon: solar:exit-bold-duotone
            - entity: input_boolean.wake_reading
              name: Reading lamp
              icon: solar:lamp-bold-duotone
            - entity: input_boolean.wake_kitchen
              name: Kitchen strip
              icon: solar:chef-hat-bold-duotone
        - { type: custom:fibbers-title, variant: part, title: Try it }
        - type: custom:fibbers-buttons
          buttons:
            - name: Light
              tap_action:
                action: perform-action
                perform_action: automation.trigger
                target: { entity_id: automation.light_in_the_morning }
            - name: Radio
              tap_action:
                action: perform-action
                perform_action: automation.trigger
                target: { entity_id: automation.radio_in_the_morning }
```

The lamps that join in are helpers here: your automation decides what it does with them. Without such
helpers, put the lamps themselves in the list: a row then switches that lamp.

### Kitchen

```yaml
- title: Kitchen
  path: kitchen
  type: sections
  max_columns: 2
  sections:
    - type: grid
      column_span: 2
      cards:
        - { type: custom:fibbers-title, title: Kitchen, back: /your-dashboard/more }
        - type: custom:fibbers-nav
          tabs:
            - { name: Home, icon: solar:home-2-bold-duotone, path: /your-dashboard/home }
            - { name: Lights, icon: solar:lightbulb-bolt-bold-duotone, path: /your-dashboard/lights }
            - { name: Music, icon: solar:music-notes-bold-duotone, path: /your-dashboard/music }
            - { name: TV, icon: solar:tv-bold-duotone, path: /your-dashboard/tv }
            - { name: More, icon: solar:widget-bold-duotone, path: /your-dashboard/more, pages: [/your-dashboard/alarm, /your-dashboard/kitchen, /your-dashboard/system] }
          hide_ha_tabs: true
          more_info: true
    - type: grid
      cards:
        - type: custom:fibbers-light
          entity: light.kitchen
          name: Kitchen strip
          icon: solar:chef-hat-bold-duotone
        - type: custom:fibbers-list
          rows:
            - entity: input_boolean.kitchen_motion_light
              name: Light when we walk in
              icon: solar:running-2-bold-duotone
        - { type: custom:fibbers-title, variant: part, title: What it turns on }
        - { type: custom:fibbers-buttons, entity: input_select.kitchen_part }
        - type: custom:fibbers-list
          rows: [{ entity: input_datetime.kitchen_day_from, name: Starts at }]
          visibility: [{ condition: state, entity: input_select.kitchen_part, state: By day }]
        - type: custom:fibbers-value
          entity: input_number.kitchen_day_brightness
          name: Brightness
          visibility: [{ condition: state, entity: input_select.kitchen_part, state: By day }]
        - type: custom:fibbers-buttons
          entity: input_select.kitchen_day_color
          visibility: [{ condition: state, entity: input_select.kitchen_part, state: By day }]
        - type: custom:fibbers-list
          rows: [{ entity: input_datetime.kitchen_night_from, name: Starts at }]
          visibility: [{ condition: state, entity: input_select.kitchen_part, state: At night }]
        - type: custom:fibbers-value
          entity: input_number.kitchen_night_brightness
          name: Brightness
          visibility: [{ condition: state, entity: input_select.kitchen_part, state: At night }]
        - type: custom:fibbers-buttons
          entity: input_select.kitchen_night_color
          visibility: [{ condition: state, entity: input_select.kitchen_part, state: At night }]
    - type: grid
      cards:
        - { type: custom:fibbers-title, variant: part, title: When }
        - type: custom:fibbers-list
          rows:
            - entity: input_number.kitchen_stays_on
              name: Stays on
              secondary: After motion
              icon: solar:hourglass-bold-duotone
              control: stepper
            - entity: input_number.kitchen_darker_than
              name: Darker than
              icon: solar:sun-bold-duotone
              control: stepper
        - type: custom:fibbers-sensor
          entity: sensor.kitchen_illuminance
          name: Light in the kitchen
          graph: true
          limit: input_number.kitchen_darker_than
          limit_name: Below this line the light may turn on
          grid_options: { columns: 12 }
        - { type: custom:fibbers-title, variant: part, title: The sensor }
        - type: custom:fibbers-sensor
          metrics:
            - entity: sensor.kitchen_temperature
              name: Temperature
              icon: solar:temperature-bold-duotone
            - entity: sensor.kitchen_battery
              name: Battery
              icon: solar:battery-low-bold-duotone
        - type: custom:fibbers-buttons
          buttons:
            - name: Test the light
              tap_action:
                action: perform-action
                perform_action: automation.trigger
                target: { entity_id: automation.light_when_i_walk_in }
```

"By day" and "At night" are two tabs: the helper `input_select.kitchen_part` has which of the two is in
view, and the cards under it have a condition on it.

### System

```yaml
- title: System
  path: system
  type: sections
  max_columns: 2
  sections:
    - type: grid
      column_span: 2
      cards:
        - { type: custom:fibbers-title, title: System, back: /your-dashboard/more }
        - type: custom:fibbers-nav
          tabs:
            - { name: Home, icon: solar:home-2-bold-duotone, path: /your-dashboard/home }
            - { name: Lights, icon: solar:lightbulb-bolt-bold-duotone, path: /your-dashboard/lights }
            - { name: Music, icon: solar:music-notes-bold-duotone, path: /your-dashboard/music }
            - { name: TV, icon: solar:tv-bold-duotone, path: /your-dashboard/tv }
            - { name: More, icon: solar:widget-bold-duotone, path: /your-dashboard/more, pages: [/your-dashboard/alarm, /your-dashboard/kitchen, /your-dashboard/system] }
          hide_ha_tabs: true
          more_info: true
    - type: grid
      cards:
        - type: custom:fibbers-list
          rows:
            - kind: needs_you
              each: true
              checks: [{ type: unavailable_lights }, { type: low_battery, below: 20 }, { type: updates }]
          title: Needs you
        - { type: custom:fibbers-title, variant: part, title: Server }
        - type: custom:fibbers-sensor
          bars: true
          metrics:
            - { entity: sensor.server_processor, name: Processor }
            - { entity: sensor.server_memory, name: Memory }
            - entity: sensor.server_temperature
              name: Temperature
              secondary: Fine below 80°
              max: 100
            - { entity: sensor.server_disk, name: Disk }
    - type: grid
      cards:
        - { type: custom:fibbers-title, variant: part, title: Backup }
        - type: custom:fibbers-list
          rows: [{ kind: backup, entity: sensor.backup_last_successful_automatic_backup }]
        - { type: custom:fibbers-title, variant: part, title: Batteries }
        - { type: custom:fibbers-list, filters: [{ attributes: { device_class: battery } }] }
        - { type: custom:fibbers-title, variant: part, title: Network }
        - type: custom:fibbers-sensor
          metrics:
            - entity: sensor.network_down
              name: Download
              icon: solar:download-minimalistic-bold-duotone
            - entity: sensor.network_up
              name: Upload
              icon: solar:upload-minimalistic-bold-duotone
```

The numbers of the server come from the System Monitor integration, or from whatever your server has.
Batteries are found by themselves.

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
| An alarm | Remove both "Alarm" rows and the Alarm view | |
| Only some helpers of the alarm | Remove those options; only `time` is required | The alarm goes off every day without `days`, and has no switch without `enable` |
| A television or a box | Remove that device from `devices` and from the `players` on Music | |
| Scenes | Remove the "Moods" section and the shortcut "Film light" | |
| A weather entity | Remove the `fibbers-sensor` card with `weather.home` | |

`amounts: false` on `fibbers-goal` shows only the percentage, on the tile and in its window: for a
screen that visitors see.

## What a page shows when something is missing

| What | Shows |
| --- | --- |
| An entity id that doesn't exist | The card or the row says so, with the id and the option it is in: "`light.living_rom` doesn't exist (option entity)" |
| A lamp, sensor or player that is unavailable | Its name with "Offline" in orange. No slider and no switch |
| Nothing that needs you | A `fibbers-list` with only `kind: needs_you` and `kind: bank` takes no room at all |
| A weather entity without an hourly forecast | The "Outside" tile without the graph |
| A sensor without long-term statistics | The Temperature window with 24 hours only |
| The savings sensor without a goal | "No savings goal is set yet." in the "Our house" tile |
| Light off | The slider is empty and says "Off". Slide it to turn the light on |
| Nobody home | "Nobody home" beside the greeting |
| A window whose data can't be loaded | A line that says so, and a button to try again |

## Automations for the helpers

Examples, to change to your own house. Paste one under **Settings → Automations & scenes → Create
automation → Create new automation → ⋮ → Edit in YAML**.

**Set the helpers first.** A new number starts at its lowest value, so without that a lamp goes on at 0% and the
radio plays without sound. Set them on the Alarm and Kitchen pages.

The kitchen light when someone walks in, with the settings of the Kitchen page. "Test the light" there runs
it: Home Assistant makes its id, `automation.light_when_i_walk_in`, from the name. Without motion the light then
goes off after ten seconds. The colors on that page are up to you: this example leaves them out.

```yaml
alias: Light when I walk in
mode: restart
triggers:
  - trigger: state
    entity_id: binary_sensor.kitchen_motion
    to: "on"
conditions:
  - condition: state
    entity_id: input_boolean.kitchen_motion_light
    state: "on"
  - condition: numeric_state
    entity_id: sensor.kitchen_illuminance
    below: input_number.kitchen_darker_than
actions:
  - action: light.turn_on
    target: { entity_id: light.kitchen }
    data:
      brightness_pct: >
        {% set day = states("input_datetime.kitchen_day_from") %}
        {% set night = states("input_datetime.kitchen_night_from") %}
        {% set now_ = now().strftime("%H:%M:%S") %}
        {% set by_day = day <= now_ < night if day < night
           else not (night <= now_ < day) %}
        {{ states("input_number.kitchen_day_brightness" if by_day
           else "input_number.kitchen_night_brightness") | int(100) }}
  - delay: { seconds: 10 }
  - wait_template: >
      {% set sensor = states.binary_sensor.kitchen_motion %}
      {% set minutes = states("input_number.kitchen_stays_on") | int(5) %}
      {{ sensor.state != "on" and now() - sensor.last_changed >= timedelta(minutes=minutes) }}
  - action: light.turn_off
    target: { entity_id: light.kitchen }
```

The station that is picked on the Music page:

```yaml
alias: Play the radio station
mode: restart
variables:
  addresses:
    Radio One: https://example.com/radio-one.mp3
    Radio Two: https://example.com/radio-two.mp3
  station: "{{ states('input_select.radio_station') }}"
triggers:
  - trigger: state
    entity_id: input_select.radio_station
actions:
  - condition: template
    value_template: "{{ station in addresses }}"
  - action: media_player.play_media
    target: { entity_id: media_player.living_room }
    data:
      media_content_type: music
      media_content_id: "{{ addresses[station] }}"
```

A station without an address in `addresses` plays nothing.

The alarm is two automations: the light at its own time, and the radio at the alarm time. The two buttons under
"Try it" on the Alarm page run them. "Workdays" and "Weekend" look at the day on which the automation starts. This
example leaves the reading lamp out.

```yaml
alias: Light in the morning
triggers:
  - trigger: time
    at: input_datetime.alarm_light_start
conditions:
  - condition: state
    entity_id: input_boolean.alarm
    state: "on"
  - condition: state
    entity_id: input_boolean.alarm_light
    state: "on"
  - condition: template
    value_template: >
      {% set days = states("input_select.alarm_days") %}
      {{ days == "Every day"
         or (days == "Workdays" and now().isoweekday() <= 5)
         or (days == "Weekend" and now().isoweekday() >= 6) }}
actions:
  - action: light.turn_on
    target:
      entity_id: >
        {{ (["light.bedroom"] if is_state("input_boolean.wake_bedroom", "on") else [])
           + (["light.hall"] if is_state("input_boolean.wake_hall", "on") else [])
           + (["light.kitchen"] if is_state("input_boolean.wake_kitchen", "on") else []) }}
    data:
      brightness_pct: "{{ states('input_number.sunrise_brightness') | int(100) }}"
      transition: "{{ states('input_number.sunrise_minutes') | int(15) * 60 }}"
```

```yaml
alias: Radio in the morning
triggers:
  - trigger: time
    at: input_datetime.alarm_time
conditions:
  - condition: state
    entity_id: input_boolean.alarm
    state: "on"
  - condition: state
    entity_id: input_boolean.alarm_radio
    state: "on"
  - condition: template
    value_template: >
      {% set days = states("input_select.alarm_days") %}
      {{ days == "Every day"
         or (days == "Workdays" and now().isoweekday() <= 5)
         or (days == "Weekend" and now().isoweekday() >= 6) }}
actions:
  - action: media_player.volume_set
    target: { entity_id: media_player.living_room }
    data:
      volume_level: "{{ states('input_number.alarm_volume') | float(25) / 100 }}"
  - if: "{{ states('input_select.radio_station') == states('input_select.alarm_station') }}"
    then:
      # The station is chosen already, so choosing it again starts nothing.
      - action: automation.trigger
        target: { entity_id: automation.play_the_radio_station }
    else:
      - action: input_select.select_option
        target: { entity_id: input_select.radio_station }
        data:
          option: "{{ states('input_select.alarm_station') }}"
```

Both ways the automation above plays the station.

## Move an older dashboard

Fibbers 4 has 24 cards in place of 48. The [changelog](../CHANGELOG.md) has the list of old and new
names. A script does the work, and tells you what it can't decide. Do this on a computer, before you update
the cards.

1. **Copy your dashboard.** Open it → the pencil → **⋮ → Raw configuration editor**. Copy everything into a text
   file with the name `old.yaml`, in a new empty folder. Keep that file: it's your way back.
2. **Get the script.** Install [Node.js](https://nodejs.org) 20 or later. Open
   [migrate-4.mjs](https://raw.githubusercontent.com/Elian0213/fibbers-home-assistant/main/scripts/migrate-4.mjs)
   and save the page in the same folder, with the name `migrate-4.mjs`.
3. **Run it.** Open a terminal in that folder (Windows: right-click in the folder → **Open in Terminal**), and
   type these lines one by one:

   ```sh
   npm install yaml
   node migrate-4.mjs old.yaml new.yaml
   ```

   It never changes your file, it writes a new one.
4. **Read what it says.** "Changed" is what it did. "To look at" is what has no place any more, such as the color
   of a graph, and which card it's in. A card that "stays as it was" you change by hand.
5. **Update** the cards to 4.0.0, reload the browser, paste `new.yaml` in the raw configuration editor and save.

"Can't be read" means that the text isn't complete YAML: copy the whole dashboard again. To go back: paste
`old.yaml`, and install the version you had.

A dashboard in YAML files works the same, one file at a time. `!include` and `!secret` stay as they are. A list of
an old card in another file, such as `chips: !include chips.yaml`, has to be moved by hand.
