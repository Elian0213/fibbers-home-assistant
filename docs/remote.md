# fibbers-remote — commands & Philips TV notes

`fibbers-remote` sends via `remote.send_command`, and every integration uses its
own command spelling. The card derives the family from the entity's integration,
so you normally don't set anything. If your device isn't recognised, set `device:`
or supply a `commands:` map.

## What is on the card

From top to bottom:

- **The devices**, with `devices:`: a button per device, and the power button beside them.
- **What plays**, "Playing" or "Paused", and how many minutes are left when the app reports it. A device that
  is off says "Television is off". With `shortcuts:` there is a button that opens them, with previous and
  next for what plays.
- **The touchpad** for an Apple TV, **arrows** with OK in the middle for a television. Off, it has a button
  "Turn on". `dpad:` chooses one of the two.
- **Back, Home and Menu**, play and pause, and the keyboard (below), as far as the device has them.
- **The volume**: minus, a slider and plus, with mute beside it. Without a level there is no slider.
  Holding minus or plus goes on.
- **Channel**: minus and plus, for a device with channel commands.
- **The apps**, with `sources:`: three of them, and "All N" for the rest. The one that is on is marked.

When a device refuses a command, the bottom of the screen says "Television didn't answer".

## Built-in families

| `device:`   | derived from | command names                                                                                                                                                |
| ----------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `appletv`   | `apple_tv`   | pyatv lowercase: `up` `down` `left` `right` `select` `menu` `home` `play_pause` `next` `previous` `volume_up` `volume_down` `turn_on` `turn_off`             |
| `philips`   | `philips_js` | `CursorUp` `CursorDown` `CursorLeft` `CursorRight` `Confirm` `Back` `Home` `VolumeUp` `VolumeDown` `Mute` `Standby` `ChannelStepUp` `ChannelStepDown` `Play` |
| `androidtv` | `androidtv`  | `DPAD_UP` `DPAD_DOWN` `DPAD_LEFT` `DPAD_RIGHT` `DPAD_CENTER` `BACK` `HOME` `MENU` `VOLUME_UP` `VOLUME_DOWN` `MUTE` `CHANNEL_UP` `CHANNEL_DOWN` `MEDIA_*`     |
| `generic`   | (unknown)    | none — you must supply `commands:`                                                                                                                           |

Buttons a platform can't do aren't there (no channel on Apple TV, no menu on Philips).

## Overriding

```yaml
type: custom:fibbers-remote
entity: remote.living_room
device: appletv # override the guess
commands: # override individual keys (merged over the device map)
  home: top_menu
```

## Finding the names for a new device

Some integrations (e.g. `philips_js`) accept any string and fail **silently** — a
successful service call is not proof the key exists. Confirm with a visible effect
on the device. Run this in the browser console on your dashboard:

```js
const hass = document.querySelector("home-assistant").hass;
const E = "remote.living_room"; // your entity
for (const c of ["up", "DPAD_UP", "select", "DPAD_CENTER", "home", "HOME"]) {
  try {
    await hass.callService("remote", "send_command", {
      entity_id: E,
      command: c,
    });
    console.log(c, "OK");
  } catch (e) {
    console.log(c, "ERR", e.message);
  }
  await new Promise((r) => setTimeout(r, 350));
}
```

The card reads the platform from Home Assistant's entity registry (`hass.entities`). To see it
yourself: **Settings → Devices & services → Entities → your remote**, the column **Integration**.

## Card options

A card is one device, or several with `devices:`. Each device takes:

