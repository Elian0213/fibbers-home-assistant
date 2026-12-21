# What the finance cards need from Fibbers Bridge

The finance cards show only what
[fibbers-bridge](https://github.com/Elian0213/fibbers-bridge) reports and add up
nothing themselves. Where 0.10 doesn't report something, the card says so in
words ("Not known yet") instead of working it out. This is the list of what is
missing, per card, with the shape the cards would read. Field names are a
proposal.

## Money that is still to come this period

**Cards:** `fibbers-money-flow` (free to spend), `fibbers-period-math` (comes in,
bills, free).

The bridge works out what is still to save this period (`needed_this_period`) but
leaves it out of the sensor, and doesn't report what is free once bills and
savings are taken. On `sensor.household_day_budget`:

```yaml
period_flow:
  bills: 1068.00        # still to pay this period
  to_savings: 400.00    # still to save this period
  free: 812.00          # what is left to spend
  days: 12              # days until the next income
next_period:            # a normal pay period, for period math
  income: 3900.00
  bills: 1650.00
  to_savings: 600.00
  free: 1650.00
  usual_per_day: 54.00
```

## The day budget's sentence and its days

**Card:** `fibbers-today`.

The explanation's `per_day` is today's share worked out again, while today's
budget stays the one the day started with and the days after share what is left
after today's spending. So the card can read "€40 a day for 3 days" while today
has €30 and the next two days €55 each. The sentence should use the budget
of the days it talks about: from tomorrow on (`per_day_from_tomorrow`, and
`days` without today) once today's budget is fixed.

## Usual, as an amount, and which months are unusual

**Cards:** `fibbers-standouts`, `fibbers-month-summary`, `fibbers-month-strip`.

- `spending_table` flags a month above or below usual, but has no difference to
  show ("€120 above usual"). Per cell: `vs_usual: 120.0`.
- A month is flagged only when it is 25% (at least €10) off the average of the
  complete months, and that average includes the unusual months themselves. A
  few heavy months pull the average up so far that they stay "about usual".
  The average of the other months (or their median) would flag them. Or let
  `spending_table` take `pct` and `min` from the caller.

## Income per calendar month

**Card:** `fibbers-month-summary` with `basis: month` ("Came in").

`bank_periods` reports income per pay period only. `spending_table` with
`by_month` could add `income: [..]` per column, as `savings.in` already does.

## Transfers to savings, as planned

**Card:** `fibbers-transfer-plan`.

The card shows `needed_per_payday` on each payday until the goal date. A
schedule from the bridge would show the real plan, with a transfer that was
skipped or made bigger:

```yaml
transfer_schedule:
  - { date: "2031-03-25", amount: 400.00, done: false }
```

## Open questions

**Card:** `fibbers-questions`.

The card finds the shops without a category in `bank_query` (admin only) over
three months. A list kept by the bridge would work for every user and could ask
more than categories, such as whether an account is the household's own:

```yaml
open_questions:
  - { kind: category, shop: "Corner Kiosk", count: 4, total: 23.50 }
  - { kind: own_account, account: "···4321", count: 2, total: 300.00 }
```

## Accounts

**Cards:** `fibbers-accounts`, `fibbers-bank-status`.

- A masked account number on each balance sensor (`account_number: "···4321"`),
  so a tile can show which account it is.
- A connection's device is named after its bank, so two connections to one bank
  have the same name. A name with the account holder or a label would tell them
  apart; the card now lists the accounts under each bank instead.

## For every user, not only an admin

**Cards:** `fibbers-what-if` (`bank_budget`), `fibbers-questions` (`bank_query`),
the payments dialog by date (`bank_transactions`) and the change-category dialog
(`set_category`, `bank_add_rule`).

These commands are admin only. A read-only `bank_budget`, and `set_category` for
any household member, would let the whole household use these cards.

## Words in the reader's language

**Cards:** every card with a category or a holiday.

Category labels (`categories`) and holiday names in the day notes come in one
language. Labels in the Home Assistant user's language, or both `en` and `nl`,
would let the cards show them in Dutch too.
