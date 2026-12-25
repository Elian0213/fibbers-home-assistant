# Finance

Four pages, **Today**, **Plan**, **Past** and **Accounts**, with the household's
money from [fibbers-bridge](https://github.com/Elian0213/fibbers-bridge) 0.14; what is set
aside for fixed costs needs 0.15.
The [README](../README.md#finance) has the YAML of each page.

A page shows numbers: short titles, amounts and bars. Every amount, day, bill and
category opens a window with the full detail. Pages show whole euros, windows
cents. Every figure comes from the bridge; the cards add up nothing themselves.

The bank books a card payment a day or more after it was made. A payment
counts on the day it was made, and today's card payments show up tomorrow. What they come to
is known from the balance before that.

## Setup

1. Install fibbers-bridge under **Settings → Marketplace → Add from link**, or before
   Home Assistant 2026.11 in HACS (custom repository, category *Integration*), and
   restart.
2. **Settings → Devices & services → Add integration → Fibbers Bridge → Bank**:
   connect the bank as described in the bridge's README.
3. Set up the household part of the bridge: the payday, the category rules, the
   savings account and a savings goal. It provides `sensor.household_day_budget`,
   `sensor.household_savings` and `sensor.household_money_health`.
4. Add the four views from the [README](../README.md#finance).

Some commands are admin only: payments by date, a category change, the what-if, the
questions and reading the bank now. Another user sees that an admin is needed;
everything else works.

## The cards

Every card fills the section it is in and has a loading, an empty and an error
state. The cards of the household sensors take `entity` to read another one.

**`fibbers-finance-title`** is the heading of a page, with one short fact beside it:
the date, the days to the goal, or when the bank was last read. `page`: `today`,
`plan`, `past` or `accounts`.

### Today

| Card | Shows | Opens |
| --- | --- | --- |
| `fibbers-today` | A ring with what is left of today's budget and what is paid but not booked yet, or else up to which day the payments are in, the days to payday, and another salary expected before it. Amber under 60% of a usual day, red when over. | Why this amount; Calculate a spend; "Check the salary" its `tap_action` |
| `fibbers-insights` | How far the spending since payday is over or under the plan, the days that kept to it, what goes well and what to watch | The window behind each line; the questions open its `tap_action` |
| `fibbers-week` | The budget of the next seven days against a usual day (a day above three usual ones is cut off, with a break), with the income, bills, savings and holidays on each. The arrows, or a swipe on a phone, go back seven days at a time to what was spent, next to the plan per day of that pay period: green within it, red over it, grey when no plan was kept, striped while the bank isn't done with the day. | What a day holds; of a past day its payments |
| `fibbers-money-flow` | What is available until payday, in fixed costs, savings and free to spend | The fixed costs, the amount to save, why this amount |
| `fibbers-goal` | What is saved and the goal. With `variant: full`, where the pace since payday ends and what a day may cost at most. | Savings in and out; with `variant: compact` its `tap_action` |

`fibbers-goal` with `variant: home` is a tile for another dashboard, such as the
[home pages](setup.md): the goal under a name of your own, what is saved, the goal and a bar, and
under it what is left of today's budget.

```yaml
type: custom:fibbers-goal
variant: home
name: Our house
budget: sensor.household_day_budget
today_path: /dashboard-finance/today
plan_path: /dashboard-finance/plan
```

| Key | Default | |
| --- | --- | --- |
| `name` | "Savings goal" | What the goal is called, on the tile and in the title of its window |
| `budget` | | The day budget sensor. Without it there is no "Left today" row |
| `amounts` | `true` | `false`: only the percentage, on the tile and in the window, for a screen that visitors see. "Left today" is left out too |
| `today_path` | | Where "Left today" leads. Without it the row has no arrow |
| `plan_path` | | Where "Open the plan" in the window leads. Without it there is no button |

The tile opens a window: the bar, what is still to go, what this pay period put in, and what comes
next: the next payday, what goes to savings then and what is left today.

`fibbers-next-steps` (two or three steps, the most money at stake first) is not on
the page, but can be added to it.

### Plan

| Card | Shows | Opens |
| --- | --- | --- |
| `fibbers-savings-circle` | The goal as a circle: what is saved, and a slice for each transfer until it is full, with its date. The same transfers as a list, with what is saved after each. | The middle: savings in and out; the next transfer: the amount to save this period |
| `fibbers-move-next` | What to move next: to savings, back from the account set aside for fixed costs, or in amber to an account that can't pay them until payday | |
| `fibbers-day-pace` | What to spend a day, and where the savings end on the goal date with that, as you spend now and as usual. A full circle is the goal, amber is what you'd be short. | |
| `fibbers-plan-links` | | Savings in and out; the fixed costs; what is still coming in |

The view has two columns. `fibbers-move-next` and `fibbers-day-pace` have
`grid_options: { columns: 12 }`, half of it, so they stand beside each other on a wide
screen and below each other on a phone.

These are not on the page, but can be added to it:

| Card | Shows | Opens |
| --- | --- | --- |
| `fibbers-transfer-plan` | Every transfer to savings until the goal date, and what is saved after it | The amount to save this period |
| `fibbers-period-math` | A normal pay period: in, bills, savings, free, and per day next to a usual day | |
| `fibbers-what-if` | Where the savings end for another daily amount, from the pace since payday on, with marks for the goal, the pace and a usual day. `per_day`: amounts of your own, without marks. | |
| `fibbers-bills` | The next five fixed costs. Those that belong together, such as rent in two parts, are one row. | All of them |
| `fibbers-income` | Every salary and allowance still to come | What came in |

### Set aside for fixed costs

A savings account can be set aside for the rent or for all fixed costs, in the bridge: **Fibbers
Bridge → Household → Savings account**. What is in it pays those costs, so moving the money
there doesn't change what a day can cost.

- `fibbers-move-next` says when to move it back, in blue: the money is ready.
- *Why this amount?* has a line for it, also when that comes to 0.
- The fixed costs window says of each cost what is ready for it.

### Past

One pay period, for the whole page: the arrows or a tap on a bar show another one on every card
with the same `group`. Every visit opens on the running one.

| Card | Shows | Opens |
| --- | --- | --- |
| `fibbers-period` | The pay period: its dates, with a year only on the older of two with the same months, what came in, was spent and was saved. What came in has what was paid back in it. | Who it came from; its payments; what was moved to and from savings |
| `fibbers-savings-growth` | The savings after each pay period, with what was added or taken out: six on a phone, twelve on a wide card | |
| `fibbers-category-trend` | Each category, largest first, next to usual and with six pay periods as bars | The category; every pay period in a table; all payments |

| Key | Default | |
| --- | --- | --- |
| `basis` | `period` | `month`: calendar months instead of pay periods |
| `count` | `13` | pay periods asked for, 1–13 |
| `group` | `period` | cards with the same group show the same pay period |

These show calendar months. They are not on the page, but can be added to it. A month picked in
the strip, or with the arrows, moves every one with the same `group`.

| Card | Shows | Opens |
| --- | --- | --- |
| `fibbers-month-strip` | What was spent each month, with an arrow when it was above or below usual | |
| `fibbers-month-summary` | What came in, was spent, was saved and is left | Its payments; what is left as a sum |
| `fibbers-standouts` | The categories above or below usual | The category |
| `fibbers-category-list` | Where the money went, largest first | The category; the month table; the payments |

| Key | Default | |
| --- | --- | --- |
| `basis` | `month` | `period`: pay periods instead of calendar months |
| `count` | `13` | months asked for, 1–13 |
| `group` | `past` | Past cards with the same group show the same month |

### Accounts

`accounts` (on `fibbers-accounts`, `fibbers-transactions` and
`fibbers-bank-status`) names the bank accounts: `[{ name, entity }]` with each
account's balance sensor. Without it the cards take every balance sensor of the
bridge.

| Card | Shows | Opens |
| --- | --- | --- |
| `fibbers-accounts` | The balances and the savings. `savings`: its sensor, or `false`. `variant: compact`: small tiles in one row, or two per row when a name doesn't fit or there are more than four. | The payments of an account; savings in and out |
| `fibbers-money-flow-list` | The payments since payday. `flow`: `in`, `out` or `moved` is one list with its total, `all` (default) has the three totals as buttons. A tap opens a row in place; the search is on `all` and `out`. A move between two accounts is one row. | A payment's category; at the end older payments |
| `fibbers-transactions` | The latest payments, per account or kind, with a search field. On top what is paid but not booked yet, per account. `limit`: rows, 1–25. | A payment's category; all payments |
| `fibbers-questions` | What only you know: whose an account is, whether a payment is a salary or a one-off, and what a shop sells (admin only). `count`: 1–5. `categories: false`, next to `fibbers-money-flow-list`: only asks what a shop sells when the list can't, because none of its payments is from this pay period. | The payments behind a question |
| `fibbers-bank-status` | When each bank was last read, the reads used today, and a button to read it now | |

The view has a section for phones and two for desktops, with a `screen` condition on the section.
On the cards instead it leaves half the page empty just below 900 px, where Home Assistant has
two columns already.

## The windows

From the Past page the windows show the same pay period as the page.

| Window | |
| --- | --- |
| Over or under plan | The plan per day against what was spent since payday, and each day's payments |
| Why this amount | What comes in, what goes out, what yesterday cost, what is left to spend and the days it has to last |
| Calculate a spend | What buying something today does to the rest of the pay period, and how many days of budget it is. Nothing is saved. |
| A day | What comes in and goes out that day |
| Fixed costs | Late, this week, next week and after that; to pay, paid or all |
| Move to savings | How much to save this period, and what that leaves. The bridge keeps the choice until the next pay period. |
| Savings | Where they end at a usual day, at your pace and on plan; every transfer, with what each month put in, took out and kept. It says so when the balance is worked out from your transfers, because the bank isn't read for it: interest is missing until you set the balance again. |
| Left | What a month left on the accounts, as a sum |
| Came in, a category | Who or where, and the last six months |
| Payments | Every payment, with a search field and filters |
| Change a category | For one payment, with the day and time it was made and the day it was booked, or for the shop everywhere |
| Spending by month | One month on a phone, the table of 6 or 13 months or pay periods on a wide screen |

## Queries from your own cards or scripts

The cards call these websocket commands; the same names are admin-only services
(`fibbers_bridge.bank_query`, …) for scripts and automations. The full reference is
in the bridge's `docs/API.md`.

```js
// Groceries per store, previous pay period
await hass.connection.sendMessagePromise({
  type: "fibbers_bridge/bank_query",
  range: { period: -1 },
  categories: ["boodschappen"],
  group_by: ["store"],
});
// → { range: { start, end }, total, count, rows: [{ key: { store }, total, count }] }
```

```yaml
# Spending per week over the last 30 days, without fixed costs
action: fibbers_bridge.bank_query
data:
  range: { days: 30 }
  group_by: [week]
  order: key
  exclude_categories: [wonen, vaste_lasten]
response_variable: weeks
```

`bank_preview` (`spend` or `save`: what an amount would do), `bank_budget` (period,
goal, `per_day` what-ifs), `bank_transactions` (dates, `search`, `category`, `kind`)
and `bank_accounts` are the ones you will want most; `src/cards/money/bank-api.ts` has the types.

## Agreements and expenses by hand

`fibbers-agreements` (caps, counters, a 48-hour waiting list, rules, tasks) and
`fibbers-expense` (a keypad for a cash expense) work without the bridge, from
helpers. Copy [`packages/finance.yaml`](../packages/finance.yaml) into your Home
Assistant `packages/` folder (`homeassistant: packages: !include_dir_named packages`),
restart, and fill in the helpers.

```yaml
type: custom:fibbers-agreements
rows:
  - { type: cap, name: Uitjes, category: uitjes }
  - { type: counter, name: Karaoke-avond 1× per maand, entity: counter.afspraak_per_maand, max: 1 }
  - { type: waitlist, name: Online aankopen wachten 48 uur, entity: input_text.wachtlijst }
  - { type: rule, name: Geen nieuwe kamerplanten, category: eenmalig }
  - { type: task, name: Oude racefiets verkopen, entity: input_boolean.afspraak_taak }
```

| Key | Default |
| --- | --- |
| `plan_entity` | `input_select.financieel_plan`: which set of budgets applies |
| `payday_entity` | `input_datetime.salarisdag` (or an `input_number` 1–31); with the bridge, `sensor.bank_next_payday` wins |
| `today_entity` | none: today's spending is summed from the transactions |
| `categories` | the flexible categories |

Budgets are `input_number.budget_<categorie>_<plan>`, with the plan in lower case and
underscores (`Zoals nu` → `zoals_nu`). Spending is
`sensor.uitgaven_<categorie>_periode`, with a `transactions: [{ date, amount, shop }]`
attribute.
