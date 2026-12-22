# What the finance cards need from Fibbers Bridge

The finance cards show only what
[fibbers-bridge](https://github.com/Elian0213/fibbers-bridge) reports and add up
nothing themselves. Where the bridge doesn't report something, the card says so
in words ("Not known yet") instead of working it out. This is the list of what
is missing, per card, with the shape the cards would read. Field names are a
proposal.

Added after 0.10.0, and read by the cards: the day budget sensor's
`period_flow` (money flow) and `next_period` (period math), `spending_table`'s
`income` row (what came in each month) and its flags against the other months,
and a day budget that promises today's money once. With 0.10.0 those parts of
the cards say they are not known.

## Usual, as an amount

**Cards:** `fibbers-standouts`, `fibbers-month-summary`.

`spending_table` flags a month above or below usual, but has no difference to
show ("€120 above usual"). Per cell: `vs_usual: 120.0`.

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
- Which savings account is the goal's, in `savings_accounts` (`goal: true`). Only
  `bank_accounts` says so, which is admin only, so anyone else sees the savings per
  month without the payments.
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

Category labels and holiday names come in Home Assistant's system language (the
labels as the household named them). A user whose profile has another language
sees them in the system's. Labels per language would follow each user.