| Option | |
| --- | --- |
| `entity` | The remote (`remote.*`). Needed. A speaker has no remote: use `fibbers-player` |
| `media_player` | Its player: what plays, the volume and the apps |
| `volume_entity` | Another player that makes the sound, see [Delegated volume](#delegated-volume) |
| `name` | Instead of the name of the remote |
| `device` | `appletv`, `philips`, `androidtv` or `generic`, instead of the guess |
| `commands` | Other commands than those of its family |
| `dpad` | `touchpad` or `buttons` |
| `touchpad` | `edge_click`, `momentum`, `haptics`, `sensitivity` (0.25 to 4), `scrub`, `native_touch` |
| `sources` | `auto` for the sources of the player, or a list of names or `{ name, source, icon }`. Needs `media_player` |
| `favourites` | The apps that are shown first |
| `typing` | `true`: a keyboard for an Apple TV, see [Keyboard](#keyboard) |
| `power_on`, `power_off` | What the power button does, see [Power](#power) |

And the card itself:

| Option | |
| --- | --- |
| `devices` | A list of devices |
| `shortcuts` | Buttons in a window, with the options of `buttons` in `fibbers-buttons` |
| `remember` | `false`: start with the first device every time |
| `auto_select` | `playing`: start with the device that plays, when none was chosen before |
| `keyboard` | `false`: the keys of your computer don't work the remote. See [accessibility.md](accessibility.md) |
| `haptics` | `true`: a short vibration with each button. Not on an iPhone |

```yaml
type: custom:fibbers-remote
devices:
  - name: Apple TV
    entity: remote.apple_tv
    media_player: media_player.apple_tv
    volume_entity: media_player.television
    sources: auto
  - name: Television
    entity: remote.television
    media_player: media_player.television
shortcuts:
  - { name: Film light, icon: solar:clapperboard-play-bold-duotone, entity: scene.films }
```

A player that reports no level has minus and plus only, without a slider.

### Keyboard

With `typing: true` an Apple TV has a Keyboard button. It works while the Apple TV asks for a text: Home
Assistant has a sensor for that (`keyboard_focused`), on the same device. The card doesn't keep what you
type.

**Home Assistant does keep it for a while.** It records every action, with its text, for as long as your
recorder keeps history. To leave actions out, put this in `configuration.yaml` and restart:

```yaml
recorder:
  exclude:
    event_types: [call_service]
```

### Delegated volume

`volume_entity` points this device's volume row at a **different** `media_player`.
Use it when the box you're controlling has no volume of its own — an Apple TV, a
Chromecast — and the sound actually leaves a TV, a soundbar or an AVR:

```yaml
- name: Apple TV
  device: appletv
  entity: remote.living_room
  media_player: media_player.living_room
  volume_entity: media_player.tv # sound leaves the Philips, not the Apple TV
```

What plays, and the apps, stay those of `media_player`. The volume and mute are those of
`volume_entity`; the volume commands of the device itself aren't used. While that player is off there is no
volume.

### Power

The power button follows the device's state (its `media_player` when it has one):

- **Apple TV** wakes and sleeps through its `media_player` — `media_player.turn_on`
  is pyatv's `power.turn_on()` over Companion, the same wake the iOS remote sends. The
  Apple TV **remote entity's** `turn_on` / `turn_off` don't touch the box at all: they
  only connect / disconnect Home Assistant. So the card never calls `remote.turn_off`,
  and when Home Assistant _is_ disconnected it reconnects first (`remote.turn_on`,
  then waits up to 10 s) before waking.
- **Philips** calls `media_player.turn_on` / `turn_off`. Turn-on needs the TV's
  power-state API (standby with network) or a Wake-on-LAN automation on the
  integration's "turn on requested" trigger.
- **Everything else** sends the family's `power` key.

`power_on` / `power_off` override one direction. Each takes an **entity id** (its
domain's `turn_on` / `turn_off` is called — an Apple TV `media_player` from this card
is woken the Apple TV way above) or a full **HA action**. The common case is a TV that
follows its Apple TV over HDMI-CEC:

```yaml
- name: Philips TV
  device: philips
  entity: remote.tv
  media_player: media_player.tv
  power_on: media_player.living_room # wake the Apple TV; the TV follows via HDMI-CEC
- name: Apple TV
  device: appletv
  entity: remote.living_room
  media_player: media_player.living_room
```

Or run a script: `power_on: { action: perform-action, perform_action: script.tv_on }`.

## Picture settings

Picture style and brightness aren't entities of Home Assistant: `philips_js` has no picture control. Whether
you can add them yourself depends on the system of your television:

- **Android-TV Philips (≈2016–2021)** — the JointSpace API has the `menuitems` module,
  so picture style/brightness _can_ be exposed as an `input_select`/`number` (via
  [`pylips`](https://github.com/eslavnov/pylips) MQTT or a `rest_command` to
  `…/menuitems/settings/update`). Put such an entity in a `fibbers-list` or `fibbers-value` under the
  remote.
- **Titan OS Philips (2022+, e.g. PUS7608/7609)** — the API has **no `menuitems`**, so
  picture style/brightness are **not controllable over the network by any tool**. Change
  them on the TV itself.

Check which one you have in [Philips TV capabilities](#philips-tv-capabilities) below.

## Philips TV capabilities

Everything `fibbers-remote` does goes through Home Assistant's `philips_js` integration
(over the TV's **JointSpace** JSON-API). What that API exposes depends entirely on
which **OS** your TV runs — and that decides whether picture presets (Dolby Vision
Dark/Bright), picture brightness, and Ambilight are controllable **at all**.

This section exists so we don't have to re-derive it. Short version:

| Capability                                                      | Android-TV Philips (≈2016–2021) | **Titan OS Philips (2022+)**       |
| --------------------------------------------------------------- | ------------------------------- | ---------------------------------- |
| Power / volume / mute / transport                               | ✅                              | ✅                                 |
| Source / app select                                             | ✅                              | ⚠️ often unresponsive              |
| Ambilight (light + modes)                                       | ✅                              | ❌ not exposed                     |
| **Picture style / preset** (Dolby Vision Dark/Bright, Movie, …) | 🧪 possible (see below)         | ❌ **impossible over the network** |
| **Picture brightness / contrast**                               | 🧪 possible (see below)         | ❌ **impossible over the network** |

The picture-settings controls are **🧪 beta**: even on the models that support them,
they aren't Home-Assistant entities out of the box — you have to expose them yourself
(below), and the node-IDs are per-model.

### Why: the JointSpace API is not the same on every TV

A Philips TV advertises exactly which API modules it supports. Pull the integration's
diagnostics (**Settings → Devices & services → Philips TV → ⋮ → Download diagnostics**)
and look at `data.system.featuring`:

```jsonc
"featuring": {
  "jsonfeatures": {
    // Android-TV models ALSO list: "ambilight", "menuitems", "channellist", "recordings", …
    "activities": [...], "inputkey": [...], "pointer": [...], "textentry": [...]
  },
  "systemfeatures": { "os_type": "Linux" /* Titan OS */ | "android" }
}
```

- **`menuitems`** is the module `pylips` uses for picture settings
  (`menuitems/settings/structure|current|update`). **No `menuitems` → no picture
  control, full stop.**
- **`ambilight`** gates the Ambilight light/modes the same way.
- `os_type: "Linux"` = **Titan OS**; `os_type: "android"` = Android TV.

#### Android-TV family — picture settings are 🧪 possible

`jsonfeatures` includes `menuitems` (and usually `ambilight`). Picture style, brightness
and contrast live under `menuitems/settings/*`, keyed by numeric **node-IDs that differ
per model** — discover yours with a `GET .../menuitems/settings/structure`. These aren't
HA entities, so to drive them from Fibbers you:

1. Expose each as an `input_select` (picture style) / `input_number` (brightness) — via
   [`eslavnov/pylips`](https://github.com/eslavnov/pylips) (MQTT) or a `rest_command`
   POSTing to `…/menuitems/settings/update`.
2. Put it in a `fibbers-list` or a `fibbers-value` under the remote.

#### Titan OS family — picture settings are ❌ impossible

Titan OS (2022+ sets: PUS7608, PUS7609, The One/The Xtra, …) runs a **stripped
JointSpace v6**. Its `jsonfeatures` has **no `menuitems` and no `ambilight`** — the
picture-settings API simply isn't there. This is not a Fibbers or config problem: no
tool can reach those settings.

- `philips_js` exposes only: `media_player`, `remote`, a `switch` (screen off/on),
  recording `binary_sensor`s (and an Ambilight `light` that stays `unavailable`).
- `pylips` targets the Android-TV `menuitems` API → **doesn't apply**.
- The dedicated [OpenHAB Titan OS binding](https://community.openhab.org/t/beta-titan-os-binding-control-newer-philips-smart-tvs-jointspace-v6-5-0-0/169480)
  — the most complete Titan OS reverse-engineering — exposes **only** power, volume,
  channel and Ambilight. **No picture settings.**
- The only remaining hook is `inputkey` (send remote keys), i.e. blindly navigating the
  on-screen Quick-Menu → Picture-Style list. No state feedback, breaks on any firmware UI
  change — **not worth building**, and not something Fibbers does.

### Worked evidence — Philips 43PUS7608/12 (`TPN236E`, Titan OS)

Captured live from `philips_js` diagnostics, so the verdict above is reproducible:

```jsonc
system.api_version = { Major: 6, Minor: 1, Patch: 0 }   // JointSpace v6.1
system.model       = "TPN236E"   // 43PUS7608/12
system.featuring.systemfeatures.os_type = "Linux"       // → Titan OS

system.featuring.jsonfeatures = {
  activities: ["browser"], alexa: ["ssl_available"],
  inputkey: ["key","unicode"], pointer: ["context_based"],
  recordings: ["List","Schedule","Manage"],
  textentry: ["context_based","initial_string_available"]
  // NOTE: no "menuitems", no "ambilight", no "channellist"
}

// and, live: ambilight_modes: [], ambilight_styles: {}, applications: {}, sources: {}
```

No `menuitems` → **Dolby Vision Dark/Bright and picture brightness cannot be set over the
network on this TV, by any means.** Correct move: change picture presets on the TV itself.

### References

- Home Assistant [`philips_js`](https://www.home-assistant.io/integrations/philips_js/) —
  _"There is no support to control the standard, non-expert, styles of the TV."_
- [`eslavnov/pylips`](https://github.com/eslavnov/pylips) — Android-TV JointSpace API,
  incl. `menuitems/settings/*`.
- [`danielperna84/ha-philipsjs`](https://github.com/danielperna84/ha-philipsjs) — the
  Python wrapper `philips_js` builds on.
- [OpenHAB Titan OS binding](https://community.openhab.org/t/beta-titan-os-binding-control-newer-philips-smart-tvs-jointspace-v6-5-0-0/169480)
  — Titan OS capability ceiling.
