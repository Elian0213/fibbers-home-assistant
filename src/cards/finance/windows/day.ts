/* One day of fibbers-week: what comes in and what goes out that day, bills and the
 * transfer to savings. Its budget, in the title, already counts them. Of a past day the
 * payments that count, which add up to the title, and below them the fixed costs, which
 * don't. */
import { html, type TemplateResult } from "lit";

import { registerElement } from "@core/register";
import { t } from "@shared/i18n";
import { mark } from "@/foundation/mark";

import type { DaysResult, TxItem } from "../bank-api";
import { billRowName, type BillRow } from "../lib/bill-groups";
import { readDayBudget, type Income } from "../lib/day-budget";
import { dayEvents } from "../lib/day-events";
import {
  DialogBody,
  openFinanceDialog,
  type DialogBodyConfig,
} from "../lib/dialog-body";
import { exactEuros, signedEuros } from "../lib/format";
import { allowanceName } from "../lib/labels";
import { lead, paymentWhat, row, rowSection } from "../lib/parts";
import { canChange, changeCategory } from "../lib/payments";
import { daySays, pastDaySays } from "../lib/sentences";
import { BridgeQuery } from "../lib/store";
import { DAY_BUDGET } from "../lib/period-names";

interface DayConfig extends DialogBodyConfig {
  /** The day, "YYYY-MM-DD". */
  date: string;
  /** Whether it is over: what was spent, not what is planned. */
  past?: boolean;
}

@registerElement("fibbers-finance-day")
export class FibbersFinanceDay extends DialogBody<DayConfig> {
  protected readonly defaultEntity = DAY_BUDGET;

  private _spent = new BridgeQuery(this, () => {
    const { past, date } = this.config ?? {};
    return past && date ? ["days", { start: date, end: date }] : null;
  });

  protected content(): TemplateResult {
    if (this.config.past)
      return this.withQuery(this._spent, (found) => this._past(found));
    return this.withSensor((st) => {
      const hl = this.hass;
      const m = readDayBudget(st.attributes);
      const d = m?.days.find((x) => x.date === this.config.date);
      if (!m || !d) return this.empty(t(hl, "money.day.unknown"));
      const events = dayEvents(m, d);
      const comesIn = events.flatMap((e) =>
        e.kind === "income" ? [this._income(e.income)] : [],
      );
      const goesOut = events.flatMap((e) =>
        e.kind === "bill" ? [this._bill(e.bill)] : [],
      );
      const saved = events.flatMap((e) =>
        e.kind === "savings" ? [this._saved(e.amount)] : [],
      );
      const busy = [comesIn, goesOut, saved].some((rows) => rows.length);
      return html`${lead(daySays(hl, d.budget, busy))}
      ${this._section("money.day.in", comesIn)}
      ${this._section("money.day.out", goesOut)}
      ${this._section("money.flow.savings", saved, t(hl, "money.day.not_spent"))}`;
    });
  }

  private _past({
    days: [d],
    payments = [],
    fixed_costs: fixed = [],
  }: DaysResult): TemplateResult {
    const hl = this.hass;
    if (!d) return this._note(t(hl, "money.week.nothing"));
    const open = d.unbooked
      ? row(
          t(hl, "money.calc.line.unbooked"),
          signedEuros(hl, -d.unbooked, true),
          { end: "none" },
        )
      : "";
    const counted = payments.length || open;
    return html`${lead(pastDaySays(hl, d))}
    ${
      counted
        ? html`<div>${open}${payments.map((tx) => this._payment(tx))}</div>`
        : this._note(t(hl, "money.week.nothing"))
    }
    ${
      fixed.length
        ? rowSection(
            t(hl, "money.week.fixed_costs"),
            "",
            fixed.map((tx) => this._payment(tx)),
          )
        : ""
    }`;
  }

  // The same window as from a list of payments, for who may change it.
  private _payment(tx: TxItem): TemplateResult {
    const hl = this.hass;
    const change = canChange(hl, tx);
    return row(tx.title, signedEuros(hl, tx.amount, true), {
      sub: [paymentWhat(hl, tx), tx.time].filter(Boolean).join(", "),
      end: change ? "open" : "none",
      onTap: change
        ? () =>
            openFinanceDialog(this, "change-category", changeCategory(hl, tx))
        : undefined,
    });
  }

  private _section(
    title: string,
    rows: TemplateResult[],
    right = "",
  ): TemplateResult | "" {
    return rows.length ? rowSection(t(this.hass, title), right, rows) : "";
  }

  private _income({ kind, name, person, amount }: Income): TemplateResult {
    const hl = this.hass;
    const what =
      kind === "salary"
        ? t(hl, "money.coming_in.salary")
        : allowanceName(hl, name);
    return row(what, signedEuros(hl, amount, true), {
      lead: mark({ glyph: "in", tone: "in" }),
      sub: person,
      tone: "text-mint",
    });
  }

  private _bill(bill: BillRow): TemplateResult {
    const hl = this.hass;
    const owners = [...new Set(bill.parts.map((b) => b.owner).filter(Boolean))];
    const count = bill.parts.length;
    return row(billRowName(hl, bill), signedEuros(hl, -bill.total, true), {
      lead: mark({ glyph: "out" }),
      sub: [...owners, count > 1 ? t(hl, "money.day.parts", { count }) : ""]
        .filter(Boolean)
        .join(", "),
    });
  }

  private _saved(amount: number): TemplateResult {
    const hl = this.hass;
    return row(t(hl, "money.day.savings"), exactEuros(hl, amount), {
      lead: mark({ glyph: "saved", tone: "saved" }),
    });
  }

  private _note(text: string): TemplateResult {
    return html`<p class="m-0 text-small leading-normal text-muted">
      ${text}
    </p>`;
  }
}
