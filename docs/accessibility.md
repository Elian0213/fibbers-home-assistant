# Accessibility

Fibbers aims to be fully operable by keyboard and legible to a screen reader.
This page states what's supported as of 4.0.0; if you hit a gap, please open an
issue — it's treated as a bug, not a nice-to-have.

## Keyboard

- **Every control is reachable by Tab** and shows a visible focus ring (a
  mint `:focus-visible` outline). Controls that aren't native buttons (`role="button"` rows/tiles)
  carry `tabindex` and activate on **Enter / Space**.
- **Sliders** (`fibbers-light`, `fibbers-value`, and the volume on `fibbers-player` and
  `fibbers-remote`) are real `role="slider"` controls:
  - **← / ↓** and **→ / ↑** adjust by one step,
  - **Page Down / Page Up** by a larger jump (a tenth of the range),
  - **Home / End** jump to the lowest and the highest.
- **The color wheel** in the window of a light is a `role="slider"`: the **arrow keys** change the color
  of the lamp that is chosen, or how warm its white is. Which lamp that is, is chosen with the lamps
  under the wheel: each is a button.
- **The bar at the bottom** is a navigation landmark. **← / →** go to the next tab, and the tab of the page
  has `aria-current`.
- **The window is a modal dialog**: opening it moves focus onto the dialog and keeps
  it there. A window opened from it goes a level deeper: **Esc**, the arrow or the back
  button returns to the one before, at the same place and the same row. From the first
  one **Esc** closes it, and the focus returns to the control that opened it.
- **A tile with a button in it is two controls.** The tile of a room opens its window, and its switch switches the lights: each has its own name and its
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

A control that uses a key itself wins: on a slider the arrows are the slider's, and on a button Enter and
Space press it. On the touchpad Space chooses.

## Screen readers

- Sliders announce a name and a value (`aria-valuenow` + a `%` / unit
  `aria-valuetext`).
- Controls with only an icon have a name, in the language of Home Assistant.
- A window is announced as a dialog with its title as the name.
- On-screen text follows your Home Assistant language .

## Motion

- `prefers-reduced-motion: reduce` is honoured: a window, the bar and a switch change at once, without
  moving.

## What is tested

Every story runs in Chromium with [axe](https://github.com/dequelabs/axe-core): the
WCAG 2.0 to 2.2 A and AA rules and its best practices, contrast included, in
English and in Dutch. The stories look like Home Assistant: its 14 px root font, and the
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

- The **markers** on the color wheel aren't separately focusable; choose a lamp with the buttons under the
  wheel.
- The touchpad of the remote needs a swipe or a tap. The arrow keys do the same, and `dpad: buttons` has a button
  for each direction.
