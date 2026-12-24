/* ================================================================== *
 * fibbers-finance-savings — how the balance is known when the bank isn't
 * read for it, then the longer view of the savings: where they end
 * on the goal date as we spend now, on usual days and by the plan, and what
 * was really saved per payday. Then the money that went in and out, newest
 * first, a section per month with that month's totals. The moves
 * come from every account's payments (`transactions`); which account is the
 * goal's only an admin may ask (`bank_accounts`), so anyone else sees the
 * totals per month of the savings sensor.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { t } from "@shared/i18n";

import type { BankRequest, WhatIf } from "../bank-api";
import { bankSensors } from "../finance/bank-sensors";
import { DialogBody, type DialogBodyConfig } from "../finance/dialog-body";
import {
  day,
  euros,
  exactEuros,
  fullDate,
  monthLong,
  signedEuros,
} from "../finance/format";
import { midSentence } from "../finance/labels";
import {
  row,
  rowSection,
  sectionNote,
  sectionState,
  TONE,
} from "../finance/parts";
import {
  countedSavings,
  goalDifference,
  readSavings,
  savingsByMonth,
  savingsMoves,
  savingsTotals,
  type Goal,
  type SavingsMonth,
  type SavingsMove,
} from "../finance/savings";
import { BridgeQuery } from "../finance/store";

// The most the bridge sends for one account in one call.
const PER_ACCOUNT = 500;

const keptTone = (kept: number): string =>
  TONE[kept < 0 ? "over" : "savings"].text;

/** `start` and `end`: only what was moved from the one day to the other. */
export interface SavingsDialogConfig extends DialogBodyConfig {
  start?: string;
  end?: string;
}

/** Money into and out of savings, month by month. */
@customElement("fibbers-finance-savings")
export class FibbersFinanceSavings extends DialogBody<SavingsDialogConfig> {
  protected readonly defaultEntity = "sensor.household_savings";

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

  /** How the balance is known, where it is going, then every month. */
  protected content(): TemplateResult {
    if (this.config.start) return this._months();
    const st = this.hass?.states[this.entityId()];
    const savings = st && readSavings(st.state, st.attributes);
    return html`${
      savings?.fromTransfers
        ? sectionNote(t(this.hass, "money.moves.from_transfers"))
        : ""
    }${savings?.goal ? this._outlook(savings.goal) : ""}
    ${this._months()}`;
  }

  private _outlook({ date, outlook }: Goal): TemplateResult | "" {
    if (!outlook) return "";
    const hl = this.hass;
    const { pace, usual, plan, sixMonths } = outlook;
    const reachedOn = sixMonths?.reachedOn;
    return html`<div>
      ${rowSection(
        t(hl, "money.goal.on", { date: fullDate(hl, date) }),
        "",
        html`${usual ? this._outcome("money.goal.usual", usual) : ""}
        ${pace ? this._outcome(`money.goal.pace.${pace.since}`, pace) : ""}
        ${plan ? this._planned(plan) : ""}
        ${
          sixMonths
            ? row(
                t(hl, "money.goal.six_months"),
                exactEuros(hl, sixMonths.perPayday),
              )
            : ""
        }`,
      )}
      ${
        reachedOn
          ? html`<p class="m-0 text-[13px] text-ink2">
              ${t(hl, "money.goal.old_pace", { date: fullDate(hl, reachedOn) })}
            </p>`
          : ""
      }
    </div>`;
  }

  // The plan ends on the goal, unless more is saved than is missing or it can't be reached.
  private _planned(plan: WhatIf): TemplateResult {
    const hl = this.hass;
    if (Math.round(plan.difference))
      return this._outcome("money.goal.plan", plan);
    return row(t(hl, "money.savings_window.exact"), euros(hl, plan.projected), {
      sub: t(hl, "money.savings_window.exact_hint", {
        amount: exactEuros(hl, plan.per_day),
      }),
    });
  }

  private _outcome(
    title: string,
    { per_day: perDay, projected, difference }: WhatIf,
  ): TemplateResult {
    const hl = this.hass;
    const spending = t(hl, "money.whatif.per_day", {
      amount: exactEuros(hl, perDay),
    });
    return row(t(hl, title), euros(hl, projected), {
      sub: `${spending}, ${midSentence(goalDifference(hl, difference))}`,
    });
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
    return html`${this.paged(savingsByMonth(moves), (m) =>
      rowSection(
        monthLong(hl, m.month),
        t(hl, "money.moves.kept", { amount: signedEuros(hl, m.kept, true) }),
        html`${sectionNote(this._inOut(m))}
        ${m.moves.map((move) => this._move(move))}`,
        { tone: keptTone(m.kept) },
      ),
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
    const timesOut = moves.filter((m) => m.amount < 0).length;
    return html`<div>
      ${sectionNote(
        this._inOut({ month: "", in: into, out, kept: into - out, timesOut }),
      )}
      ${this.paged(moves, (m) => this._move(m))}
    </div>`;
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
    return html`<div>
      ${months.map((m) =>
        row(monthLong(hl, m.month), signedEuros(hl, m.kept, true), {
          sub: this._inOut(m),
          tone: keptTone(m.kept),
        }),
      )}
    </div>`;
  }
}
