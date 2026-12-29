# Finance

Four pages, **Today**, **Plan**, **Past** and **Accounts**, with the household's
money from [fibbers-bridge](https://github.com/Elian0213/fibbers-bridge) 0.18.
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

Some commands are admin only: payments by date, a category change, Calculate a spend, the
questions and reading the bank now. Another user sees that an admin is needed;
everything else works.

## The cards

Every card fills the section it is in and has a loading, an empty and an error
state. The cards of the household sensors take `entity` to read another one, and
`fibbers-money-flow` a `savings_entity`.

**`fibbers-title`** with `page: today`, `plan`, `past` or `accounts` is the title of a page, with
one short fact beside it: the date, the days to the goal, or when the bank was last read.

**Mint** is money in, saved on plan and within budget. **White** is an amount or savings. **Orange** is
late, over plan or short. **Gray** is money between your own accounts.

### Today

| Card | Shows | Opens |
| --- | --- | --- |
| `fibbers-today` | A ring with what is left of today's budget, and what is paid but not booked yet, or else up to which day the payments are in; the days to payday, and another salary expected before it. Orange when nothing is left. | Why this amount; Calculate a spend; "Check the salary" its `tap_action` |
| `fibbers-insights` | How far the spending since payday is over or under the plan, the days that kept to it, what goes well and what to watch | The window behind each line; the questions open its `tap_action` |
| `fibbers-week` | The budget of the next seven days against a usual day (a day above three usual ones is cut off, with a break), with the income, bills, savings and holidays on each. The arrows, or a swipe on a phone, go back seven days at a time to what was spent, next to the plan per day of that pay period: green within it, orange over it, gray when no plan was kept, striped while the bank isn't done with the day. | What a day holds; of a past day its payments |
| `fibbers-money-flow` | What is available until payday, in fixed costs, savings and free to spend | The fixed costs, the amount to save, why this amount |
| `fibbers-goal` | What is saved, the goal and what is still to go | Its `tap_action`; without it, savings in and out |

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

The tile opens a window: what is still to go, whether you make it, and the next transfers.

### Plan

| Card | Shows | Opens |
| --- | --- | --- |
| `fibbers-savings-circle` | The goal as a ring of 40 blocks, with what one block is worth under it. Around it the next transfers with their dates, and the same transfers as a list with what is saved after each. Then *Are we on pace?* (below). | The middle: savings in and out. A payday in the list: the amount to save on that payday |
| `fibbers-move-next` | What to move next: to savings, back from the account set aside for fixed costs, or in orange to an account that can't pay them until payday | |
| `fibbers-day-pace` | What to spend a day, and where the savings end on the goal date with that, as you spend now and as usual, each as a ring. Orange is what you'd be short. | |

Under them a `fibbers-list` leads to three windows: `{ window: savings }`, `{ window: bills }` and
`{ window: coming_in }`.

A payday can have an amount of its own: it says "own amount" in the list, and the other paydays share
the rest. Choosing the amount of the plan again takes it away.

The view has two columns. `fibbers-move-next` and `fibbers-day-pace` have
`grid_options: { columns: 12 }`, half of it, so they stand beside each other on a wide
screen and below each other on a phone.

**Are we on pace?** in `fibbers-savings-circle` puts two dates next to each other: when the plan
reaches the goal, and when you reach it if you keep saving as you do now. Under it a bar for each of
the last pay periods, with a dashed line at what the plan needs:

- Mint made it, gray didn't, and orange is a pay period with more taken out than put in.
- The running one is striped until it made it, and isn't in the average.
- It needs two complete pay periods. It isn't there once the goal is
  reached, nor in the last pay period before the goal date.

### Set aside for fixed costs

A savings account can be set aside for the rent or for all fixed costs, in the bridge: **Fibbers
Bridge → Household → Savings account**. What is in it pays those costs, so moving the money
there doesn't change what a day can cost.

- `fibbers-move-next` says when to move it back: the money is ready.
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

### Accounts

`accounts` (on `fibbers-accounts` and `fibbers-bank-status`) names the bank accounts: `[{ name, entity }]` with each
account's balance sensor. Without it the cards take every balance sensor of the
bridge.

| Card | Shows | Opens |
| --- | --- | --- |
| `fibbers-accounts` | A tile for each balance and one for the savings. `savings`: its sensor, or `false`. | The payments of an account; savings in and out |
| `fibbers-money-flow-list` | The payments since payday. `flow`: `in`, `out` or `moved` is one list with its total, `all` (default) has the three totals as buttons. A tap opens a row in place; the search is on `all` and `out`. A move between two accounts is one row. | A payment's category; at the end older payments |
| `fibbers-questions` | What only you know, one question at a time: whose an account is, whether a payment is a salary or a one-off, and what a shop sells (admin only). `count`: up to 5 at a time. `categories: false`, next to `fibbers-money-flow-list`: only asks what a shop sells when the list can't, because none of its payments is from this pay period. | The payments behind a question |
| `fibbers-bank-status` | When each bank was last read, the reads used today, and a button to read it now | |

A `fibbers-list` with `rows: [{ kind: bank }]` says when a bank asks for an approval again: from a week
before the access ends, and when the bank refuses. An admin has a button to the page of Fibbers Bridge in Home
Assistant, where the approval starts. Nothing to approve: it takes no room. Home has the same row.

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
| Fixed costs | What is still to pay, and what is paid. An account set aside for them says what is ready |
| Move to savings | How much to save this period, or on a later payday, and what that leaves. The bridge keeps the choice. |
| Savings | What each month put in, took out and kept; a month opens to its transfers. It says so when the balance is worked out from your transfers, because the bank isn't read for it: interest is missing until you set the balance again. |
| The goal | What is still to go, whether you make it with your usual day, and the next transfers |
| Coming in | The payments still expected before payday |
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
and `bank_accounts` are the ones you will want most; `src/cards/finance/bank-api.ts` has the types.
