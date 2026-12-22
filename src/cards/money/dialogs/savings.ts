/* ================================================================== *
 * fibbers-finance-savings — the money that went into and out of savings,
 * newest first under a heading per month with that month's total. The moves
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
import { date, euros, monthLong, signedEuros } from "../finance/format";
import {
  datedRow,
  listRow,
  sectionNote,
  sectionState,
  TONE,
  type Tone,
} from "../finance/parts";
import {
  countedSavings,
  savingsByMonth,
  savingsMoves,
  savingsTotals,
  type SavingsMove,
  type SavingsTotal,
} from "../finance/savings";
import { BridgeQuery } from "../finance/store";

// The most the bridge sends for one account in one call.
const PER_ACCOUNT = 500;

const tone = (amount: number): Tone => (amount < 0 ? "over" : "savings");

const monthOf = (m: SavingsMove): string => m.date.slice(0, 7);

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
      return html`${sectionState(hl, error)} ${error ? this._months() : ""}`;
    const goal = banks
      .flatMap((b) => b.accounts)
      .find((a) => a.savings_goal)?.key;
    const moves = savingsMoves(pages, countedSavings(accounts, goal));
    if (!moves.length) return sectionNote(t(hl, "money.moves.none"));
    const totals = new Map(savingsByMonth(moves).map((m) => [m.month, m]));
    return html`<div>
        ${this.paged(
          moves.map((move, i) => ({
            move,
            total:
              i === 0 || monthOf(moves[i - 1]) !== monthOf(move)
                ? totals.get(monthOf(move))
                : undefined,
          })),
          ({ move, total }) =>
            html`${total ? this._heading(total) : ""}${this._move(move)}`,
        )}
      </div>
      ${
        pages.some((p) => p.has_more)
          ? sectionNote(t(hl, "money.payments.older"))
          : ""
      }`;
  }

  private _heading(m: SavingsTotal): TemplateResult {
    const hl = this.hass;
    const net = m.in - m.out;
    return html`<h3
      class="m-0 flex flex-wrap items-baseline justify-between gap-x-3 border-b border-line pb-1 pt-4 text-[14px] font-semibold text-ink"
    >
      <span>${monthLong(hl, m.month)}</span>
      <span>
        <span class="font-normal text-ink2">${this._inOut(m)}</span>
        <span class="tabular-nums ${TONE[tone(net)].text}"
          >${signedEuros(hl, net)}</span
        >
      </span>
    </h3>`;
  }

  // Only when both happened; else the total says it.
  private _inOut(m: SavingsTotal): string {
    const hl = this.hass;
    return m.in && m.out
      ? t(hl, "money.moves.in_out", {
          in: euros(hl, m.in),
          out: euros(hl, m.out),
        })
      : "";
  }

  private _move(m: SavingsMove): TemplateResult {
    const hl = this.hass;
    return datedRow(
      date(hl, m.date),
      m.other,
      signedEuros(hl, m.amount, true),
      tone(m.amount),
      t(hl, `money.moves.${m.amount < 0 ? "from" : "to"}`, {
        account: m.savings,
      }),
    );
  }

  private _months(): TemplateResult {
    const hl = this.hass;
    const months = savingsTotals(
      hl?.states[this.entityId()]?.attributes.months,
    );
    return html`<div>
      ${months.map((m) =>
        listRow(
          monthLong(hl, m.month),
          signedEuros(hl, m.in - m.out),
          tone(m.in - m.out),
          this._inOut(m),
        ),
      )}
    </div>`;
  }
}
