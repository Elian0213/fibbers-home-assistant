# Changelog

All notable changes to this project are documented here. This project adheres to
[Semantic Versioning](https://semver.org/).

## [4.0.0] — 2026-12-30

Needs Fibbers Bridge 0.18 for the finance cards.

A new design, and 24 cards in place of 48. **Most cards have another name**: a dashboard with an old name
shows "Custom element doesn't exist" there after the update. A script moves a dashboard and says
what it can't decide: [Move an older dashboard](docs/setup.md#move-an-older-dashboard). Do that before you
update, and keep your old file.

### Old and new cards

| Old card | New card |
| --- | --- |
| `fibbers-section` | `fibbers-title`: `variant: part` for a part of a page |
| `fibbers-greeting` | `fibbers-title` with `variant: home` |
| `fibbers-finance-title` | `fibbers-title` with `page` |
| `fibbers-back` | `fibbers-title` with `back` |
| `fibbers-chips` | `fibbers-buttons` |
| `fibbers-scene` | `fibbers-buttons` |
| `fibbers-master` | `fibbers-buttons`: a button with `targets`, and `confirm` for a second tap |
| `fibbers-select` | `fibbers-buttons` with `entity`, or a row in `fibbers-list` |
| `fibbers-rows` | `fibbers-list` |
| `fibbers-entities` | `fibbers-list` with `filters` |
| `fibbers-toggle` | A row in `fibbers-list` |
| `fibbers-datetime` | A row in `fibbers-list` |
| `fibbers-presence` | `fibbers-list` with the people, and `columns: 2` |
| `fibbers-plan-links` | `fibbers-list` with rows `window: savings`, `bills` and `coming_in` |
| `fibbers-backup` | A row with `kind: backup` in `fibbers-list` |
| `fibbers-alert` | A row with `kind: needs_you` in `fibbers-list` |
| `fibbers-alarm` | A row with `kind: alarm` in `fibbers-list` |
| `fibbers-scheduler` | `fibbers-list` with a row for each helper |
| `fibbers-collapse` | `fibbers-list` with `show`. Other cards stand under a title |
| `fibbers-number` | `fibbers-value` |
| `fibbers-climate` | `fibbers-value` |
| `fibbers-room` | `fibbers-light` with `size: small` |
| `fibbers-light-group` | `fibbers-light` |
| `fibbers-light-row` | `fibbers-light` |
| `fibbers-light-detail` | The window of `fibbers-light` |
| `fibbers-stat` | `fibbers-sensor` |
| `fibbers-graph` | `fibbers-sensor` with `graph: true` |
| `fibbers-weather` | `fibbers-sensor` with a weather entity |
| `fibbers-sysmon` | `fibbers-sensor` with `metrics` and `bars: true` |
| `fibbers-media` | `fibbers-player` |
| `fibbers-sheet` | Nothing |

`fibbers-nav`, `fibbers-remote` and the fifteen other finance cards keep their names.

### Added

- `shortcuts` on `fibbers-remote`: buttons in a window, with previous and next for what plays.
- `typing: true` on `fibbers-remote`: a keyboard for an Apple TV. Home Assistant records what is typed with it
  unless you leave actions out: see [remote.md](docs/remote.md#keyboard).
- A row `kind: bank` in `fibbers-list`: a bank asks for an approval again. It's on Home and Accounts, with a
  button for an admin.
- `limit` and `limit_name` on `fibbers-sensor`: a dashed line in the graph.
- `players` on `fibbers-player`: a row for each player.
- The savings of one later payday, from the list in `fibbers-savings-circle`.
- `scripts/migrate-4.mjs`, which moves a dashboard.
- Three more home pages in [setup.md](docs/setup.md): Alarm, Kitchen and System.

### Changed

- **The cards are always dark**, in mint, white, orange and gray. Orange is only for what is late, over plan,
  offline or needs you. The fonts, Geist and Jersey 20, come with the cards.
- Turning everything off takes a second tap in place of holding.
- `fibbers-goal` has one design and `home`. `fibbers-accounts` has one design. The variants `compact` and
  `full` are gone.
- `fibbers-goal` without a `tap_action` opens the savings.
- `fibbers-questions` asks one question at a time.
- `dpad` on `fibbers-remote` is `touchpad` or `buttons`.
- The bar at the bottom has a name for screen readers in your own language.

### Removed

- Of `fibbers-remote`: a swipe to the next device, `controls`, `icon` and `touchpad.size`. A speaker
  without a remote has `fibbers-player`.
- Of the player: the cover, the seek bar and `sources`.
- The light theme.
- A window from the address (`#hall`), which was `fibbers-sheet`.

## [3.2.1] — 2026-12-29

Needs Fibbers Bridge 0.18.

### Fixed

- The window behind the home tile of `fibbers-goal` shows what the next payday itself saves. With an
  amount of its own for that payday it showed the even share of all paydays.

## [3.2.0] — 2026-12-26

Needs Fibbers Bridge 0.17 for the new part. With an older one the card is as it was.

### Added

- "Are we on pace?" in `fibbers-savings-circle`: when the plan reaches the goal, when you reach it
  if you keep saving as you do now, and what was saved in each pay period next to what the plan
  needs. On a wide screen it's a third column.

### Changed

- The savings window has the average per pay period, the same number as the card. It had the one
  of the last six calendar months. With an older bridge that line isn't there.

### Fixed

- `fibbers-savings-circle` from 900 px: with few transfers there was a gap between the title and
  the list. They are together now, in the middle beside the circle.

## [3.1.0] — 2026-12-26

Needs Home Assistant 2026.10 or newer.

### Added

- `pages` on a tab of `fibbers-nav`: the pages that belong to that tab. It is lit on those too.

### Changed

- `fibbers-nav` lights no tab on a page that belongs to none. It used to light the tab you came
  from, so a page behind More could light Home. List such pages in `pages` of their tab.

### Fixed

- `fibbers-alarm`, its window, `fibbers-scheduler` and `fibbers-datetime` follow the clock of the
  profile: "7:30 AM" on a 12-hour clock. What is saved stays the same.
- `fibbers-week`: the name of a day for screen readers has the same words in the same order as the
  day itself, "Mon 3 €42", and then the full date.
- `fibbers-master`: its name for screen readers has the second line too.

## [3.0.0] — 2026-12-26

Thirteen finance cards that were on no page are gone, with `packages/finance.yaml`. If a dashboard
uses one of the thirteen cards below, it shows "Custom element doesn't exist" after the update:
take the card out, or put the one from the table in its place. The other 48 cards and their
options are the same.

### Removed

| Card | What shows it now |
| --- | --- |
| `fibbers-next-steps` | `fibbers-insights` |
| `fibbers-bills` | `fibbers-plan-links` and `fibbers-money-flow`: the fixed costs window |
| `fibbers-income` | `fibbers-plan-links` and `fibbers-money-flow`: what is still coming in |
| `fibbers-transfer-plan` | `fibbers-savings-circle` |
| `fibbers-what-if` | `fibbers-day-pace` and the savings window |
| `fibbers-period-math` | `fibbers-money-flow` and its "Why this amount?" window |
| `fibbers-month-strip` | `fibbers-savings-growth` and the arrows of `fibbers-period` |
| `fibbers-month-summary` | `fibbers-period` |
| `fibbers-standouts` | `fibbers-category-trend` |
| `fibbers-category-list` | `fibbers-category-trend` |
| `fibbers-transactions` | `fibbers-money-flow-list` and the payments window of `fibbers-accounts` |
| `fibbers-agreements` | Nothing |
| `fibbers-expense` | Nothing |

- `packages/finance.yaml`, the helpers of `fibbers-agreements` and `fibbers-expense`. It also made
  `input_text.fibbers_light_favourites`, where the window of a light keeps the favourite colours
  for every device. A copy in your Home Assistant keeps working. Without it, make that helper by
  hand: see [Favourite colours](README.md#saved-colors).
- `window.FIBBERS` has only `VERSION`, `nav` and `navigate`. `goBack`, `previous`, `tokens`, `bar`
  and `injectGlobalCss` are gone.

### Added

- `player` on `fibbers-select`, a media player: the radio stations window says "Playing" at the
  chosen station while that player plays.
- **The card picker suggests Fibbers cards for an entity**, on Home Assistant 2026.6 and later: a
  lamp or a light group, a temperature or humidity sensor (as a card and as a tile), another
  sensor with a number, a weather entity (as a card and as a tile), a media player, a thermostat,
  a person, and the number, dropdown, toggle and date and time helpers.

### Changed

- **Radio stations window**: the station you chose says "Chosen" with a check mark. It said
  "playing", also while the speaker was silent.
- The help link in the editor of a card opens the page of that card in the demo.
- The finance cards have no live preview in the card picker.

### Fixed

- **Times follow the clock of your Home Assistant profile**, everywhere: "2:00 PM" on a 12-hour
  clock, without a zero in front, and "14:00" on a 24-hour clock. The temperature and motion
  windows always showed 24 hours, and the weather showed "02:00 PM". The hours of the weather
  window read "2 PM" on a 12-hour clock, so they fit a narrow phone.
- "just now" instead of "0 min ago" for anything under a minute.
- The form of `fibbers-rows` lists a row by its name, with its entity under it.
- The radio example in [docs/setup.md](docs/setup.md) plays nothing for a station without an
  address. It played an empty address.

### Internal

- The finance cards are in `src/cards/finance`, with `lib/` and `windows/`.
- The code of the bottom bar is split into `src/core/nav-*.ts`.
- The keyboard, the swipes and the power button of the remote are files of their own.
- One typed registry of entities, devices and areas, and one `areaOf`.
- The stories use one invented English household.
- Lint fails on any warning.
- Two Nav stories replace the HTML test pages.
- About 80 unused texts are gone.

## [2.12.0] — 2026-12-25

Five home pages to paste, and a window behind every tile, room and row. Your dashboards don't
have to change.

### Added

- **Home, Lights, Music, TV and More** as pages: in the demo under Pages → Home, and in
  [docs/setup.md](docs/setup.md) as views to paste, with the entities and helpers they need and
  what a page shows when something is missing.
- **Nine windows.** A temperature (24 hours, 7 and 30 days, with the lowest, the usual and the
  highest), a motion sensor, the weather, a room, the alarm, the radio stations, the automations,
  Needs you and the savings goal. Each says when it loads, has nothing or couldn't load, with a
  button to try again.
- **`fibbers-rows`**: rows that each open the window of an entity, the automations or a view.
- `variant: tile` on `fibbers-graph` and `fibbers-weather`: the value, one line and 24 hours, in
  half a column.
- `variant: compact` on `fibbers-alert`: one line that opens Needs you, and no room at all when
  nothing is wrong.
- `variant: compact` on `fibbers-alarm`: one row with the time and a switch.
- `variant: home` on `fibbers-goal`, with `name`, `budget`, `amounts`, `today_path` and
  `plan_path`: the savings goal on the home page, with what is left today. `amounts: false` shows
  only the percentage.
- `variant: page` on `fibbers-section`: the title of a page, with how many lamps of `entity` are
  on.
- `scenes` on `fibbers-room` and `fibbers-light-group`, for the window of the room.
- `header: false` on `fibbers-select` and `count: false` on `fibbers-presence`, for under a
  section title.
- `more_info: true` on `fibbers-nav` also opens the windows of a weather entity and a motion
  sensor, from every card on the page.

### Changed

- **`fibbers-room`**: the tile opens the window of the room, and a round button on it switches
  the lights.
- **`fibbers-light-group`** has no slider while everything is off. Its name opens the window of
  the room.
- **`fibbers-greeting`** is the title of the page with who is home. The lights and the sensors
  are gone from it: `lights` and `sensors` do nothing any more.
- **`fibbers-remote`**: "Television is on" with what plays instead of a header, a round wheel, a
  "Channel" bar, the volume as a slider with its value, and the apps three in a row under
  "Apps on …". The options and the keys are the same.
- **`fibbers-media`**: larger buttons, and the volume as the large slider.
- **`fibbers-scene`**: three tiles in a row, six on a wide page, and "All 11 moods" for the rest.
- The chip that is on is green, on `fibbers-chips` and `fibbers-select`.
- `fibbers-section` under another card of its section is as far from it as a new section is.
- `fibbers-alert` and `fibbers-weather` open their new windows.

### Fixed

- A tap on the temperature graph did nothing.
- The title of a window and the line under it follow the states while it is open.
- `fibbers-week` and `fibbers-remote`: what a button shows is in the name a screen reader gets.
- The color and warmth dots of a light are 44 px to tap, also on a narrow phone.
- A long title on `fibbers-remote` takes two lines at most.
- Long scene names break between words, on two lines at most.
- `fibbers-weather`: the name a screen reader gets is what the card shows.
- `fibbers-remote`: the power button has a plain icon that stands out from its red background.

## [2.11.0] — 2026-12-25

One look for every card: larger text, larger buttons, and one window for everything that opens.
Your dashboards don't have to change.

### Changed

- **One window.** Lights, the alarm, the weather, an expense, everything in finance and the sheets
  with an address open in the same one: at most 80% of the screen high, with an arrow back when it
  was opened from another one. Back returns to the same place, with what you typed still there.
- **Sizes.** Text is at least 12 px and mostly 14 or 16, buttons are at least 44 px, and section
  titles are real headings without small capitals. The finance pages look the same.
- **Sliders** are 48 px high with the value in them. A lamp no longer changes while you scroll over
  its slider.
- **Switches** move at once. One that gets no answer goes back and says so.
- **Offline** is that word, in amber, with the name. No faded cards, and no slider or switch that
  does nothing.
- `fibbers-alert`, `fibbers-entities` and `fibbers-presence` are rows with an arrow.

### Fixed

- After a category was saved from a list of payments, the list lost its search and its place.
- The page behind an open window no longer scrolls.
- With reduced motion the ring on the color wheel and the blocks of a card that is loading kept
  moving. Nothing does now.
- The alarm and the finance windows hear of changes on a page without `fibbers-nav`.

## [2.10.1] — 2026-12-24

Two small fixes on Past and Accounts.

### Fixed

- `fibbers-questions` with `categories: false` left out every shop without a category, also those
  the money list can't show because their payments are from before this pay period. It asks about
  those now, and says "Nothing to ask right now." when nothing is left.
- The dates on `fibbers-period` have no year any more, so a pay period over New Year fits on one
  line on a phone. Only the older of two periods with the same months has one. A screen reader
  keeps the full dates.

## [2.10.0] — 2026-12-24

Past by pay period, and Accounts with what came in, went out and was moved. Needs
fibbers-bridge 0.16.0: update that first.

### Added

- **`fibbers-period`**, **`fibbers-savings-growth`** and **`fibbers-category-trend`**: one pay
  period for the whole Past page, the savings after each one, and every category next to usual.
- **`fibbers-money-flow-list`**: the payments since payday in three flows, with a search, what the
  bank says about each, and "Pick a category" where the bridge needs one.
- `variant: compact` on `fibbers-accounts`: small tiles, also on a phone.
- `categories: false` on `fibbers-questions`, for a page with the money list.
- The windows from Past show the pay period of the page.
- The money list, the questions and the bank updates wait while their section is hidden, so a view
  can have them once for phones and once for desktops.

### Changed

- The Past and Accounts views in the [README](README.md#finance) have these cards. Replace yours
  to get them; the cards that were on them keep working.
- The link from Today to the questions goes on to the first "Pick a category" when there is
  nothing else to answer.

## [2.9.0] — 2026-12-24

What is set aside for fixed costs, and a week that stays readable. The first needs
fibbers-bridge 0.15.0; with 0.14.0 everything looks as it did.

### Added

- **A savings account set aside for the rent or all fixed costs** shows where it matters:
  `fibbers-move-next` says when to move the money back and from where, "Why this amount?" has
  a line for it, and the fixed costs window says what is ready for each cost.

### Fixed

- One expensive day in `fibbers-week` no longer pushes the line of a usual day down onto the
  amounts. The scale stops at three usual days; a day above that has a small break.

## [2.8.0] — 2026-12-23

A new Plan page: what to move, when, and what to spend a day. Needs fibbers-bridge 0.14.0:
update that first. 2.6.0 and 2.7.0 are skipped: those numbers were used before.

### Added

- **`fibbers-savings-circle`**: the savings goal as a circle, with a slice and a row for
  every transfer until it is full.
- **`fibbers-move-next`**: what to move next, to savings or to an account that can't pay its
  fixed costs until payday.
- **`fibbers-day-pace`**: what to spend a day, the same amount as on Today, and where the
  savings end with that, as now and as usual.
- **`fibbers-plan-links`**: opens the savings in and out, the fixed costs and what is still
  coming in, a new window.

### Changed

- The Plan view in the [README](README.md#finance) has these four cards. Replace yours to get
  it; the cards that were on it keep working.
- The savings window says "To end exactly on the goal, €66.68 a day on average" in place of
  "Keeping to the plan".

## [2.5.0] — 2026-12-23

The week card goes back in time. Needs fibbers-bridge 0.11.0.

### Added

- **`fibbers-week` goes back seven days at a time**, with arrows, a swipe or one tap back to
  the next seven days: what each day spent, on what, and whether it stayed within the plan of
  its pay period.
- A past day opens its payments, with the fixed costs that don't count apart.
- `fibbers-insights` shows what is known so far of a day the bank isn't done with, on stripes
  instead of an empty circle; the window behind it lists it too, outside the sum.

### Removed

- Everything that kept older versions of fibbers-bridge working. Update the bridge first.

## [2.4.1] — 2026-12-23

What you paid today shows before the bank has booked it. Pairs with fibbers-bridge 0.10.1;
with 0.10.0 the cards stay as they were.

### Added

- `fibbers-today` counts what left the balance today, and says how much isn't booked yet
  in place of up to when the payments are in.
- Why this amount has a line for what is paid before today and not booked yet.
- `fibbers-transactions` starts with a row for it, with the amount per account.

### Fixed

- A category called "Bills" is "Other bills" everywhere, also in the category picker and in
  "More than usual on other bills".

## [2.4.0] — 2026-12-22

A payment counts on the day it was made, not the day the bank booked it. Pairs with
fibbers-bridge 0.10.0; with 0.9.1 the cards leave out what it doesn't report.

### Added

- `fibbers-today` says up to which day the payments are in, and Why this amount what
  yesterday cost next to its budget.
- The window of a payment has the time it was made, and the day it was booked when
  that is another one.
- The savings window says when the balance is worked out from your transfers instead
  of read from the bank.

### Changed

- Payments are listed by the day and time they were made; one without a time comes
  last on its day.
- `fibbers-today` calls another salary before payday expected, and leaves it out once
  it is in.
- `fibbers-questions` asks "is this your own account?", also about money that came in
  and a wallet you top up.
- `fibbers-insights` shows the questions to answer after two other things to watch.

## [2.3.1] — 2026-12-22

The finance pages compare with the right things, and keep their spacing in Home
Assistant. Pairs with fibbers-bridge 0.9.1; with 0.9.0 the cards leave out what it
doesn't report.

### Changed

- **`fibbers-insights`** judges the days since payday by the plan of this pay period
  instead of a usual day: how far the spending is over or under it, and which days
  kept to it. The title opens the sum.
- **`fibbers-goal`** shows where the pace since payday ends and what a day may cost
  at most, instead of the average of six months. "Almost" is new, between on track
  and behind. The longer view is in the savings window.
- **`fibbers-what-if`** starts at the pace since payday, with marks for the goal, the
  pace and a usual day.
- **Savings** — per month what went in, what was taken out and how often, and what
  was kept.
- **`fibbers-questions`** also asks whether a payment is a salary or a one-off.
- Everything fixed is called "Fixed costs"; a category of the same name shows as
  "Other bills".
- Calculate a spend says how many days of budget an amount is.
- `fibbers-today` names another salary that comes before payday.
- "Left" on `fibbers-month-summary` opens its sum.
- The names in the menu bar are 12 px, and the last card keeps 16 px from the bar.

### Fixed

- The finance cards lost the space between their parts in Home Assistant, and were
  wider than a phone in places. Cards on a finance page are 16 px apart.
- Buttons and fields in finance cards and windows are 44 px high in Home Assistant
  too, and so is the close button of every dialog.
- The next row no longer shows under the bar of a window, its title stands above the
  content, and no focus ring goes around the whole dialog.
- "Questions to answer" goes on to the questions card.
- The money lasts through a day, not until the day after it.
- Dutch: a daily amount holds until ("tot") the day it changes.

## [2.3.0] — 2026-12-22

Finance in four pages, a design pass over the room, light and remote cards, and a
visual editor for every card. The finance cards need fibbers-bridge 0.9.0; update
the bridge first.

### Added

- **Finance** — the pages Today, Plan, Past and Accounts. A page shows numbers, and
  every amount, day, bill and category opens a window with the detail. The cards
  and windows are in [docs/finance.md](docs/finance.md), the views in the
  [README](README.md#finance).
  - Today: `fibbers-finance-title`, `fibbers-today`, `fibbers-insights`,
    `fibbers-week`, `fibbers-money-flow`, `fibbers-goal`, `fibbers-next-steps`.
  - Plan: `fibbers-transfer-plan`, `fibbers-period-math`, `fibbers-what-if`,
    `fibbers-bills`, `fibbers-income`.
  - Past: `fibbers-month-strip`, `fibbers-month-summary`, `fibbers-standouts`,
    `fibbers-category-list`.
  - Accounts: `fibbers-accounts`, `fibbers-transactions`, `fibbers-questions`,
    `fibbers-bank-status`.
  - Calculate a spend: what buying something does to the rest of the pay period.
  - Choose how much to save this period, with what that leaves.
- **`fibbers-agreements`** and **`fibbers-expense`** — money agreements and a keypad
  for cash expenses, from the helpers in `packages/finance.yaml`.
- **`fibbers-collapse`** — a titled card with a one-line summary that opens to show
  other cards, and remembers whether it was open.
- **Room** — a 44px power key for the whole room, the average brightness as a
  bar along the bottom edge, and an optional climate chip
  (`temperature_entity`, `humidity_entity`).
- **Light group** — a 44px master bar with the icon and level inside it, a tick
  per lamp at its own level and the spread on the right; hold the bar for the
  lamps.
- **Remote** — a now-playing strip (artwork, title, episode, time, progress; tap
  for more-info), a neutral 60px power key, loose transport keys with a larger
  play/pause, and source tiles (picture, icon or letter) ending in "Alle N".
- **Light detail** — the brightness bar is filled in the lamp's colour, the
  header icon glows in it, a legend under the wheel, and shared favourites
  (`favourites_entity`, else `input_text.fibbers_light_favourites`, else this
  browser) replace the fixed swatches. In a room: a "Hele kamer" bar, named
  markers on the wheel (linked lamps share one), a lamp list, a bar for the
  selected lamp, "Alles deze kleur" and "Bewaar als scène"; two columns from
  700px.
- **Visual editors** for sheet, alert, chips, scene, entities, sysmon, scheduler,
  alarm, remote and light-detail — every card can now be set up from the GUI.

### Changed

- Offline rooms and light groups no longer fade out (contrast dropped below
  3:1); they say so with a badge or red text instead.
- Touch targets in the remote are at least 44px with a mouse too (were 38px).
- Cards don't change the URL, open sheets or start navigation while shown in
  Home Assistant's dashboard editor; the nav and sheet previews follow the HA
  theme.
- The remote reads a device's integration from `hass.entities` instead of a
  WebSocket call per device, and cards charting the same entity share one
  history query.
- Sheets and dialogs: a larger title and close button, the scrollbar at the edge,
  and a long one scrolls with the keyboard.
- Muted text on dark, and amber, red and blue on light, are a little stronger, so
  text on them has enough contrast. The story tests check contrast, in both themes.

### Fixed

- `fibbers-nav` and `fibbers-sheet` hide only their own card, not every card in
  their section.
- **Weather** — changing the card config without changing the entity no longer
  blanks the forecast until Home Assistant pushes again; card and sheet share one
  forecast subscription.
- **Build** — `gen-tw` runs the pinned Tailwind CLI instead of whatever `bunx`
  downloads, so `dist` stays reproducible.

## [2.2.0] — 2026-10-11

The power button wakes the Apple TV the way the iOS remote does, and the touchpad
can be as big as the iPhone's.

### Fixed

- **Apple TV power wakes the box.** The power button called the Apple TV
  *remote* entity's `turn_on` / `turn_off`, which in Home Assistant only connect or
  disconnect HA — it never woke the Apple TV, and "off" just dropped HA's
  connection. It now goes through the `media_player` (`turn_on` = pyatv's
  Companion wake, the same as iOS; `turn_off` = sleep), reconnecting Home Assistant
  first when it was disconnected. A TV that follows the Apple TV over HDMI-CEC
  comes on with it.
- **On/off state.** The badge and power button read the device's `media_player`
  when it has one, so a sleeping Apple TV shows as off rather than "connected".

### Added

- **`power_on` / `power_off` per device** — an entity id (an Apple TV
  `media_player` on the card is woken the Apple TV way) or any HA action. Point a
  TV's `power_on` at its Apple TV and the TV's own page turns everything on.
- **`touchpad.size`** — `compact` (238px, the default), `large` (fills the remote
  column) or a px number; nav, transport and volume stay below it.

## [2.1.0] — 2026-10-11

The remote, fixed where it hurt: a centred touchpad, Philips power that actually
turns the TV on, and scrubbing that keeps up with your finger.
Native-touch scrubbing pairs best with Fibbers Bridge 0.7.0.

### Fixed

- **Remote: the touchpad stays centred.** A long now-playing title (or device name)
  widened the panel's grid column, pushing the touchpad right of centre on a phone;
  the title now ellipsizes instead.
- **Remote: Philips power is state-driven.** Power goes through the TV's
  `media_player.turn_on` / `turn_off` instead of a blind `Standby` key, which
  philips_js can't deliver to a TV in standby. A failed power call now flashes the
  button.
- **Remote: scrubbing.** Live seeks now fire during a drag (only the release seek
  went out before); a native scrub no longer drops mid-drag when the Apple TV
  briefly reports `idle` (paused Netflix, loading after a seek); the native touch
  lands where the finger went down and keeps itself alive while the finger rests;
  resting a finger during playback starts a scrub instead of popping the context
  menu.
- **Master switch colours.** The switch read `--fib-*` variables nothing defined
  (transparent track, no light theme); it now uses the theme tokens.
- **Deck slide** no longer snaps early when a child element's transition ends.
- Media card: re-configuring no longer leaves a stale debounced volume/seek write.

### Removed

- `getLayoutOptions()` from every card (HA 2025.1+ sizes with `getGridOptions`),
  `styleBlock()` / `window.FIBBERS.styleBlock`, unused helpers and translation keys,
  `docs/optional-theme.yaml` (superseded by `themes/fibbers.yaml`), the stale
  `docs/MIGRATION.md`, and two unused lint dependencies.

### Changed

- The version shown in the console and on `window.FIBBERS` comes from
  `package.json` at build time.
- graph + sysmon share one history fetcher; HH:MM and date formatters live in
  `@shared/time`. The nav bar only re-renders when a badge entity changes.

## [2.0.3] — 2026-09-18

The nav bar's signature gesture comes to the remote.

### Added

- **Slide over the device rail.** The bottom nav bar's slide-to-switch gesture, now
  on the remote's device switcher: put a finger anywhere on the rail and drag, and a
  floating pill follows it, morphing between the tabs — release snaps to the nearest
  device, a decisive flick advances at least one, and the ends rubber-band. Built on
  the exact touch model the nav bar (and 2.0.2's deck fix) proved out: no explicit
  capture on touch — the pointerdown target's implicit capture does the work — and
  only the rail's _own_ capture loss cancels a drag. A real drag swallows the
  trailing click, so a swipe that lifts over a tab never also presses it. Taps, the
  keyboard arrows and the deck swipe below are untouched, and vertical pans still
  scroll the dashboard.

## [2.0.2] — 2026-09-18

Device swiping finally works where it matters most: on a touchscreen.

### Fixed

- **Swiping between devices now works on touch.** The page-swipe controller took
  explicit pointer capture on the deck the moment a drag locked horizontal. On a
  touchscreen the finger's pointerdown target (a button, the panel) already holds
  _implicit_ pointer capture — so the steal fired a bubbling `lostpointercapture`
  from that child straight into the controller's own cancel handler, aborting every
  swipe a few pixels in. Mouse pointers get no implicit capture, which is why desktop
  stayed silky while touch was dead. Same bug class the nav bar fixed in 1.0.3, and
  now the same cure: capture explicitly only for mouse (touch rides the child's
  implicit capture, whose events bubble through the deck), and only the deck's _own_
  capture loss cancels a drag.

### Internal

- Dropped the unused `@lit-labs/signals` dependency — never imported, so the bundle
  is byte-identical; it was install-time weight only.

## [2.0.1] — 2026-09-16

A polish pass on the device swipe, so it reads like a native pager.

### Changed

- **Smoother device swiping.** Paging between `devices:` now renders the neighbouring
  panel beside the current one and translates the whole track with the finger, so the
  device you're swiping to is on screen the instant you drag — no more dragging into
  blank space. Release runs a single, continuous, velocity-aware ease-out to the target
  rather than the old slide-out-then-slide-in, and a cut-off flick always _finishes_ the
  slide (it waits for the incoming panel to mount) instead of jumping to the device. The
  neighbour is staged lazily — only during a drag — and absolutely positioned, so the
  current panel never shifts as it appears or is dropped. `swipe: false` and
  `prefers-reduced-motion` behave exactly as before.

## [2.0.0] — 2026-09-14

The remote grows up. Three additions, none of them breaking: it can now drive the
volume of a _different_ player, you can swipe between devices with a thumb, and it
finally adapts to the pointer — hover on a mouse, bigger targets on a finger, and a
full keyboard layer. An unmodified 1.2.0 config renders and behaves exactly as before.

### Added

- **`volume_entity` — delegated volume.** A device can point its volume row at
  another `media_player`. The Apple TV advertises `VOLUME_SET` but reports no
  `volume_level`, so its own row fell back to a scrub strip that sent pyatv volume
  keys the box did nothing useful with — the sound leaves the TV. Set
  `volume_entity: media_player.<tv>` and the row becomes a real positional slider at
  the TV's level, drives its volume/mute, and names it in a `.via` chip. Now-playing,
  transport and sources stay on the device's own `media_player`; the row stays put
  (visible, inert) while the delegate sleeps, so nothing jumps as it wakes.
- **Swipe between devices.** A horizontal drag anywhere on the body pages to the
  next / previous device, the panel following the finger with a resisted, snapping
  translate; a flick or half a panel of travel commits, the ends rubber-band, and it
  never wraps. The segmented rail stays exactly where it is — it remains the
  WCAG 2.5.1 / 2.5.7 conforming alternative and the page indicator. `swipe: false`
  disables it; `prefers-reduced-motion` makes it an instant switch. Crucially, a drag
  that starts on a child which owns its own horizontal gesture — the Siri-Remote
  touchpad, a swipe wheel, the volume groove, any slider — is declined by walking the
  composed path, so scrubbing Netflix never pages the card sideways.
- **Pointer-adaptive hit targets + hover.** The card sizes its controls to the
  pointer driving it — 48px with a coarse pointer, 44px by default, 38px on a
  mouse-only desktop (never below WCAG 2.5.8's floor) — with a last-input-wins runtime
  correction for hybrids. Every control gained a `@media (hover: hover)` state (a new
  `--color-hover` token), closing desktop's biggest gap: controls that gave no
  feedback until pressed.
- **Keyboard control.** With the card focused: arrows / Enter / Escape drive the
  d-pad, Space play/pauses, `+` / `-` change volume, `m` mutes, `[` / `]` switch
  device. Focus-scoped (WCAG 2.1.4) so it never steals keys from the dashboard, and it
  defers to any inner widget that already handled the key. Opt out with
  `keyboard: false`.
- **Opt-in press haptics.** A new top-level `haptics: false` adds a short vibration
  to each discrete key press. It's separate from `touchpad.haptics` (unchanged, still
  defaults on) and off by default, so no existing card starts buzzing. `_sendHold`
  (long-press) deliberately does not tick. No effect on iOS, which has no
  `navigator.vibrate`.

### Changed

- The per-device body is now wrapped in a sliding `.deck` element (a transparent grid
  child — same spacing) so the swipe can animate the live panel without moving the
  rail. On a genuinely wide card (≥900px) the companion panel lays sources and
  controls side by side.

### Robustness

- The four Apple-TV touchpad files are frozen and untouched; the touchpad view gains a
  single opt-out attribute. Swipe-driven device changes are announced through a
  visually-hidden live region; the rail's own focus move is left to the screen reader.

## [1.2.0] — 2026-09-12

A master switch that tells the truth. The old "Alles uit" chip only killed
`light.all_color_lights` and left the Apple TV, Philips TV and Sonos running —
this replaces it with a control that shows exactly what it's about to take down.

### Added

- **`fibbers-master` — full-width master switch.** One card that turns a whole
  scope off at once: lamps, media players and switches. It resolves four target
  lists so it never guesses a service — `lights` (`light.turn_off`), `media_off`
  (`media_player.turn_off`), `media_stop` for a speaker that can't be turned off,
  a Sonos, (`media_player.media_stop`) and `switches`. The live subline is the
  part that sells it: with `subtitle: auto` it counts lamps and names the media
  ("3 lampen · Apple TV · Sonos"), so you can see the blast radius before you
  touch it, and reads "Alles is al uit" when nothing is on.
- **Hold-to-confirm + undo.** `confirm: hold` fills the track over `hold_ms`
  (drains back on early release, no modal); every press first snapshots the
  active targets to a transient scene, so the subline becomes an "Ongedaan maken"
  receipt for `undo` seconds. `navigator.vibrate` tick on completion,
  `prefers-reduced-motion` honoured, `role="switch"` with a keyboard hold path.
- **Visual editors for five more cards.** `climate`, `backup`, `presence`,
  `greeting` and `back` now open a form in the picker (nineteen cards total). The
  master editor edits its nested `targets` through an `ha-form` `expandable` group
  of domain-filtered entity pickers.

### Changed

- **Completed the red tone token set.** `--fib-red` gained `-bg` / `-line` / `-tx`
  variants in both light and dark — same derivation as amber and blue — so a red
  tile (the destructive master instance) reads at the right weight and passes AA.

### Robustness

- `unavailable` / `unknown` targets are ignored everywhere, so an offline lamp
  can't hold the switch "on"; `standby` (Philips TV) and `idle` (Sonos) read as
  off; a press with nothing on is a true no-op — no service calls, no empty scene.

## [1.1.1] — 2026-09-12

### Fixed

- **Paused Netflix no longer skips ±10s when you slide to scrub.** The native-touch
  scrub added in 1.1.0 was gated on the media_player being `playing`/`paused`, but
  Netflix runs its own tvOS player and reports `idle` even while paused (it reports no
  timeline for the same reason) — so a paused-Netflix slide failed the gate, fell
  through to nav `left`/`right`, and Netflix turned that into its own 10-second skips:
  the exact bug the native path exists to eliminate. Transport selection now keys off
  the foreground app instead of playback state — an app is "open" iff it reports a
  non-empty `app_id` — so the Fibbers Bridge native touch is chosen in **any** app,
  paused or playing, while the tvOS home screen (empty `app_id`) still navigates menus
  with `left`/`right` as before.

### Changed

- **Smoother native scrub.** The `hold`-frame throttle dropped from 120 ms (~8 Hz) to
  33 ms (~30 Hz), closer to pyatv's own ~60 Hz swipe stream, so the TV's scrubber
  tracks the finger continuously instead of in visible steps. The release phase still
  sends the exact final coordinate, so landing accuracy is unchanged.
- **Native-touch failures are now surfaced, not swallowed.** A rejected
  `fibbers_bridge/atv_touch` (bridge missing or misconfigured, a `fibbers_bridge_error`,
  a dropped socket frame) now warns once via the card's existing warn-once path instead
  of failing silently — a broken bridge no longer looks identical to a working surface.

## [1.1.0] — 2026-09-12

A real, continuous Apple-TV scrub — including Netflix — when the optional
**[Fibbers Bridge](https://github.com/Elian0213/fibbers-bridge)** backend is installed.

### Added

- **Native-touch scrub (optional companion).** With Fibbers Bridge installed, a
  horizontal drag on the Apple TV touchpad during playback streams a real 1:1 touch to
  the TV's own surface (`fibbers_bridge/atv_touch` over the websocket), so it scrubs the
  app's _own_ timeline continuously — in **any** app, **including Netflix** — exactly like
  sliding on the physical Siri Remote. The transport is feature-detected per gesture and
  chosen automatically: press at the finger point, throttled hold frames as it moves, and
  a release on lift (also on cancel, lost capture, device switch, tab hide, or a mid-drag
  disengage — a press is never left stranded). Coordinates map 1:1 to pyatv's 0–1000 touch
  space. On by default when the bridge is present; opt a device out with
  `touchpad: { native_touch: false }`. Fibbers Bridge is a separate HACS **integration**
  (custom repository for now); the touchpad works unchanged without it.

### Changed

- **A timeline-less slide is now inert instead of faking skips.** The 1.0.5 press-scrub
  (pause + paced left/right presses walking the app's own playhead) turned out to _be_
  Netflix's 10-second skips under a relative-offset overlay, not the continuous scrub it
  looked like. It's removed: without the bridge, a horizontal drag on a timeline-less app
  (Netflix-class) is now **consumed but takes no action** — no accidental 10s skips — while
  apps that report a timeline still **seek-scrub** as before. The faithful continuous scrub
  for timeline-less apps is the native-touch path above.

## [1.0.5] — 2026-09-11

### Fixed

- **Touchpad scrub now works on Netflix (and re-engages while paused).** Scrub only
  engaged with a known `media_position`/`media_duration`, but Netflix runs its own
  tvOS player and reports no timeline — so horizontal slides fell through to nav
  left/right, which Netflix maps to 10-second skips (momentum turned that into skip
  storms). Scrub now picks a transport per gesture: **seek-scrub** (timeline known)
  throttled `media_seek`, re-enterable while paused and continuing from the last
  position; **press-scrub** (Netflix-class apps) pauses first, then paces left/right
  presses so tvOS walks the app's own playhead with thumbnail preview — the overlay
  shows a relative `−30s`/`+1:20` offset and a tap commits and resumes. Playing always
  scrubs now (never nav), paused re-entry never re-pauses, and continuity resets on
  device switch/tab hide/content change.

## [1.0.4] — 2026-09-11

A real Apple-TV-style touchpad for the remote card.

### Added

- **Apple-TV touchpad.** The Apple TV d-pad is now a proper clickpad
  (`dpad: touchpad`, the default for Apple TV devices): drag to move focus with
  velocity-paced steps and flick momentum, tap to select, and press-and-hold select
  to open the tvOS context menu. A finger parked in an edge zone repeats that
  direction, and edge taps click a direction — just like the physical remote. While
  something is playing, sliding left/right **pauses and scrubs the timeline** with an
  on-card preview (like the iPhone Apple TV Remote), instead of skipping. Tune it
  with a `touchpad:` block (`edge_click`, `momentum`, `haptics`, `sensitivity`,
  `scrub`). Every other d-pad mode (`swipe`, `buttons`, `both`, `grid`) is unchanged
  and still selectable, on any platform.

### Changed

- **The remote card was reorganised into focused modules** (a thin element, per-region
  view components, and pure, unit-tested helpers) for maintainability. No behaviour
  change to existing remote configurations.

## [1.0.3] — 2026-09-11

### Fixed

- **Touch swipe froze at the drag threshold.** On touch, the tapped tab holds
  implicit pointer capture (a Pointer Events spec behaviour that mouse input doesn't
  have). The bar stole that capture the moment a drag locked in, and the resulting
  `lostpointercapture` from the tab tripped the bar's own cancel handler — so on
  phones the swipe stalled ~10px in, while mouse drags worked. The bar now leaves
  touch capture with the tab (its events reach the bar regardless) and only captures
  the pointer for mouse drags, so the swipe follows your finger across the whole bar
  on touchscreens too.

## [1.0.2] — 2026-09-11

### Fixed

- **Swipe now works on iOS touch.** The nav bar used `touch-action: pan-y`, which let
  iOS directional-lock a slightly-off-axis drag and cancel it a few pixels in — so the
  swipe worked with a mouse but stalled after ~10px on iPhone. The bar and its tab
  buttons now use `touch-action: none`, so the swipe follows your finger across the
  whole bar. Tapping a tab and keyboard navigation are unchanged.

## [1.0.1] — 2026-09-11

An Instagram-style swipeable bottom nav bar.

### Added

- **Swipe to switch tabs.** Drag horizontally across the bottom nav bar to move between
  tabs. The focus indicator is now a single pill that follows your finger, morphs width
  between tabs, squishes toward a fast throw and springs to rest, rubber-bands at the
  ends, and flicks or snaps to the target on release — on touch, mouse and trackpad. The
  arrow keys step between tabs too.

### Changed

- **Animated nav focus.** The active-tab highlight now glides between tabs instead of
  cutting, tints from the theme accent (light or dark), and honours
  `prefers-reduced-motion`. Tapping a tab and keyboard activation are unchanged.

## [1.0.0] — 2026-09-10

The first stable release. Fibbers cards now follow your Home Assistant theme automatically
(light or dark), the weather card opens a rich detail sheet, the room light picker gets a
cleaner lamp strip, and more cards can be configured from the UI.

### Added

- **Automatic light/dark theming.** Every card reads `hass.themes.darkMode` and switches to a
  legible light palette on a light HA theme, or the dark forest-green palette on a dark one — no
  config. The nav's `theme:` option still themes Home Assistant's own chrome. Because the cards
  now render correctly on any theme, Fibbers no longer looks out of place on a light dashboard.
- **Weather detail sheet.** Tapping a `fibbers-weather` card opens a modal with current
  conditions (feels-like, humidity, wind, pressure, sunrise/sunset), an hourly strip and a
  multi-day forecast.
- **Visual editors** for `fibbers-graph`, `fibbers-media` and `fibbers-weather` — configure them
  from Home Assistant's card UI, not only YAML.

### Changed

- **Room light picker.** The lamp strip below the wheel restacks each tile to icon → name →
  toggle (centred) using the entity's own icon, and is drag-scrollable by mouse (touch already
  panned) with the scrollbar replaced by a soft edge fade. A committed colour is now held
  optimistically a little longer, so a slow round-trip no longer flashes the previous colour back.

### Internal

- **Storybook overhaul.** The 28 cards are grouped into five categories with per-card docs and a
  live light/dark toolbar toggle; the mock Home Assistant applies service calls so the demos are
  interactive, and `bun run storybook` opens the browser on 6007 automatically.

## [0.12.0] — 2026-09-10

Group lamps by dragging them together in the room light picker — plus a Storybook 10
test-tooling overhaul and a slimmer, HACS-shaped README.

### Added

- **Drag lamps together to group them.** In the room light picker — opened from a room or
  light-group tile, or from any `light` when the nav's `more_info: true` — the wheel now carries
  the hue ring and a white centre in one control. Dragging one lamp's marker onto another snaps
  them to the same colour, so the cluster moves as one. The lamp tiles below hold a stable order
  and ring the focused colour-cluster in place, instead of reflowing when you tap a lamp.

### Changed

- **Docs consolidated.** `docs/philips-tv.md` and `docs/remote-commands.md` are merged into one
  `docs/remote.md`; the README is rewritten to the standard HACS-plugin shape, with the full card
  gallery in `docs/GALLERY.md` and every screenshot refreshed from Storybook. The standalone
  browser harnesses moved from `docs/` to `test/fixtures/`.

### Internal

- **Storybook 8 → 10, and story tests on Vitest.** The jest `@storybook/test-runner` is unfixable
  on Node 20/22 under Storybook 10 (upstream storybook#36116) and is deprecated, so every story now
  runs through `@storybook/addon-vitest` — a Vitest browser render test plus an axe a11y pass that
  fails the run on violations. The `light-detail` card is split into a controller, pure helpers and
  view functions (`light-detail-{wheel,math,lamps,views}.ts`), each unit-tested.

## [0.11.0] — 2026-09-07

One alarm card: the whole wake-up at a glance, and the settings you actually change
one tap away.

### Added

- **`fibbers-alarm` — the wake-up alarm as a single tile.** The time, the day mode, when
  the light starts and how long it fades to what brightness, whether the radio comes on
  and at which station and volume, the last run's status, and a master on/off toggle in
  the corner — all on one card. Tapping it anywhere but the toggle opens a bottom sheet in
  the same chrome as the room light picker, holding the settings that move week to week:
  the alarm time (an inline ± stepper), the days, radio on/off, station and volume. A
  "Volledige configuratie" row at the bottom of the sheet hands off to the full Wekker page
  for the fade, the end brightness, the lamp list, the automations and the test buttons.
  The card flags the two ways an alarm silently fails: no reachable wake lamp, and a `FOUT`
  status from the light automation.
- **Wake lights by label.** `lights_label:` resolves the card's lamp set from an HA label,
  the same way `automation.wekker_licht` picks its targets, so the card cannot drift from
  the automation when a lamp is added (degrades gracefully where the registry labels aren't
  exposed).
- **Station logos in the sheet.** The wake-radio picker fetches each station's logo from the
  radio-browser directory (best-effort, https-only, cached), falling back to a radio-wave
  icon where a station has no reliable logo — so a strict-CSP dashboard just sees icons.

### Changed

- **The browser/OS back button closes an open Fibbers modal.** Every ad-hoc modal (the
  room light picker, the more-info replacements for media/climate/sensor, and the new alarm
  sheet) now backs a history entry, so a hardware back press or edge-swipe closes it instead
  of leaving the view — matching the hash-routed sheets. One shared mechanism in the sheet
  layer, not per-card.

### Internal

- Volume and every other slider in the new card ride the 0.10.0 `setupSlider` /
  `pointerDrag` primitives, and read their bounds and step from the `input_number` entity
  instead of assuming 0–100. The next-occurrence and step-snapping logic are pure and
  unit-tested.

## [0.10.0] — 2026-09-07

Touch UX overhaul — sliders and the colour wheel finally feel right under a finger —
plus a simpler light-group tile and hover/cursor affordances everywhere.

### Changed

- **The light-group tile is one clean control now.** The expand arrow and the nested
  member rows are gone; in their place a power toggle sits top-right (any member on →
  all off, all off → all on) and tapping anywhere else on the tile opens the
  multi-lamp room picker. **Breaking:** the `expanded` and `show_scenes` config keys
  are retired — they're silently ignored, nothing errors.
- **Sliders drag relatively and no longer teleport.** Grabbing a slider adjusts the
  value from where it was (like the HA mobile sliders) instead of jumping to the
  finger after 4px; a deliberate stationary tap still sets that exact position. The
  tracks also switched from `touch-action: pan-y` to `none`, so a slightly-vertical
  finger drag stays a drag instead of being cancelled for page scrolling — the
  trade-off is that a page scroll can no longer *start* on a slider.
- **The colour wheel tracks one finger, robustly.** Drag bookkeeping moved onto a
  shared pointer primitive that tracks the gesture by pointerId — a second finger or
  palm touch is ignored, a re-render mid-drag can't kill the gesture, and the
  post-release `lostpointercapture` no longer cancels anything. The remote's volume
  scrub strip and swipe d-pad got the same `touch-action` fix (a swipe on the d-pad
  used to scroll the page).
- **Every clickable now shows it:** pointer cursor plus a hover effect (background
  tint, brightness lift, or text lift, per control) across all cards, via one shared
  `pressable` recipe. Hover styles only apply on hover-capable devices — nothing
  sticks after a tap on touch screens.

### Internal

- One `pointerDrag` primitive under every drag gesture; `setupSlider()` bundles the
  hold + debounce + drag + keyboard wiring every slider card used to copy-paste;
  shared `brightnessPct()` / `setLightBrightness()` replace four inline copies each.
  New unit tests cover the drag state machine and the service helpers.

## [0.9.0] — 2026-09-05

The codebase is TypeScript now — same cards, same look, far easier to work on. Plus a
cleaner room detail with a whole-room brightness bar.

### Added

- **A room header bar in the light detail.** The room picker opens on a slim top bar: a
  back button beside one brightness slider that drives every lamp in the room at once
  (it shows the average of the lamps that report a brightness, like the group card),
  with a subtle hairline under it.

### Changed

- **The whole source is TypeScript** — Lit decorators, typed Home Assistant contracts and
  per-card config interfaces, built with Vite instead of Bun's bundler and linted with the
  Airbnb style guide plus type-checked rules. Behaviour and rendering are unchanged; the
  bundle actually shrank (455 → ~368 KB).
- **A small design system now backs the cards.** The card surface, icon boxes, section
  labels and the "not available" notice are shared building blocks instead of copy-pasted
  class strings, and the big cards' render methods are split into small named sections.
  The remote's page of real CSS moved out of the component into its own stylesheet.
- **The swatch-circle row is gone from the room picker** — the wheel and the lamp tiles
  carry colour now, so the footer is just the lamps.

## [0.8.7] — 2026-09-05

More room-picker polish: tunable-white lamps, lamp grouping, roomier tiles.

### Added

- **Group lamps by dragging their markers together.** Drag one lamp's marker onto
  another and they merge into a group — one marker with a count badge — and dragging
  it moves every member together (colour lamps share the colour, white lamps the
  nearest warmth). Tap a lamp in the tiles to pop it back out of the group.

### Changed

- **Tunable-white lamps now ride a warm↔cool track** across the centre of the wheel
  (warm on the left, cool on the right) instead of sitting at a meaningless angle —
  colour temperature isn't a hue. Colour lamps keep the full colour wheel; it's still
  one circle for the whole room.
- **The lamp tiles are roomier** so the colour/icon and the on/off toggle no longer
  crowd each other.

## [0.8.6] — 2026-09-05

Philips-Hue-style redesign of the room light picker, plus a proper desktop layout.

### Changed

- **The room light picker is one wheel now.** The Colour/White tabs are gone: a single
  warm-centred wheel is the colour control — colour lamps place by hue and saturation,
  colour-temperature-only lamps place by warmth (kelvin) — and each lamp is a draggable
  round marker carrying its own icon and real colour. The lamp you're editing is ringed
  in the theme accent; drag one marker onto another to snap them to the same colour.
- **Lamp tiles match the reference cards** — each carries the lamp's icon in a coloured
  circle alongside the instant on/off toggle and name; the room header is trimmed so the
  wheel dominates.

### Added

- **A proper desktop layout.** On a wide screen the room light modal widens and lays out
  in two columns — the wheel on the left, brightness + swatches + a wrapped grid of lamp
  tiles on the right. Mobile stays the single-column bottom sheet.

### Fixed

- Review polish on the room picker: you can now separate two lamps that snapped to the
  same colour (focus one in the tiles, then drag its marker); a lamp turning off no longer
  reshuffles the warm markers mid-drag; the wheel is inert when every lamp is off; the lamp
  tiles no longer nest interactive elements; and the two-column layout only engages on a
  genuinely wide screen so small tablets aren't cramped.

## [0.8.5] — 2026-09-04

Room light-picker polish, and a brightness-slider fix.

### Fixed

- **The brightness slider keeps its knob when a lamp is off.** Selecting an off lamp
  in a room (or opening an off light) collapsed the slider to an empty hairline: the
  detail modal treated "off" as "disabled", and a disabled slider drew no fill, knob
  or value at all. Brightness now behaves like the light row — the knob sits at 0%
  and dragging it turns the lamp on (drag to zero turns it off) — and a genuinely
  disabled slider (an unavailable lamp) is dimmed rather than blank. Rooms now also
  open focused on a lamp that is actually on.
- **Each lamp's colour renders faithfully.** Dots and tiles now use the light's real
  `rgb_color`, so a light that advertises a colour mode but reports no colour no
  longer shows a bogus red dot (it's dropped from the wheel and reads neutral in the
  list).

### Changed

- **The room picker is redesigned.** The lamps sit below the picker as equal square
  tiles in a horizontal scroll (colour swatch, an instant on/off toggle, tap to focus
  for colour/temperature), the White tab is now a **radial warm disc** (warm centre →
  cool rim) carrying the same per-lamp dots as the colour wheel, and the lamp you're
  editing is highlighted in the theme accent.

## [0.8.4] — 2026-09-04

Light-experience patch: two slider/keyboard fixes and a Hue-style colour wheel.

### Fixed

- **Escape now closes a Fibbers sheet or the light-detail modal.** The handler
  deferred to any `role="dialog"` in the event path — but the sheet's own panel is
  one, so every Escape was swallowed. It now only defers to a dialog stacked _above_
  the sheet (a real HA overlay). Backdrop-click and × were unaffected.
- **Sliders no longer snap back on release.** The release commit could be skipped by
  the duplicate-value guard while the on-screen hold was already armed, so on a slow
  bulb the hold expired and the slider jumped to the stale value; the release now
  always commits (and re-arms the hold). The colour/brightness sliders in the
  light-detail modal never armed their hold at all — now fixed too.
- **Member sliders no longer "teleport" on an all-off / master change.** A group
  commit now optimistically holds each expanded member row at the target so they
  move with the master instead of lagging then jumping.

### Added

- **A colour wheel in the light-detail modal** for colour lights — a draggable HSV
  disc (hue = angle, saturation = radius) above the hue/saturation sliders, with
  arrow-key control and graceful off/unavailable degradation.
- **Switch between a room's lamps inside the modal.** Opening the light detail from a
  room or light-group shows a tab bar of that room's lamps (Left/Right/Home/End) so
  you can tune each without close/reopen.
- **A visible cue on the light-row name** so it's obvious that tapping it opens the
  full colour/brightness controls.

## [0.8.3] — 2026-09-04

Bug-fix patch for 0.8.2 (one serious), plus a proper Fibbers light dialog.

### Fixed

- **A modal opened on a backgrounded tab could lock the whole dashboard.** The
  sheet/modal set its visible state inside a nested `requestAnimationFrame`, which
  the browser never runs while the page is hidden — leaving an invisible,
  full-viewport layer that swallowed every tap (reload was the only escape, and in
  0.8.2 any light/media/sensor tap could trigger it). The reveal is now synchronous,
  with a `visibilitychange` safety net.
- **`theme: fibbers-global` now stays applied when you leave the dashboard** (into
  Settings or a dialog) for the browser session, instead of being torn down on nav
  unmount. For a permanent, cold-load-safe install across all of HA there's now a
  real theme file — **`themes/fibbers.yaml`** (dark + light) — and the nav option is
  relabelled "(this browser session)" to be honest about its scope.
- **Sliders no longer log an error / half-init on a fast release.** `setPointerCapture`
  is guarded everywhere (it threw an uncaught `NotFoundError` when the pointer was
  already gone).
- **One service call per drag** instead of two — the shared committer flushes on
  release and skips a value identical to one just sent.

### Added

- **`fibbers-light-detail`** — a full single-light control (power, brightness, a
  warm→cool colour-temperature slider, hue + saturation sliders, and quick colour
  swatches), used by the `more_info` light modal so it's no longer a brightness-only
  downgrade. Degrades gracefully when the light is offline.

## [0.8.2] — 2026-09-04

Sliders you can actually hit on a phone, a Fibbers modal in place of Home
Assistant's more-info dialog, and an option to paint all of HA green.

### Added

- **A live value bubble on every slider.** Drag any slider and a tooltip above the
  knob shows the live percentage/value; the knob is bigger (and grows while you
  drag) so it's easier to grab precisely. Every slider also updates the entity
  _live_ as you drag (debounced, no snap-back) — the media seek and volume sliders
  were the last to only commit on release; now they match the rest.
- **`theme: fibbers-global` on `fibbers-nav`** — the Fibbers palette across _all_ of
  Home Assistant (sidebar, header, Settings, dialogs), not just the dashboard.
  `fibbers-global-light` is the light variant. Any other value leaves HA's own theme
  untouched, so it's fully opt-out.
- **`more_info: true` on `fibbers-nav`** — replaces HA's more-info dialog with a
  Fibbers-styled modal for the domains Fibbers renders well: `media_player`,
  `climate`, `light`, and a numeric `sensor` (current value + a 24-hour history graph
  with min/max/change). Every other domain falls through to HA's own (themed) dialog.
  Off by default.

### Changed

- Expanded light-group members are tighter — the member rows no longer stack a 44px
  name row on top of the 44px slider, so a group doesn't leave big gaps between lamps.

## [0.8.1] — 2026-09-04

A touch/a11y patch for 0.8.0's remote and the shared sliders, plus a full
Storybook documentation pass.

### Fixed

- **The volume scrub's keyboard path was unthrottled** — a held arrow key fired one
  relative `volume_up` per OS auto-repeat (~30/s), and with relative steps there's no
  last-write-wins to save you. The scrub's two ends are now real Volume−/Volume+
  buttons (the middle groove is an aria-hidden drag surface): keyboard is native
  button activation, throttled 120ms, and a screen reader announces the buttons
  instead of an inert "volume, group".
- **Sliders no longer eat a vertical page swipe.** The brightness/number/volume
  slider surfaces were `touch-action: none`, so a touch starting on a full-width 44px
  band couldn't scroll the page — up to ~27% of a view's height on a phone. They're
  now `pan-y`: a vertical swipe scrolls, a horizontal drag still works the control.
- **The SVG d-pad wheel flashed a rectangular tap-highlight** on press. The touch
  polish that was nav-bar-only (`-webkit-tap-highlight-color`, `user-select`,
  `touch-action: manipulation`) now applies to every card control.
- **The select dropdown scroll-chained** into the page/sheet behind it once the
  option list hit its end — now `overscroll-behavior: contain`.

### Docs

- Storybook brought up to date: the remote gains full 0.8.x coverage (scrub, controls
  panel, multi-device, speaker, grid, generic), and every card story now covers its
  meaningful states (65 → 150 variants across 26 cards). The remote's full option list
  and the `controls:` panel are documented in the README, Usage, and
  `docs/remote-commands.md`, and the card gallery screenshots are refreshed.

## [0.8.0] — 2026-09-03

`fibbers-remote` gets its below-the-wheel half rebuilt. Everything under the d-pad
was one undifferentiated zone — Back and Home were jammed into the media-transport
strip (so they read as "missing"), and a device that reports no volume level fell
back to a cramped `− VOL +` stepper. The wheel and header are untouched.

### Changed

- **Navigation and transport are now separate groups.** Back / Home / Menu sit in
  their own labelled row directly under the wheel; the transport strip below it holds
  only Previous · Play/Pause · Next. Nav belongs with the d-pad, not with playback —
  and Back/Home are finally unmistakable. Speakers (no d-pad) drop the nav row
  cleanly; Menu still shows only when it's a command distinct from Back.

### Added

- **A slider-shaped volume scrub strip** for devices that don't report a
  `volume_level` (e.g. an Apple TV whose player exposes `volume_up`/`down` but no
  level). Full-width, same height as the real slider: drag to change, tap a side to
  step, hold to repeat, arrow keys to nudge. Honest — it never invents a thumb
  position the device can't give. Fixes the old stepper's missing long-press repeat
  and its dead 38px of empty space. Players that _do_ report a level keep the real
  positional slider.
- **An optional per-device `controls:` panel** in the companion column, for the
  extras a remote can't infer. Each entry is `{ entity, name?, icon?, type? }`,
  rendered by domain: `select`/`input_select` → preset chips (e.g. a TV picture-style
  select), `light`/`number` → a drag slider, `switch`/`input_boolean` → a toggle,
  `button`/`scene` → a press. Reuses the existing slider/chip/hold primitives; unknown
  entities are skipped so a stale id leaves no dead row.

## [0.7.6] — 2026-09-03

A small patch: the last two undebounced sliders, two timing defects in 0.7.5's
shared style injector, and one shared drag gesture instead of four copies.

### Fixed

- **The light-row and remote-volume sliders were still undebounced on the keyboard
  path** — holding an arrow key fired ~30 `light.turn_on` / `volume_set` calls a
  second (this is what made the lights feel laggy). Both now match the other
  sliders: the display advances immediately, the write is debounced 150ms, and a
  pending write is dropped on unmount — and, on the remote, on a device switch, so
  a volume meant for device A can't land on device B.
- **Drag behaviour unified**: all four value sliders now live-track during a drag
  (~4px slop, then debounced writes as you move, final value wins on release) —
  previously the group master dimmed the room mid-drag while an individual light
  row did nothing until you lifted.
- **The shared style injector could latch onto `document.body` permanently** when a
  dashboard loaded before HA's panel resolver mounted — a whole-document subtree
  observer, exactly the cost the 0.7.5 refactor removed. It now re-targets onto the
  panel as soon as it exists.
- **The sheet scroll lock is retried.** It used to be a one-shot: if `hui-root`
  wasn't resolvable the instant a sheet opened, the background kept scrolling
  behind it for the life of that sheet. It now routes through the shared injector
  and gets the retry/re-render resilience for free.
- The d-pad hub no longer announces "OK" twice to screen readers.

### Internal

- The drag-gesture bookkeeping shared by light-row, light-group, number and the
  remote volume is one `sliderDrag()` helper in `shared/ui.js` (next to
  `SliderHold`) instead of four copies; an implicit `lostpointercapture` after
  `pointerup` is a no-op by construction. `hui-inject`'s unused `repaint` export
  is gone.

## [0.7.5] — 2026-09-03

A redesigned remote, and a long list of functional fixes across the media/remote,
sheets, sliders and the global side-effects.

### Changed

- **The remote is redesigned — flat and Fibbers-native.** The d-pad is one SVG donut
  with four true annular sectors (real arc paths, so the outer edge is the circle and
  the gaps are true radial channels — no clip-path corner-clipping), each sector a
  ≥44px button; a 3×3 grid remains as `dpad: grid`. Everything sits below the wheel in
  use order — switcher, header (with a 44×44 power key), one segmented transport strip
  (no floating circles, no dangling divider), a single volume row that swaps slider ⇄
  −/VOL/+ stepper without changing height, channel, sources. The body is capped at
  320px and centred; on a wide card a 600px container query moves the sources into a
  second column — but only when there are sources, so a speaker stays one column with
  no dead space.

### Fixed

- **Remote volume no longer snaps back on release** — the drag's `onCancel` was
  clearing the value it had just set (an implicit `lostpointercapture` fires right
  after `pointerup`).
- **Transport routes to whatever can actually run it.** Each button gates on the
  media_player feature bit (`PLAY`/`PAUSE`/`PREVIOUS_TRACK`/`NEXT_TRACK`) and prefers
  that path, else the remote command — so an Android TV whose player lacks the track
  bits uses `remote.send_command MEDIA_NEXT` instead of a call HA rejects.
- **D-pad keyboard works in `dpad: both`** — Enter on a focused arrow no longer sends
  OK. Source chips (remote + media) gate on `SELECT_SOURCE`, the media group row on
  `GROUPING`, and every fire-and-forget service call now handles its promise.
- **`fibbers-media`'s volume slider** gates on a reported `volume_level`, not just the
  `VOLUME_SET` bit, so a CEC/volume-only player no longer shows a slider parked at 0%.
- **Sheets:** Escape and the focus-trap yield to an HA dialog opened on top (more-info,
  Material dialogs, native `<dialog>`); switching `#a`→`#b` closes `#a` first and keeps
  the real opener; a hash change mid-load can't append `#a`'s cards into `#b`; and focus
  returns to the trigger even when the last sheet unregisters while open.
- **Keyboard slider steps** on `number`/`light-group` are debounced (they fired ~30
  service calls a second on auto-repeat) while still accumulating on screen; a disabled
  slider no longer announces a value to screen readers.
- **Icons survive a failed fetch** — a dropped `icons.full.json` request now retries and
  reports that the set couldn't be *loaded* (not that your icon name is wrong), instead
  of turning every non-core icon into a permanent question mark. The fetch URL is
  overridable via `window.FIBBERS_ICONS_URL`.
- **Globals & teardown:** the nav-stack route listeners run only while a nav bar or
  back card is mounted (loading the resource can no longer push Settings onto the back
  stack); the nav bar disconnects its ResizeObserver and resets its scroll state on
  detach; external `url` actions open with `noopener,noreferrer`.

### Internal

- The three hui-root style injectors (hide-tabs, view-reserve, theme) now share one
  observer + debounce via `core/hui-inject.js` instead of running three each. Tab
  hiding covers older HA tab strips (`ha-tabs`/`paper-tabs`/`sl-tab-group`) with a
  diagnostic when nothing matched.

## [0.7.4] — 2026-09-02

One remote for every device, honest touch targets, and a bundle a fraction of the
size.

### Added

- **`fibbers-remote` holds many devices.** Give it a `devices:` list and it draws a
  segmented switcher (a real tablist, with a live on/off dot per device) instead of
  one card per TV. A speaker with only a `media_player:` (no remote entity) is a
  valid device — it shows transport + volume and no d-pad. `remember:` keeps the
  last device per browser; `auto_select: playing` jumps to whatever's playing on
  mount. A single-`entity:` config from 0.7.x is unchanged (no switcher).
- **A volume slider wherever the device reports a level.** One row shape across all
  devices so the card doesn't jump on switch: a draggable slider when the player
  reports `volume_level` (mute only when `VOLUME_MUTE` is supported), otherwise
  − / + for step-only players.
- **`dpad: grid`** — a 3×3 d-pad option alongside the circle/swipe surface.

### Fixed

- **The d-pad no longer paints outside the card.** It was sized with `min(72vw,…)`
  — the viewport, not the card — so on a wide screen it overflowed a narrow cell by
  ~61px. Layout is now container-relative and, on a wide card, container-queries
  into a tidy two-column arrangement.
- **Touch targets are a real 44px.** Tailwind's `h-11`/`h-12` are rem-based and
  render 38.5/42px on a 14px root; a single `--fib-hit: 44px` knob now sizes the
  sliders and remote buttons in absolute px. Wrapping chip rows got a wider vertical
  gap so their 44px hit boxes stop overlapping the row below.
- **The nav bar is a navigation landmark, not a fake tablist** — its buttons
  navigate away, so `role=tablist`/`tab`/`aria-selected` were wrong; plain buttons
  with `aria-current=page` remain.
- The remote's volume hold now releases when the player drops out mid-drag; the
  `SliderHold` controller is reused across `setConfig` in every card (it was leaking
  one per editor keystroke); `fibbers-number`'s hold tolerance scales to the
  entity's range.

### Changed

- **Bundle: 2.27MB → ~0.37MB.** The 1325-icon Solar set was 91% of it and loaded
  eagerly; now only the icons the code uses ship in the bundle, and the full set is
  fetched once on demand from a sibling `icons.full.json`. Any YAML config can still
  name any Solar icon.

## [0.7.3] — 2026-09-02

A full audit pass against a live HA 2026.8 install — bigger touch targets, real
more-info from sheets, a working Apple-TV power button, and a long tail of
correctness fixes.

### Fixed

- **Sliders are far easier to hit.** The brightness / number / volume tracks now
  carry a full 44px-tall transparent hit area around the 6px painted bar, and the
  sub-44px controls (chips, day chips, light-row icon, chevrons, media prev/next,
  remote mute/power, number ±, sheet close) get a shared `.fib-hit` expander.
- **More-info opens from sheets and the nav bar.** Those render into
  `document.body` (a sibling of `<home-assistant>`), so a bubbling `hass-more-info`
  never reached HA's listener — it's now dispatched at `<home-assistant>` directly.
  The sheet scroll-lock moved off `<body>` onto hui-root's `#view`, so HA's own
  dialogs lay out correctly over an open sheet.
- **Apple-TV (and other) power works.** The remote power button now calls the
  remote entity's real `turn_on`/`turn_off`/`toggle` from its own state instead of
  sending a bogus transport command; the card dims and short-circuits when the
  remote is unavailable, resets its derived platform on reconfigure, and renders
  Back/Menu once when aliased.
- **Weather forecast returns.** `fibbers-weather` subscribes to
  `weather/subscribe_forecast` (the `forecast` attribute was removed in HA 2024.4)
  and unsubscribes on disconnect.
- **Sparklines don't flash "no history".** `fibbers-graph` / `fibbers-sysmon` show a
  skeleton until a fetch actually settles, retry fast on a cold miss, expire the
  cache so a wall tablet isn't frozen at page-load, and discard stale responses.
- **Media controls match the player.** Transport, seek and volume are gated on the
  player's `supported_features`, so a CEC TV with no volume no longer shows a dead
  slider; the now-playing title falls back through `app_name`/`source`.
- **A shadowed `t` no longer breaks a stale-backup alert.** `alert.js` reused the
  i18n helper's name for a timestamp; ESLint `no-shadow` now guards against it.
- **Slider commit lifecycle.** A failed service call clears the optimistic hold
  instead of freezing on it; a tap no longer streams a value on press; on/off-only
  lights render a toggle; the group average ignores brightness-less members.
- Empty nav/sheet grid rows collapse; `clamp` no longer yields `NaN`; scheduler /
  datetime parse `HH:MM` strictly; climate handles heat_cool and unavailability;
  entity-picture URLs are escaped; entities sort by locale and localise their
  secondary text; plus a batch of smaller correctness fixes across the cards and
  the nav/theme/tabs/view-reserve infrastructure.

### Changed

- **Quieter bundle.** The build compiles Lit in production mode
  (`--conditions=production`), dropping its dev-mode warnings and asserts. Output
  stays an unminified single IIFE so the committed bundle reproduces byte-for-byte
  in CI regardless of the bundler's minifier version.
- Global listeners in the theme / tab-hiding / view-reserve modules bind only while
  their feature is active, so a default dashboard does no per-navigation work.

## [0.7.2] — 2026-09-02

Two real bugs, sliders and the remote.

### Fixed

- **Sliders no longer snap back on release.** Releasing a slider showed the
  entity's *old* value for one round trip (drag a lamp to 70% → 70 → 5 → 70;
  worst on a media seek bar). A shared `SliderHold` controller now holds the
  committed value on screen until the entity catches up (within a tolerance) or a
  timeout, clearing if it goes unavailable. Fixed once for `fibbers-light-row`,
  `fibbers-light-group`, `fibbers-number`, `fibbers-media` (volume **and** seek)
  and the remote volume.
- **`fibbers-remote` now sends the right commands.** It shipped Android-TV command
  names (`DPAD_UP`, `HOME`, …) for every device, so the Apple TV remote was
  entirely non-functional (pyatv rejects them) and Philips silently no-op'd.
  Commands are now per-platform and **derived from the entity's integration**
  (`apple_tv` → pyatv lowercase, `philips_js` → `Cursor*`/`Standby`, Android TV →
  `DPAD_*`); `device:`/`commands:` override. Unsupported buttons aren't rendered,
  a rejected command is logged (once, with the platform) and flashes the button.
- **`sliderTrack` no longer commits on a cancelled gesture.** `pointercancel` fell
  through to `onUp`; it now aborts, and `lostpointercapture` (real on mobile) is
  handled the same.

### Changed

- **The remote is usable now.** Responsive d-pad (`min(72vw, 260px)`), every
  control ≥44px (power was 36px), a bigger OK, an optional swipe surface for the
  Siri remote (`dpad: swipe | buttons | both`), and bounded long-press repeat
  (~3/s, capped, stops on cancel/lost-capture/tab-hide) instead of ~7/s unbounded.
- `docs/remote-commands.md` documents the per-device command families and how to
  self-diagnose a new platform.

## [0.7.1] — 2026-09-01

Small follow-up to 0.7.0.

### Added

- **Source drawer** on `fibbers-remote` and `fibbers-media`: the cards show the
  collapsed row (the remote's `favourites`, or the first 8 for media) plus a
  drawer toggle — reusing `fibbers-scene`'s "All {n}" / "Less" wording — that
  reveals the full `source_list`, so every app is reachable without editing YAML.
  The active source is highlighted in both, and the drawer is keyboard-operable
  (arrows between chips, Escape to close). `fibbers-media` gains `sources: auto`.

### Fixed

- **Accessibility stragglers.** The last mouse-only tap targets — `fibbers-light-row`'s
  name/value area and `fibbers-alert`'s finding rows — are now real controls
  (`role="button"`, `tabindex`, Enter/Space, an aria-label naming what they open).
  `fib-icon` glyphs are `pointer-events: none`, so hit-testing sees one target per
  control instead of a stack of SVG paths.

### Known

- The `hacs/default` submission PR (and the repo topic fix: drop `hacs-integration`,
  add `lovelace` + `custom-cards`) is still the maintainer's to file — see
  `docs/HACS_SUBMISSION.md`.

## [0.7.0] — 2026-09-01

Accessibility, and the two media cards.

### Added

- **Accessibility.** The whole set is now keyboard-operable and screen-reader
  legible:
  - Sliders (light-row/light-group brightness, number, media & remote volume) are
    real `role="slider"` widgets with `aria-valuenow`/`aria-valuetext` and
    arrow / Home / End / PageUp-Down keys.
  - `role="button"` rows/tiles get `tabindex` + Enter/Space; icon-only controls
    get an `aria-label`; a shared accent `:focus-visible` ring reads on both
    palettes.
  - `fibbers-nav` is a tablist (`role="tab"`, `aria-selected`, roving arrow
    keys); `fibbers-sheet` is a dialog that moves focus in, traps it, and returns
    it to the opener on close.
  - `prefers-reduced-motion` is honoured across the cards, nav and sheet.
  - New `docs/accessibility.md`.
- **`fibbers-remote` rewrite.** A round d-pad (≥44px targets) with a centre OK; an
  optional `media_player:` drives a now-playing header, a `select_source` grid
  (`sources: auto` from `source_list`, `favourites:` to pin) and a volume slider
  with mute; channel/volume have press-and-hold repeat; transport is split from
  navigation; `device:` (philips|appletv|generic) distinguishes two remotes.
- **`fibbers-media`**: a drift-corrected seek bar (`media_position` +
  `media_position_updated_at`, live tick) with elapsed/remaining and `media_seek`;
  speaker grouping via `group:` (join/unjoin); a `favourites:` grid
  (`play_media`); a content-derived compact icon (a TV playing Netflix no longer
  shows a music note); an accent play/pause button in compact.
- README **TV** and **Muziek** worked example views (two-column).

### Fixed

- Two Dutch strings that escaped 0.6.0's i18n — `fibbers-scene`'s drawer
  ("Minder" / "Alle N scènes") and the sheet's close/error labels. `check-i18n`
  now also scans the body-portal modules so they can't regress.

### Known

- `fibbers-remote` sources/volume and `fibbers-media` seek/grouping/`play_media`
  need a real device to verify. The `hacs/default` submission PR (and the repo
  topic fix) are still open — see `docs/HACS_SUBMISSION.md`.

## [0.6.0] — 2026-09-01

"Installs clean, works for strangers" — the release that makes Fibbers safe to hand to someone who
isn't the author, on any language and theme.

### Added

- **Internationalisation.** Every on-screen string now flows through a tiny `t()` layer
  (`src/i18n.js`) with per-card English (`en.json`) and Dutch (`nl.json`) catalogs — **English is
  the default**, Dutch is a translation. Language resolves from `hass.locale.language` (with
  base-language then English fallback); numbers and dates follow the user's locale. Optional per-card
  `language:` override. A build guard (`check-i18n`) fails on a hard-coded Dutch string.
- **Opt-in theming.** A `theme:` option on `fibbers-nav` (`fibbers` | `fibbers-light` | `auto` |
  `none`, default `none`) applies the dark palette or a new, contrast-checked **light** palette,
  scoped to that dashboard's `hui-root` and removed when you leave. `auto` follows
  `prefers-color-scheme`.
- **Zero-config sizing.** Every card implements `getGridOptions()` (content cards size to
  `rows: "auto"`), so a Sections view lays out bare cards with no hand-written `grid_options`.
- **Card-picker previews.** All 26 cards register `preview: true` with a `documentationURL`, and
  `getStubConfig(hass, entities, entitiesFallback)` derives a real entity from the user's system
  instead of a hard-coded id.
- **Visual editors.** `nav`, `room`, `light-group`, `light-row`, `stat`, `toggle`, `number`,
  `select`, `datetime` and `section` open an `ha-form` editor in the picker (shared `src/editor.js`,
  byte-identical round-trip); the rest stay YAML-only.
- **`extra_bottom`** on `fibbers-nav` — breathing room added on top of the *measured* bar height
  (`reserve` remains the absolute override).

### Changed

- **Installing Fibbers no longer restyles Home Assistant.** The load-time global theme injector is
  off by default (still callable via `window.FIBBERS.injectGlobalCss()`; `FIBBERS_DISABLE_GLOBAL_CSS`
  still honoured). Cards carry their own palette, so they look right with zero global effect.
- **The nav bar reserves its space on the view, not via an in-flow spacer.** On a multi-column
  Sections view the last card is no longer hidden behind the bar, and the `column_span` workaround
  is unnecessary.

### Fixed

- **`fibbers-stat`** rendered a `device_class: timestamp` as an overflowing absolute date; it now
  shows relative time (`<ha-relative-time>`), with `absolute_time: true` to opt out.

### Tooling

- `bun run check` gains the `check-i18n` guard; ESLint resolves the `.json` translation imports.

## [0.5.0] — 2026-09-01

### Added

- **`fibbers-light-group`** — a master light control that reads as heavier than a lamp row: a card
  surface with a room icon and a taller master slider (`brightness_pct` on the group, debounced,
  absolute), that expands to show its members as nested `fibbers-light-row`s. Mixed brightness shows
  the average with a striped fill; a partially-offline group stays usable (`3 van 4 aan · 1 offline`);
  members can be given explicitly or derived from the group (stale ids with no state are skipped).
  Works without a group helper via `entities:`.
- **`fibbers-nav`** is now sidebar-aware on desktop: it insets its start edge past Home Assistant's
  docked sidebar (so the leftmost tab is no longer hidden behind it) and follows the sidebar as it
  expands / collapses. It stays full-width on narrow (modal-drawer) layouts and when the sidebar is
  hidden. Opt out with `respect_sidebar: false`.

## [0.4.0] — 2026-09-01

### Added

- **`fibbers-number`** — a drag slider (or −/+ stepper) for `input_number`/`number`, respecting
  min/max/step, with debounced writes (dragging no longer fires a call per pixel).
- **`fibbers-select`** — an option picker for `input_select`/`select`: a chip row for a few
  options, a self-styled dropdown for many. Never falls through to `ha-select`.
- **`fibbers-toggle`** — a switch row for `input_boolean`/`switch`/`automation` using the shared
  pill switch (now lifted out of `fibbers-scheduler`); optional secondary line and `confirm`.
- **`fibbers-datetime`** — a big legible `input_datetime` value (time/date/both); tap opens
  more-info to edit.
- **`fibbers-greeting`** — a Dutch time-of-day header with a lights / presence / sensor subline,
  replacing a 15-line Jinja `markdown` card. Light groups are expanded to their members (a group
  is not counted as one bulb) and offline lights are counted separately.

That brings the set to **25 cards**.

### Fixed

- **`fibbers-stat` / `fibbers-sysmon`** printed raw internal state for non-numeric entities
  (`binary_sensor` → `off`, timestamps → an ISO string, `NaN`). Non-numeric states now go through
  Home Assistant's own `formatEntityState`; the numeric decimals/unit path is unchanged.
- **`fibbers-alert`** `exclude_pattern` matched only `entity_id`, case-sensitively — so a natural
  `iPhone` never matched a lowercase id. It is now compiled once (case-insensitive) and tested
  against `entity_id` **and** friendly name; `unavailable_lights` gained the same option.
- **`fibbers-graph` / `fibbers-sysmon`** cached the "fetched" flag before the request resolved, so
  one empty cold-load response disabled the sparkline for the card's whole lifetime. The flag is
  now set only after rows arrive, with an 8-second backoff.
- **Nav** — the active-tab highlight is capped to content width, so it no longer becomes a ~290px
  slab in a wide flex cell on desktop.

### Internal / tooling

- Added **ESLint** (flat config: `@eslint/js` + a curated set of Airbnb best-practices + import
  ordering + kebab-case filenames + `eslint-plugin-lit`/`-wc`; Prettier owns formatting).
  `bun run check` and CI now run it.
- DRY: the drag slider (light-row / number / media) shares `sliderTrack` + `pctFromX`; the graph +
  sysmon history fetch shares `fetchHistory`; five inlined `unavailable` checks now use `isUnavail`.
- CI runs the full `bun run check` (restores the icon guard, adds lint); the release workflow now
  fires on bare `0.x.0` tags too; build-input deps pinned for deterministic regeneration.

### Known

- The bundle ships the full Solar bold-duotone set (~2.2 MB, ~½ MB gzipped) — a deliberate 0.3.0
  choice for offline/ingress robustness. A future subset+opt-in build could shrink it; not planned
  yet.

## [0.3.0] — 2026-09-01

### Fixed

- **Icons no longer go blank on HACS installs.** Fibbers now bundles the **entire Solar Bold
  Duotone style** (~1,325 icons) instead of a hand-curated ~57-icon subset, so any
  `solar:<name>-bold-duotone` referenced in a dashboard renders out of the box — no rebuild
  needed. Previously only the icons the maintainer had baked in shipped, so any other Solar name
  rendered as an empty glyph (invisible on desktop, a missing icon on the phone/app). Adds ~½ MB
  gzipped to the bundle — a one-time, per-version cached download; still one file, still no
  external network.
- **`fibbers-entities`** no longer crashes on an invalid `entity_id` regex — the pattern is now
  compiled and validated once in `setConfig` (a clear config error) instead of being rebuilt for
  every entity on every render.
- Fixed a leaked `orientationchange` listener that accumulated on repeated dashboard mounts, and
  guarded `fibbers-scheduler`'s service calls against a missing `hass`.

### Changed

- Retired `scripts/icon-map.json`: `gen-icons` now emits the whole bold-duotone style from
  `@iconify-json/solar`, so coverage is no longer curated by hand. `<fib-icon>`'s warn +
  placeholder and the `bun run check` guard now catch only non-duotone styles (`-linear`, …) or
  typos.

## [0.2.0] — 2026-09-01

Rebuilt on a real component framework and rounded out the card set.

### Cards

- **`fibbers-media`** — a `media_player` card: now-playing (art/title/artist), transport
  (prev / play-pause / next), a drag volume slider, favourite `sources` chips, and a compact
  "Nu bezig" variant.
- **`fibbers-sysmon`** — host/Pi telemetry tiles (cpu / temp / disk / ram / …) with an optional
  history sparkline.
- **`fibbers-climate`** — a thermostat: current temp + hvac action, setpoint −/+
  (`climate.set_temperature`), and hvac-mode chips.
- **`fibbers-scheduler`** — a wake/alarm control over `input_datetime` / `input_boolean` /
  `input_number` helpers: time, enable toggle, fade window, weekday chips.
- **`fibbers-remote`** — a universal remote: power, D-pad, back/home/menu and volume/playback
  via `remote.send_command`.

That brings the set to **20 cards**, all sharing one Tailwind design-token set.

### Changed

- **Migrated the whole plugin to Lit + Tailwind CSS v4.** Every card is a `LitElement`; styling
  comes from one shared adopted `CSSStyleSheet` per shadow root (compiled from
  `styles/tailwind.css`, with Tailwind v4's `@property` rules hoisted to the document so
  shadow-DOM `box-shadow` works). The bundle now depends on `lit` at runtime — the previous
  "vanilla / zero runtime dependencies" claim no longer applies.
- README rewritten for the 20-card set and the real Lit/Tailwind build pipeline; new
  card-gallery hero screenshot.

### Fixed

- **`fibbers-room`** — the long-press timer is now cleared on disconnect, so a pending hold can
  no longer open more-info on an unmounted tile.
- **`fibbers-graph`** — colours survive Tailwind's purge: the stroke class is now a static
  full-string map, so `text-blue` (and the other accents) render instead of being stripped.
- **`fib-icon`** — an un-bundled `solar:` name no longer renders as a silent blank (HA has no
  `solar` iconset): it now warns once and draws a placeholder glyph. A new build guard fails
  `bun run check` if `src/` or the stories reference an un-baked `solar:` name.

## [0.1.0] — 2026-08-31

First public release.

### Cards

- **`fibbers-nav`** — a bottom navigation bar genuinely pinned to the viewport (renders into
  `document.body` to escape Lovelace's scrolling content box), with a singleton + reference
  counting so tabs never stack duplicates. Options: `hide_ha_tabs` (drop `kiosk-mode`),
  `offset_bottom`, `auto_hide`, per-tab notification `badge`.
- **`fibbers-back`** — a back control driven by a real navigation stack (`sessionStorage`),
  naming the view you actually came from.
- **`fibbers-sheet`** — a hash-routed modal bottom sheet: drag-to-dismiss, background scroll
  lock + restore, and a centered dialog on ≥640px. Renders child cards via `loadCardHelpers()`.
- **`fibbers-section`** — the uppercase mono section label.
- **`fibbers-room`** — a room tile that computes its own state (`Uit` / `N van M aan` /
  `Offline`), glows green when lit, opens a sheet on tap and more-info on hold.
- **`fibbers-light-row`** — a light row with a brightness slider and a configurable icon
  action button (`icon_tap_action` / `icon_entity`, default: toggle).
- **`fibbers-alert`** — the "Aandacht nodig" card as real checks (`unavailable_lights`,
  `low_battery`, `updates`, `backup_age`) instead of Jinja.
- **`fibbers-chips`** — an action pill row with standard HA action objects and `active_when`.
- **`fibbers-scene`** — scene tiles that highlight the most recently applied scene.

### Theming & icons

- Global CSS injector applies the full dark theme (HA theme vars on `html` with `!important`),
  so even more-info dialogs match — no separate theme repo, no `card-mod` needed.
- **Soft forest-green** brand accent; amber retained only for warnings.
- **Solar Bold Duotone** icons, inlined at build time (no runtime network) via `<fib-icon>`,
  with a transparent fallback to HA's own `ha-icon` for any `mdi:` / `hass:` icon.

### Engineering

- Vanilla web components, **zero runtime dependencies**; `src/` bundled to a single IIFE
  `dist/fibbers.js` by `bun build` (no transpile, no minify).
- Standalone browser harnesses (`docs/preview.html`, `docs/fixture.html`,
  `docs/hatabs-fixture.html`) with scripted in-page assertions — no Home Assistant required.
