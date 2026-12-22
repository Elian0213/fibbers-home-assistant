# Finance

The finance cards answer the household's money questions on four pages,
**Today**, **Plan**, **Past** and **Accounts**, from
[fibbers-bridge](https://github.com/Elian0213/fibbers-bridge) 0.10. The
[README](../README.md#finance) has the YAML of each page. Every figure comes from
the bridge: the cards add up nothing themselves, and where the bridge doesn't
report something yet a card says so in words
([bridge-requests.md](bridge-requests.md)).

## Setup

1. Install fibbers-bridge from HACS (custom repository, category *Integration*) and
   restart.
2. **Settings → Devices & services → Add integration → Fibbers Bridge → Bank**:
   connect the bank as described in the bridge's README.
3. **Configure** the entry: the payday rule (day, weekend/holiday shift, December
   rule), category rules, the savings account and, on the *Savings goal* page, a
   goal amount and date (or plan budgets). Without a goal or plan the
   goal card says so.
4. Set up the household part of the bridge, which provides
   `sensor.household_day_budget`, `sensor.household_savings` and
   `sensor.household_money_health`.
5. Add the four views from the [README](../README.md#finance).

Some bridge commands are admin only: payments by date, a category change, the
what-if and reading the bank now. For another user those parts say an admin is
needed; everything else works.

## The cards

All cards take `entity` to read another sensor than the default, and fill the
section they are in. Each one has loading, empty and error states in words. The
Storybook (`bun run storybook`) shows every card with an invented household.

### Today

**`fibbers-today`**: what can we spend today and this week? What is left today,
one sentence on why, a "Why this amount?" dialog and the next seven days; a day
opens its own dialog. The why dialog shows the sum behind the amount: what comes in
this period, what goes out, what remains and the days it has to last, then today.
Tap a line for its bills or payments. The bridge adds up (`calculation`,
fibbers-bridge 0.13.0); with an older one it shows today only. When the budget is far below what a day usually costs, the
amount is amber and a sentence says how long the money lasts at that pace
(fibbers-bridge 0.12.0). `sensor.household_day_budget`. Old names:
`fibbers-day-budget`, `fibbers-week-budget`.

**`fibbers-next-steps`**: what should we do next? Two or three steps, the most
money at stake first; advice the card has no words for is left out.
`sensor.household_money_health`. Old name: `fibbers-money-health`.

**`fibbers-goal`**: are we on track for the goal? What is saved, by when, and
whether the pace gets there. `sensor.household_savings`. Old name:
`fibbers-savings-target`.

| Key | Default | |
| --- | --- | --- |
| `variant` | `full` | `compact`: the balance and a verdict, for the Today page |
| `tap_action` | none | with `compact`, a "See the plan" button that runs it |

**`fibbers-money-flow`**: where does the money go until payday? The bills still
to pay, what is still to save and what is free to spend until the period ends
(the day budget's `period_flow`); tap the bills for the bills dialog. `entity`
(day budget) and `savings_entity` (what the goal asks per payday, with a bridge
that doesn't report `period_flow`).

### Plan

**`fibbers-transfer-plan`**: when do we move how much? What this period still has
to save, then a transfer on each payday until the goal date, the next one marked.
`sensor.household_savings`.

**`fibbers-period-math`**: what does a normal pay period leave? Comes in, bills,
savings and free for the next one (the day budget's `next_period`).
`sensor.household_day_budget`.

**`fibbers-what-if`**: what if we spend more or less? A slider over a few daily
amounts and where the savings end on the goal date (`bank_budget`, admin only).
`per_day`: the amounts to offer.

**`fibbers-bills`**: which bills are coming? This pay period's bills still to
pay: late ones in red, ones past their day without a payment seen in amber. "All
bills" opens the bills dialog (To pay, Paid, All). `sensor.household_day_budget`.
Old name: `fibbers-fixed-costs`.

**`fibbers-income`**: what still comes in? Every salary and allowance with the
date it is expected, late ones marked. `sensor.household_day_budget`.

### Past

The Past cards show one month together. Tapping a month in the strip, or
previous and next in the summary, moves every Past card with the same `group`.

| Key | Default | |
| --- | --- | --- |
| `basis` | `month` | `period`: pay periods instead of calendar months |
| `count` | `13` | months asked for, 1–13 |
| `group` | `past` | Past cards with the same group show the same month |

**`fibbers-month-strip`**: which months were heavy? A bar per month, red above
usual and green below as the bridge flags it, savings on top
(`spending_table`). Old name: `fibbers-savings-history`.

**`fibbers-month-summary`**: what happened in that month? A verdict, and what
came in, was spent and was saved, each against usual in a word
(`spending_table`). What came in opens who it came from (`bank_transactions`,
admin only) and what came in each month.

**`fibbers-standouts`**: what was different from usual? The categories the
bridge flags above or below usual that month; each opens the category dialog.

**`fibbers-category-list`**: where did it go? The month's categories, largest
first, each against usual. A category opens its shops and months; buttons open
the month-by-month table and the month's payments. Old name:
`fibbers-bank-breakdown` (its old keys are ignored).

### Accounts

`accounts` (on `fibbers-accounts`, `fibbers-transactions` and
`fibbers-bank-status`) names the bank accounts: `[{ name, entity }]` with each
account's balance sensor. Without it the cards take every balance sensor of the
bridge, named after the sensor.

**`fibbers-accounts`**: what is on each account? A tile per account with its
balance, then the savings; a tile opens that account's payments, and the savings
tile what went in and out per month (for an admin with the payments). `savings`:
the savings sensor (default `sensor.household_savings`, `false` to leave it out).

**`fibbers-transactions`**: what was paid lately? The newest payments of the
accounts (`recent_transactions` on each balance sensor), with chips per account,
money in or transfers, and a search box. `limit`: rows shown, 1–25 (default 8).
"Show all payments" opens the payments dialog; an admin can tap a payment to
change its category, for that payment or for the shop everywhere.

**`fibbers-questions`**: what does the system not know yet? The shops whose
payments of the last three months have no category, most money first, each with
a button to give it one (admin only). `count`: shops shown, 1–5.

**`fibbers-bank-status`**: is the bank data fresh? When each bank was last read
and why the last try failed, the accounts each bank connection reads, the reads
used today, and for an admin a button to read the bank now.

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

`bank_budget` (period, goal, `per_day` what-ifs), `bank_periods`
(`count`), `bank_transactions` (`limit`, `account`, `start_date`, `end_date`) and
`bank_accounts` complete the set; `src/cards/money/bank-api.ts` has the types.

## Classic page (deprecated)

`fibbers-finance` and its cards came before the four pages and work without the
bridge, from helpers. They keep working until they are removed in a later
release; `fibbers-agreements` and `fibbers-expense` stay.

### Setup

1. Copy [`packages/finance.yaml`](../packages/finance.yaml) into your HA
   `packages/` folder (`homeassistant: packages: !include_dir_named packages`) and
   restart. It creates the helpers, the per-category spending sensors, three
   scripts and the automations.
2. Fill in the helpers in **Settings → Devices & services → Helpers**: income,
   savings, the three goals, the payday, and a budget per category per plan.
3. Provide the bank import (see [Sensor contract](#sensor-contract)), or install
   [fibbers-bridge](#setup), which provides it. Point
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

### How the numbers work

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

### Entities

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

### Sensor contract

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

### Moments

| Moment | Where |
| --- | --- |
| Payday | The package turns `input_boolean.salaris_verdeeld` off on payday; the savings goal card asks "Alles naar de pot" / "Aanpassen" until it is on again. |
| Extra income | `sensor.bank_extra_inkomen` goes up → `input_boolean.vraag_extra_inkomen` on → the card asks once. |
| Withdrawal | At 23:55, if more left the savings account than came back that day, both phones get a notification. |
| Sunday evening | 20:00 recap to both phones. |
| Milestone | Savings pass the first milestone → both phones once, and a banner on the card until "Top". |
| Expense by hand | `fibbers-expense` runs `script.financien_uitgave`; when the bank later shows the same amount on the same day in that category, the package drops the manual copy. |

### Limits

- The bank import itself is not part of Fibbers. fibbers-bridge provides it;
  anything else that produces the sensors above works too (a CSV import, an
  integration, a script).
- The manual-expense log lives in a 255-character `input_text`, so it remembers
  the last six unmatched entries.
- The package's automations were written against the Home Assistant 2025/2026
  YAML syntax (`triggers:` / `actions:`) and validated as YAML, not run against a
  live instance — check them in your own HA before relying on the notifications.
