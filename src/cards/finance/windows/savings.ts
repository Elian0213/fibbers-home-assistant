/* What was saved per month next to what the plan needs, and the money that went in and out: a row per
 * month that unfolds to its moves. The moves come from every account's payments (`transactions`); which
 * account is the goal's only an admin may ask (`bank_accounts`), so anyone else sees the totals per
 * month of the savings sensor. With `start` and `end` only the moves of one pay period. */
import { html, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { registerElement } from "@core/register";
import { t } from "@shared/i18n";

import type { BankRequest } from "../bank-api";
import { numOr } from "../lib/attrs";
import { bankSensors } from "../lib/bank-sensors";
import { DialogBody, type DialogBodyConfig } from "../lib/dialog-body";
import { pastBars } from "../lib/figures";
import {
  date,
  day,
  euros,
  exactEuros,
  fullDate,
  monthLong,
  monthShort,
  signedEuros,
} from "../lib/format";
import {
  lead,
  row,
  rowSection,
  sectionNote,
  sectionState,
  TONE,
} from "../lib/parts";
import { barLabels } from "../lib/pay-periods";
import {
  countedSavings,
  readSavings,
  savingsByMonth,
  savingsMoves,
  savingsTotals,
  type Goal,
  type Habits,
  type SavingsMonth,
  type SavingsMove,
} from "../lib/savings";
import { savedSays, savingsSays } from "../lib/sentences";
import { BridgeQuery } from "../lib/store";

// The most the bridge sends for one account in one call.
const PER_ACCOUNT = 500;

const SIX = 6;

const keptTone = (kept: number): string =>
  TONE[kept < 0 ? "over" : "savings"].text;

/** `start` and `end`: only what was moved from the one day to the other. */
interface SavingsDialogConfig extends DialogBodyConfig {
  start?: string;
  end?: string;
}

@registerElement("fibbers-finance-savings")
export class FibbersFinanceSavings extends DialogBody<SavingsDialogConfig> {
  protected readonly defaultEntity = "sensor.household_savings";

  @state() private _unfolded: Record<string, boolean> = {};

  private _known = new BridgeQuery(this, () => ["savings_accounts", {}]);

  private _banks = new BridgeQuery(this, () => ["bank_accounts", {}]);

  private _payments = new BridgeQuery<"transactions">(this, () => {
    const accounts = bankSensors(this.hass, "balance");
    return accounts.length ? accounts.map((id) => this._call(id)) : null;
  });

  // A savings account's own payments all count (interest too); of the other
  // accounts only the transfers can.
  private _call(
    entity_id: string,
  ): ["transactions", BankRequest<"transactions">] {
    const type = this.hass?.states[entity_id]?.attributes.account_type;
    const kind = type === "SVGS" ? undefined : "transfer";
    return ["transactions", { entity_id, limit: PER_ACCOUNT, kind }];
  }

  protected content(): TemplateResult {
    if (this.config.start) return this._months();
    const hl = this.hass;
    const st = hl?.states[this.entityId()];
    const savings = st && readSavings(st.state, st.attributes);
    const goal = savings?.goal;
    const habits = goal?.outlook?.habits;
    return html`${goal && habits ? this._habits(goal, habits) : ""}
    ${this._months()}
    ${goal && habits?.reachedOn ? this._reached(goal, habits, habits.reachedOn) : ""}
    ${
      savings?.fromTransfers
        ? sectionNote(t(hl, "money.moves.from_transfers"))
        : ""
    }`;
  }

  /** The average, and the last months next to what the plan needs. */
  private _habits({ neededPerPayday }: Goal, habits: Habits): TemplateResult {
    const hl = this.hass;
    const periods = habits.periods.slice(-SIX);
    const labels = barLabels(periods.map((p) => p.start));
    return html`${lead(savingsSays(hl, habits, neededPerPayday))}
    ${pastBars(
      hl,
      "",
      periods.map((p, i) => ({
        label: labels[i].day
          ? date(hl, p.start)
          : monthShort(hl, p.start.slice(0, 7)),
        value: p.saved,
        over: p.saved <= -0.5,
        shown: Math.round(p.saved) >= Math.round(neededPerPayday),
        says:
          neededPerPayday > 0 &&
          Math.round(p.saved) >= Math.round(neededPerPayday)
            ? t(hl, "money.savings_window.made")
            : undefined,
      })),
      {
        line: neededPerPayday || null,
        says: "money.on_pace.line",
        fill: "ink",
        label: t(hl, "money.on_pace.list"),
      },
    )}`;
  }

  /** "At €483 a month we reach €12,000 on 19 December, not 30 September." */
  private _reached(goal: Goal, habits: Habits, on: string): TemplateResult {
    const hl = this.hass;
    return sectionNote(
      t(hl, `money.savings_window.${on > goal.date ? "late" : "in_time"}`, {
        average: euros(hl, habits.perPayday),
        goal: euros(hl, goal.amount),
        on: fullDate(hl, on),
        by: fullDate(hl, goal.date),
      }),
    );
  }

  /** The moves, or why they can't be shown and the months without them. */
  private _months(): TemplateResult {
    const hl = this.hass;
    const queries = [this._known, this._banks, this._payments];
    const error = queries.find((q) => q.error)?.error;
    const accounts = this._known.value?.accounts;
    const banks = this._banks.value?.banks;
    const pages = this._payments.values;
    if (!accounts || !banks || !pages)
      return html`${sectionState(hl, error)}
      ${error && !this.config.start ? this._totals() : ""}`;
    const goal = banks
      .flatMap((b) => b.accounts)
      .find((a) => a.savings_goal)?.key;
    const moves = savingsMoves(pages, countedSavings(accounts, goal));
    if (this.config.start) return this._between(moves);
    if (!moves.length) return sectionNote(t(hl, "money.moves.none"));
    return html`${this._list(
      this.paged(savingsByMonth(moves), (m) => this._month(m)),
    )}
    ${
      pages.some((p) => p.has_more)
        ? sectionNote(t(hl, "money.payments.older"))
        : ""
    }`;
  }

  /** One pay period: how much in and out, and each move. */
  private _between(all: SavingsMove[]): TemplateResult {
    const { start = "", end = "" } = this.config;
    const moves = all.filter((m) => m.date >= start && m.date <= end);
    if (!moves.length) return sectionNote(t(this.hass, "money.moves.none"));
    const into = moves.reduce((sum, m) => sum + Math.max(0, m.amount), 0);
    const out = moves.reduce((sum, m) => sum + Math.max(0, -m.amount), 0);
    return html`${lead(savedSays(this.hass, into, out))}
      <div>${this.paged(moves, (m) => this._move(m))}</div>`;
  }

  /** Every month under one heading, with what is saved now. */
  private _list(rows: unknown): TemplateResult {
    const hl = this.hass;
    const balance = numOr(hl?.states[this.entityId()]?.state, null);
    return rowSection(
      t(hl, "money.savings_window.months"),
      balance == null
        ? ""
        : t(hl, "money.savings_window.now", { amount: euros(hl, balance) }),
      rows,
    );
  }

  /** A month; it unfolds to its moves. */
  private _month(m: SavingsMonth & { moves: SavingsMove[] }): TemplateResult {
    const hl = this.hass;
    const open = this._unfolded[m.month] ?? false;
    const [only] = m.moves;
    const sub =
      m.moves.length === 1 && !m.out
        ? t(hl, "money.savings_window.moved", { day: day(hl, only.date) })
        : this._inOut(m);
    return html`${row(monthLong(hl, m.month), signedEuros(hl, m.kept), {
      sub: m.out ? html`<span class="text-orange">${sub}</span>` : sub,
      tone: keptTone(m.kept),
      end: open ? "fold" : "unfold",
      onTap: () => {
        this._unfolded = { ...this._unfolded, [m.month]: !open };
      },
    })}
    ${
      open
        ? html`<div class="border-b border-line pl-4 last:border-b-0">
            ${m.moves.map((move) => this._move(move))}
          </div>`
        : ""
    }`;
  }

  // "€650.00 in, €200.00 out, taken out once".
  private _inOut({ in: into, out, timesOut }: SavingsMonth): string {
    const hl = this.hass;
    const totals = t(hl, "money.moves.in_out", {
      in: exactEuros(hl, into),
      out: exactEuros(hl, out),
    });
    return timesOut
      ? `${totals}, ${t(hl, "money.moves.taken_out", { count: timesOut })}`
      : totals;
  }

  private _move(m: SavingsMove): TemplateResult {
    const hl = this.hass;
    const out = m.amount < 0;
    return row(m.savings, signedEuros(hl, m.amount, true), {
      sub: t(hl, out ? "money.moves.sub_back" : "money.moves.sub", {
        day: day(hl, m.date),
        account: m.other,
      }),
      tone: out ? TONE.over.text : undefined,
    });
  }

  private _totals(): TemplateResult {
    const hl = this.hass;
    const months = savingsTotals(
      hl?.states[this.entityId()]?.attributes.months,
    );
    return this._list(
      months.map((m) =>
        row(monthLong(hl, m.month), signedEuros(hl, m.kept), {
          sub: this._inOut(m),
          tone: keptTone(m.kept),
        }),
      ),
    );
  }
}
