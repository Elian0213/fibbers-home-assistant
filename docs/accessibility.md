# Accessibility

Fibbers aims to be fully operable by keyboard and legible to a screen reader.
This page states what's supported as of 2.12.1; if you hit a gap, please open an
issue — it's treated as a bug, not a nice-to-have.

## Keyboard

- **Every control is reachable by Tab** and shows a visible focus ring (an
  accent-coloured `:focus-visible` outline that reads on the dark and light
  palettes). Controls that aren't native buttons (`role="button"` rows/tiles)
  carry `tabindex` and activate on **Enter / Space**.
- **Sliders** (brightness on `fibbers-light-row`, `fibbers-light-group`,
  `fibbers-light-detail` and in the window of a room, the `fibbers-number` value, and
  the volume on `fibbers-media` and `fibbers-remote`) are real `role="slider"` widgets:
  - **← / ↓** and **→ / ↑** adjust by one step,
  - **Page Down / Page Up** by a larger jump (a tenth of the range),
  - **Home / End** jump to min / max.
- **The light-detail colour wheel** is a `role="slider"`: **arrow keys** adjust the
  **focused** lamp's hue / saturation (or, for a tunable-white lamp, its colour
  temperature — warm ↔ cool). Which lamp the wheel drives is chosen from the **lamp
  tiles** below it — each a `role="button"` reachable by Tab and activated with
  **Enter / Space** — so a keyboard user picks a lamp on a tile, then tunes it with the
  wheel's arrows. If the focused lamp is part of a **group** the arrows move the whole
  group; tapping its tile pops it back out. Opened from a room the modal becomes two
  columns on a wide screen; the content and tab order are unchanged.
- **The nav bar is a tablist**: **← / →** (and Home / End) move focus between
  tabs, **Enter / Space** activates one; the active tab carries
  `aria-selected` / `aria-current`.
- **The window is a modal dialog**: opening it moves focus onto the dialog and keeps
  it there. A window opened from it goes a level deeper: **Esc**, the arrow or the back
  button returns to the one before, at the same place and the same row. From the first
  one **Esc** closes it, and the focus returns to the control that opened it. That
  goes for every window: a temperature, a motion sensor, the weather, a room, the
  alarm, the radio stations, the automations, Needs you and the savings goal.
- **A tile with a button in it is two controls.** The room tile opens the window of
  the room, and its round button switches the lights: each has its own name and its
  own place in the Tab order. The same goes for the alarm row and its switch.

### Remote card

`fibbers-remote` adds a keyboard layer active **only while the card has focus**
(WCAG 2.1.4 Character Key Shortcuts), so it never steals keys from the dashboard.
Set `keyboard: false` to turn it off.

| Key               | Action                         |
| ----------------- | ------------------------------ |
| ↑ ↓ ← →           | d-pad up / down / left / right |
| Enter             | OK / select                    |
| Escape, Backspace | Back                           |
| Space             | Play / Pause                   |
| `+` / `-`         | Volume up / down               |
| `m`               | Mute                           |
| `[` / `]`         | Previous / next device         |

An inner widget that already handles a key wins (the switcher tablist's arrows, the
touchpad's arrows, a slider's steps) — the card handler defers to it and never
double-fires.

**Swiping between devices** (`swipe:`) keeps the segmented **switcher rail** as its
conforming no-gesture alternative (WCAG 2.5.1 Pointer Gestures / 2.5.7 Dragging
Movements): every device is one Tab-and-Enter away, and the rail doubles as the page
indicator. Swipe-driven changes — where focus does not move — are announced through a
visually-hidden `role="status"` live region; the rail's own click/keyboard path moves
focus onto the selected tab instead, which screen readers voice natively.

## Screen readers

- Sliders announce a name and a value (`aria-valuenow` + a `%` / unit
  `aria-valuetext`).
- Icon-only controls (media transport, the setpoint −/+, the remote buttons, the
  nav tabs, the sheet close button) carry an `aria-label`.
- The sheet is announced as a dialog with its title as the accessible name.
- On-screen text follows your Home Assistant language (see the i18n section of
  the README).

## Motion

- `prefers-reduced-motion: reduce` is honoured: card transitions, the sheet
  slide, the nav-bar animation, and the remote's device-page swipe are suppressed
  for users who ask for it (the swipe becomes an instant device switch).

## What is tested

Every story runs in Chromium with [axe](https://github.com/dequelabs/axe-core): the
WCAG 2.0 to 2.2 A and AA rules and its best practices, contrast included, in dark, in
light and in Dutch. The stories look like Home Assistant: its 14 px root font, and the
`layout` a sections view sets on every card.

The four finance pages are also checked at 390 and 1920 px, in English and Dutch, and Plan at 320 px too:

- the parts of a card are at least 8 px apart, and cards 16 px;
- nothing sticks out of its card and the page doesn't scroll sideways;
- buttons and fields are at least 44 × 44 px (a day of the week card is 43 px wide on
  a phone);
- text is at least 12 px.

The finance windows are checked for the keyboard: the focus stays inside, Escape closes
and gives the focus back, and the bar at the bottom covers no row. The menu bar is
checked at 360 px: every name on one line, and room between the last card and the bar.

## Known limitations

- Screen-reader `aria-label`s on a few icon-only controls are currently English
  regardless of the HA language; on-screen text is fully localised. Localising
  those labels is planned.
- On the light-detail colour wheel the individual lamp **markers** aren't
  separately focusable; keyboard users select which lamp to tune (and un-group a
  lamp) from the lamp tiles, then use the wheel's arrow keys. Grouping lamps by
  dragging their markers together is pointer-only — the keyboard equivalent (adjust
  each lamp to the same value) is still reachable, just not a single gesture.
