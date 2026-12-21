# Finance

A household budget page: the plan you are on, what is left per day until payday,
a savings goal and when it reaches its milestones, the agreements you made, and a quick
way to log a cash expense. Every figure comes from Home Assistant entities — the
cards hold no amounts, names or entity ids of their own.

## Setup

1. Copy [`packages/finance.yaml`](../packages/finance.yaml) into your HA
   `packages/` folder (`homeassistant: packages: !include_dir_named packages`) and
   restart. It creates the helpers, the per-category spending sensors, three
   scripts and the automations.
2. Fill in the helpers in **Settings → Devices & services → Helpers**: income,
   savings, the three goals, the payday, and a budget per category per plan.
3. Provide the bank import (see [Sensor contract](#sensor-contract)), or install
   [fibbers-bridge](#with-fibbers-bridge-bank-mode), which provides it. Point
   `notify.telefoon_1` / `notify.telefoon_2` in the package at your phones.
4. Add the page:

```yaml
type: custom:fibbers-finance
goal_name: Raket naar de maan     # what you are saving for, and its milestones
goal_1_name: Lancering
goal_2_name: Baan om de aarde
goal_3_name: Maanlanding
agreements:                       # shown when you tap a budget category
  uitjes: Hooguit één pretpark per kwartaal.
streak_entity: sensor.boodschappen_reeks
rows:                             # the agreements card; leave out to hide it
  - { type: cap, name: Uitjes, category: uitjes }
  - { type: counter, name: Karaoke-avond 1× per maand, entity: counter.afspraak_per_maand, max: 1 }
  - { type: waitlist, name: Online aankopen wachten 48 uur, entity: input_text.wachtlijst }
  - { type: rule, name: Geen nieuwe kamerplanten, category: eenmalig }
  - { type: task, name: Oude racefiets verkopen, entity: input_boolean.afspraak_taak }
```

Or use the cards one by one: `fibbers-finance-overview`, `fibbers-savings-goal`
(`variant: tile` for the compact dashboard tile), `fibbers-savings-forecast`,
`fibbers-budget`, `fibbers-groceries`, `fibbers-savings-account`,
`fibbers-agreements`, `fibbers-expense`. They all take the same optional entity
overrides, so they can live on different views.

## With fibbers-bridge (bank mode)

[fibbers-bridge](https://github.com/Elian0213/fibbers-bridge) 0.11+ reads your bank
(PSD2, read-only) and provides the `sensor.bank_*` sensors above plus a query API.
It treats every linked bank as one household (transfers between your own accounts
are not spending) and works out three household sensors the cards read:
`sensor.household_day_budget`, `sensor.household_money_health` and
`sensor.household_savings`. With it the pay period starts on the day the salary is
booked instead of a fixed day, and the page gets the bank cards.

### Setup in Home Assistant

1. Install fibbers-bridge from HACS (custom repository, category *Integration*) and
   restart.
2. **Settings → Devices & services → Add integration → Fibbers Bridge → Bank**:
   connect the bank as described in the bridge's README.
3. **Configure** the entry: the payday rule (day, weekend/holiday shift, December
   rule), category rules, the savings account and, in the household options, the
   account roles, income rules and a goal amount and date. Without a goal the
   savings cards say so.
4. Keep `packages/finance.yaml`: the classic cards still read its helpers, and with
   the bridge present its payday automation follows `sensor.bank_next_payday` and
   "vandaag mogelijk" follows `sensor.household_day_budget`. The bridge no longer
   provides `sensor.spaarrekening`; point the savings-account card at
   `sensor.household_savings` (`account_entity`), whose `months` have the same
   `in` / `out`.

The bank API is admin only. For a non-admin user the bank cards show the bridge's
error instead of numbers.

### What the page shows

`type: custom:fibbers-finance` switches layout as soon as the bridge's bank API is
there (`fibbers_bridge.bank_query` exists); without it, nothing changes.

| Column | Cards |
| --- | --- |
| Left | `fibbers-day-budget`, `fibbers-money-health`, `fibbers-expense`, `fibbers-accounts` (last 8 transactions; on a phone at the bottom) |
| Right | `fibbers-savings-target` (full), `fibbers-bank-breakdown` × 3: this period per category against the usual split, groceries per store last period, uncategorised payees |
| Across | `fibbers-bank-periods` (6 periods), `fibbers-savings-forecast`, `fibbers-agreements` (with `rows`) |

Two columns from a card width of 1000px, one below. The page config still feeds
every card.

### A phone view

[`examples/finance-view.yaml`](../examples/finance-view.yaml) is a sections view
built from the cards below instead of the page: the day budget, money health and
the compact savings tile, then income, fixed costs and accounts each folded into a
`fibbers-collapse`. On a desktop it has two columns with the day budget across
both. No sensor carries a list of fixed costs, so the example lists one sensor per
fixed cost through placeholder ids; replace them, and the example balance sensors,
with your own.

### Household cards

These read the household sensors' attributes; there are no websocket calls, and a
card re-renders only when its own sensor changes. Each takes `entity` to read
another sensor. Without bridge 0.11 the card names the sensor it is missing.

**`fibbers-day-budget`** (`sensor.household_day_budget`): what is left today, with
what was spent and how far over in amber when today went over; tomorrow's budget
with why (a normal day, tight, income expected, a holiday); the week from
tomorrow. "View per day" opens the coming week (one line on how the budget is
worked out, then each day with its budget) or the last one (each day against its
budget, the days over in amber, and "€ 400 of € 350 · 3 days over"). Once the card
is wide the three figures sit side by side and the days are seven columns.

**`fibbers-money-health`** (`sensor.household_money_health`): "How are we doing?"
with a verdict pill (good in green, almost good in amber, watch out in red), the
signals behind it as ✓ / ! rows, and up to three pieces of advice under "What could
be better". `title` and `icon` change the heading.

With `money_tiles: true` the day budget also shows three tiles: on the accounts
(the sum of the balance sensors listed in `accounts`; left out without them), still
coming in this period and fixed costs still open. While there is nothing to spend
today and the next income is still ahead, an amber notice says so: "Until Thu 24
Dec: only the essentials. Person A's salary arrives in 3 days."

| Key | Default | |
| --- | --- | --- |
| `money_tiles` | `false` | the three tiles and the notice |
| `accounts` | none | balance sensors to add up for "On the accounts" |

**`fibbers-income`** (`sensor.household_day_budget`, its `incomes`): the incomes of
this pay period. The heading says what came in and what is still to come, with a
bar. Each income has a status tile (✓ received, the days to go while expected, !
late), "Salary Person A" or "Allowance …", the payer when the bridge names one, the
amount ("± € 2.000" while expected) and "received Fri 18 Dec" / "expected Thu 24
Dec". An income counts as received when its last payment falls in the period.
`compact: true` shows the heading row with the summary only.

**`fibbers-fixed-costs`** (`sensor.household_day_budget`, its `fixed_costs`): what
is paid of this period's fixed costs, with a bar, and tabs for still to pay, paid
and all (`filter` picks the first; default still to pay). Each cost shows a dot (a
blue dot when paid, an amber ring while open, and the status in words), whose it
is, when it is expected ("~ 28 Dec", the day of the month on or after the period
start) and the amount. Open costs come first, by that day.

**`fibbers-week-budget`** (`sensor.household_day_budget`): the week from
tomorrow in one glance: its total with the dates, seven day columns (the amount
above, the weekday below; amber on a € 0 day or one the bridge calls tight), the
bridge's explanation line, and "Last week: € 400 of € 350" underneath. `tabs: true`
adds a "This week / Last week" toggle; last week shows each day's spend, the days
over budget in amber.

**`fibbers-savings-history`** (`sensor.household_savings`): the twelve months of
`months` as bars, net per month or money in and out side by side, with the balance
in the heading. Each bar carries its value (3,0k, 580, −580, a muted 0), hidden on
cards under 360px and where a month is too narrow for its labels; `show_values:
false` turns them off. Hovering, focusing or tapping a month shows its full name
with in, out, net and the balance at the end of the month; clicking pins it in the
summary under the legend (the current month until you pick one). Every month is a
button with those figures as its label, and they are in a table for screen readers
too.

**`fibbers-transactions`**: recent transactions per bank account. One tab per
account with its balance, filter chips (All, Expenses, Income, Transfers), a search
on shop, category or amount ("12,50" or "12.5"), and a table/list switch. The
table has the date, description (counterparty or "→ Joint" underneath), category,
type and amount, sorts by date or amount, shows the count and the net of what is
shown in its footer, and scrolls sideways on a narrow card. The list groups the
transactions per day with what was spent that day. It reads `recent_transactions`
from each balance sensor and pages back with the `fibbers_bridge/transactions`
websocket command ("Show older transactions"); without that command it shows the
attribute's transactions.

| Key | Default | |
| --- | --- | --- |
| `accounts` | none | `[{name, entity}]`: one tab per account, `entity` its balance sensor |
| `limit` | `50` | transactions per account (at most 500) |
| `default_view` | `table` | `list`: per day |
| `title` / `icon` | "Transactions" / card | |

The bridge sends each sentence as a key with params; the cards translate the key
(`money.day_budget.*`, `money.health.*` in `src/translations`), format amounts and
dates for the reader, and show an unknown key as itself.

### Bank cards

Every bank card takes `bank` (sensor prefix, default `bank`) and `entry_id` (the
bridge entry; default the first bank). Each card asks the bridge for its own data,
caches it for 30 s per query and refetches when `sensor.household_day_budget` or
`sensor.<bank>_next_payday` changes, i.e. after a bank sync.

**`fibbers-savings-target`**: savings balance against the goal, needed per payday,
where the current pace ends, and a what-if row of daily amounts. From a card width
of 560px also a needed-vs-pace chart. `variant: compact` is the dashboard tile
instead: it reads `sensor.household_savings` (no websocket call) and shows the
balance, "of € 20.000 · 1 July 2027", a bar, and "At this pace € 18.000 · € 2.000
short", amber when it falls short. `variant: explain` reads the same sensor and
shows how that adds up: four tiles (saved now, + paydays × the average per payday,
= expected on the goal date, goal − expected = short), a bar scaled to the goal in
three parts (saved, expected extra, short in amber stripes) with a legend, where the
average comes from (in and out since the first deposit, withdrawals this month) and
what reaching the goal takes ((goal − saved) ÷ paydays, and how much more that is
than now). It uses the sensor's `avg_per_payday`, `total_in`, `total_out` and
`withdrawn_this_month` when the bridge sends them; otherwise the average is
(projected − saved) ÷ paydays left and the totals come from `months`.

| Key | Default | |
| --- | --- | --- |
| `variant` | `full` | `compact`: the tile from the savings sensor; `explain`: how the projection and the shortfall add up |
| `title` / `icon` | "Spaardoel" / target | |
| `goal_amount` / `goal_date` | the bridge's | full only: try another goal without changing the bridge |
| `entity` | `sensor.household_savings` | compact and explain |
| `tap_action` | none | compact and explain: e.g. navigate to a view with the full card |

**`fibbers-bank-breakdown`**: any `bank_query` as a list, bars or a table.

| Key | Default | |
| --- | --- | --- |
| `preset` | none | fills the keys below that the config leaves out |
| `title` | the preset's name | |
| `range` | `period:0` | `period:N` (0 = running, −1 = previous), `days:N`, `months:N`, or `{start, end}` |
| `group_by` | `[category]` | one or two of `day`, `week`, `month`, `period`, `category`, `shop`, `store`, `account`, `kind` |
| `kinds` | `[spend, refund]` | also `own`, `savings`, `salary`, `extra_income` |
| `categories` / `exclude_categories` / `accounts` / `search` | none | filters |
| `limit` | none | rows shown |
| `view` | `list` | `bars`, `table` (two dimensions become a pivot) |
| `compare` | `none` | `previous`: against the previous range up to the same day; `split`: each category against its share of the last 6 periods (with `group_by: category`) |
| `category_action` | `false` | a "Categorie" button on payees still in `overig`; it adds a bridge rule (`bank_add_rule`) |

| Preset | Query |
| --- | --- |
| `deze_periode` | this period per category, without `wonen` / `vaste_lasten` |
| `boodschappen_per_winkel` | groceries per store, this period |
| `top_winkels` | top 12 shops, this period |
| `zonder_categorie` | payees in `overig`, last 3 months, with the category button |
| `dertien_maanden` | months × categories, last 13 months, as a table |
| `laatste_7_dagen` | last 7 days as bars |

In the editor, picking a preset writes its keys into the config so you can adjust
them.

**`fibbers-bank-periods`**: one row per salary period: income, fixed, variable,
per day (red above the daily budget the running period started with) and saved.
`count` 1–13, default 6.

**`fibbers-accounts`**: balances per bank, the radio group that picks the
savings-goal account (`bank_set_savings_account`), and the latest transactions
per day with an account filter. `limit` (default 20), `show_accounts` and
`show_transactions` (both default `true`).

```yaml
type: custom:fibbers-bank-breakdown
preset: boodschappen_per_winkel
range: period:-1
compare: previous
```

```yaml
type: custom:fibbers-bank-breakdown
title: Uit eten per maand
range: months:6
group_by: [month]
categories: [eten_buiten]
view: bars
```

### Queries from your own cards or scripts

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

`bank_budget` (period, goal, `per_day` what-ifs), `bank_periods`
(`count`), `bank_transactions` (`limit`, `account`, `start_date`, `end_date`) and
`bank_accounts` complete the set; `src/cards/money/bank-api.ts` has the types.

## How the numbers work

The maths lives in [`src/cards/money/period.ts`](../src/cards/money/period.ts)
and is unit-tested.

| | |
| --- | --- |
| Pay period | Payday to the day before the next payday (`input_datetime.salarisdag`, default the 25th). A payday past the month's end falls on its last day. With fibbers-bridge, `sensor.bank_next_payday` (`period_start` to its state) wins. |
| Day budget | (flexible budget − flexible spend before today) / days until payday |
| Schedule | budget × (day of period / period length) — the pace marker on every bar |
| Status | **Op schema** up to the schedule, **Krap** up to 10% of the budget above it, **Over budget** past that or past the budget |
| Weekly budget | what is left / days until payday × 7 |
| Vandaag mogelijk | day budget − today's flexible spend, never below 0. At 23:59 the package adds it to `input_number.spaargeld` as a virtual deposit. |
| Over (overview) | income − every budget in the selected plan |
| Forecast | savings + that monthly surplus, per plan, until August next year |

"Flexible" is every category except `wonen` and `vaste_lasten`. Override the
lists with `categories:` / `fixed_categories:`. A category of your own needs a
budget helper per plan, a `handmatig_` helper and a spending sensor in the
package; copy one of the existing ones.

## Entities

Defaults, all overridable in each card's config (shown in the GUI editor under
*Entities*):

| Key | Default |
| --- | --- |
| `plan_entity` | `input_select.financieel_plan` (`Zoals nu` / `Realistisch` / `Minimaal`) |
| `payday_entity` | `input_datetime.salarisdag` (or an `input_number` 1–31) |
| `income_entity` | `input_number.inkomen_plan` |
| `savings_entity` | `input_number.spaargeld` |
| `goal_1_entity` / `goal_2_entity` / `goal_3_entity` | `input_number.spaardoel_1` / `_2` / `_3` (two milestones and the final goal) |
| `goal_name` / `goal_1_name` / `goal_2_name` / `goal_3_name` | what you are saving for and what the milestones are called (default "Spaarpot", "Mijlpaal 1", "Mijlpaal 2", "Einddoel") |
| `today_entity` | none — today's spend is summed from the transactions; the package's `input_number.uitgaven_vandaag` also works |

Budgets are `input_number.budget_<categorie>_<plan>`, where the plan is the
option in lower case with underscores (`Zoals nu` → `zoals_nu`). Spending is
`sensor.uitgaven_<categorie>_periode`.

## Sensor contract

What the bank import has to provide. The package turns these into the
`sensor.uitgaven_*` sensors the cards read (bank + manual entries).

**`sensor.bank_<categorie>_periode`** — state: the amount spent on the category
this pay period. Attribute:

```yaml
transactions:
  - { date: "2026-03-09", amount: 42.10, shop: "Supermarkt A" }
```

`date` is the local day (a full ISO timestamp works too). `shop` feeds the shops
list behind a budget row and the grocery visits; matching a shop to a category is
the import's job.

**`sensor.spaarrekening`** — attributes `last_withdrawal` (ISO date of the last
real withdrawal), `months: [{ month: "2026-07", in: 600, out: 100 }]`, and
`today_in` / `today_out` for the end-of-day withdrawal check.

**`sensor.bank_extra_inkomen`** — a running total of income that isn't salary;
when it goes up, the savings goal card asks once where it goes.

**`sensor.boodschappen_reeks`** (optional) — state: weeks in a row under the
grocery budget; attribute `weeks: [{ label, spent, budget }]` for the last four.

## Moments

| Moment | Where |
| --- | --- |
| Payday | The package turns `input_boolean.salaris_verdeeld` off on payday; the savings goal card asks "Alles naar de pot" / "Aanpassen" until it is on again. |
| Extra income | `sensor.bank_extra_inkomen` goes up → `input_boolean.vraag_extra_inkomen` on → the card asks once. |
| Withdrawal | At 23:55, if more left the savings account than came back that day, both phones get a notification. |
| Sunday evening | 20:00 recap to both phones. |
| Milestone | Savings pass the first milestone → both phones once, and a banner on the card until "Top". |
| Expense by hand | `fibbers-expense` runs `script.financien_uitgave`; when the bank later shows the same amount on the same day in that category, the package drops the manual copy. |

## Limits

- The bank import itself is not part of Fibbers. fibbers-bridge provides it;
  anything else that produces the sensors above works too (a CSV import, an
  integration, a script).
- The manual-expense log lives in a 255-character `input_text`, so it remembers
  the last six unmatched entries.
- The package's automations were written against the Home Assistant 2025/2026
  YAML syntax (`triggers:` / `actions:`) and validated as YAML, not run against a
  live instance — check them in your own HA before relying on the notifications.
