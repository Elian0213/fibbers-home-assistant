/* ================================================================== *
 * fibbers-finance-savings — the money that went into and out of savings,
 * newest first, a section per month with that month's total. The moves
 * come from every account's payments (`transactions`); which account is the
 * goal's only an admin may ask (`bank_accounts`), so anyone else sees the
 * totals per month of the savings sensor.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { t } from "@shared/i18n";

import type { BankRequest } from "../bank-api";
import { bankSensors } from "../finance/bank-sensors";
import { DialogBody } from "../finance/dialog-body";
import { day, monthLong, signedEuros } from "../finance/format";
import {
  row,
  rowSection,
  sectionNote,
  sectionState,
  TONE,
} from "../finance/parts";
import {
  countedSavings,
  savingsByMonth,
  savingsMoves,
  savingsTotals,
  type SavingsMove,
} from "../finance/savings";
import { BridgeQuery } from "../finance/store";

// The most the bridge sends for one account in one call.
const PER_ACCOUNT = 500;

const totalTone = (net: number): string =>
  TONE[net < 0 ? "over" : "savings"].text;

/** Money into and out of savings, month by month. */
@customElement("fibbers-finance-savings")
export class FibbersFinanceSavings extends DialogBody {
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

  /** The moves, or why they can't be shown and the months without them. */
  protected content(): TemplateResult {
    const hl = this.hass;
    const queries = [this._known, this._banks, this._payments];
    const error = queries.find((q) => q.error)?.error;
    const accounts = this._known.value?.accounts;
    const banks = this._banks.value?.banks;
    const pages = this._payments.values;
    if (!accounts || !banks || !pages)
      return html`${sectionState(hl, error)} ${error ? this._totals() : ""}`;
    const goal = banks
      .flatMap((b) => b.accounts)
      .find((a) => a.savings_goal)?.key;
    const moves = savingsMoves(pages, countedSavings(accounts, goal));
    if (!moves.length) return sectionNote(t(hl, "money.moves.none"));
    return html`${this.paged(savingsByMonth(moves), (m) =>
      rowSection(
        monthLong(hl, m.month),
        signedEuros(hl, m.net, true),
        m.moves.map((move) => this._move(move)),
        { tone: totalTone(m.net) },
      ),
    )}
    ${
      pages.some((p) => p.has_more)
        ? sectionNote(t(hl, "money.payments.older"))
        : ""
    }`;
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
        row(monthLong(hl, m.month), signedEuros(hl, m.net, true), {
          tone: totalTone(m.net),
        }),
      )}
    </div>`;
  }
}
