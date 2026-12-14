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
3. Provide the bank import (see [Sensor contract](#sensor-contract)) and point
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

## How the numbers work

The maths lives in [`src/cards/money/period.ts`](../src/cards/money/period.ts)
and is unit-tested.

| | |
| --- | --- |
| Pay period | Payday to the day before the next payday (`input_datetime.salarisdag`, default the 25th). A payday past the month's end falls on its last day. |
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

- The bank import itself is not part of Fibbers. Anything that produces the
  sensors above works (a CSV import, an integration, a script).
- The manual-expense log lives in a 255-character `input_text`, so it remembers
  the last six unmatched entries.
- The package's automations were written against the Home Assistant 2025/2026
  YAML syntax (`triggers:` / `actions:`) and validated as YAML, not run against a
  live instance — check them in your own HA before relying on the notifications.
