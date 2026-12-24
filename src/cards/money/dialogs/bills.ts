/* ================================================================== *
 * fibbers-finance-bills — the bills of this pay period: to pay, paid or
 * all. What is still to pay stands per week, the late ones first. Bills
 * that belong together are one row that unfolds in place.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { t } from "@shared/i18n";

import {
  billRowName,
  billSections,
  nextWeek,
  readyFor,
  type BillRow,
  type BillSection,
} from "../finance/bill-groups";
import {
  BILL_FILTERS,
  billsFor,
  notSeen,
  readDayBudget,
  type Bill,
  type BillFilter,
  type DayBudget,
} from "../finance/day-budget";
import { DialogBody, type DialogBodyConfig } from "../finance/dialog-body";
import { date, day, exactEuros, plainEuros } from "../finance/format";
import { chips, row, rowSection, sectionNote, subLine } from "../finance/parts";

export interface BillsDialogConfig extends DialogBodyConfig {
  /** The filter to start on (default to pay). */
  filter?: BillFilter;
  /** Only the rent, or everything but the rent. */
  rent?: boolean;
}

/** This period's bills and where each one stands. */
@customElement("fibbers-finance-bills")
export class FibbersFinanceBills extends DialogBody<BillsDialogConfig> {
  protected readonly defaultEntity = "sensor.household_day_budget";

  @state() private _picked?: BillFilter;

  /** The rows the reader folded (false) or unfolded (true). */
  @state() private _unfolded: Record<string, boolean> = {};

  private get _filter(): BillFilter {
    return this._picked ?? this.config.filter ?? "to_pay";
  }

  /** The filter, then its bills. */
  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const hl = this.hass;
      const m = readDayBudget(st.attributes);
      const { rent } = this.config;
      const bills = m?.bills.filter((b) => rent == null || b.rent === rent);
      if (!m || !bills?.length) return this.empty(t(hl, "money.bills.none"));
      const sections = billSections(
        billsFor(bills, this._filter),
        m.today.date,
      );
      // One group starts unfolded, which shows that the others can be.
      const first = sections
        .flatMap((s) =>
          s.rows.map((r) => (r.group ? `${s.key} ${r.group}` : "")),
        )
        .find(Boolean);
      return html`${chips<BillFilter>(
        BILL_FILTERS.map((f) => ({
          value: f,
          label: t(hl, `money.bills.filter.${f}`),
        })),
        this._filter,
        (f) => {
          this._picked = f;
        },
        t(hl, "money.bills.filter_label"),
      )}
      ${
        sections.length
          ? sections.map((s) => this._section(s, m, first))
          : sectionNote(t(hl, `money.bills.none_${this._filter}`))
      }`;
    });
  }

  private _section(
    s: BillSection,
    m: DayBudget,
    first: string | undefined,
  ): TemplateResult {
    const today = m.today.date;
    return rowSection(
      this._sectionName(s, m),
      exactEuros(this.hass, s.total),
      s.rows.map((r) =>
        r.group
          ? this._group(r, `${s.key} ${r.group}`, first, today)
          : this._bill(r.parts[0], today),
      ),
      { ends: true },
    );
  }

  private _sectionName({ key }: BillSection, m: DayBudget): string {
    const hl = this.hass;
    if (key === "next_week") {
      const { start, end } = nextWeek(m.today.date);
      return t(hl, "money.bills.group.range", {
        from: date(hl, start),
        to: date(hl, end),
      });
    }
    if (key === "paid")
      return m.period
        ? t(hl, "money.bills.group.paid", { date: date(hl, m.period.start) })
        : t(hl, "money.bills.filter.paid");
    return t(hl, `money.bills.group.${key}`);
  }

  private _group(
    r: BillRow,
    key: string,
    first: string | undefined,
    today: string,
  ): TemplateResult {
    const hl = this.hass;
    const open = this._unfolded[key] ?? key === first;
    const count = r.parts.length;
    const when =
      r.start === r.end
        ? t(hl, "money.bills.parts", { day: day(hl, r.start), count })
        : t(hl, "money.bills.payments", {
            from: day(hl, r.start),
            to: day(hl, r.end),
            count,
          });
    return html`${row(billRowName(hl, r), exactEuros(hl, r.total), {
      sub:
        r.parts[0].status === "paid"
          ? `\u2713 ${when}`
          : this._withReady(when, r),
      end: open ? "fold" : "unfold",
      onTap: () => {
        this._unfolded = { ...this._unfolded, [key]: !open };
      },
    })}
    ${
      open
        ? html`<div class="border-b border-line pl-4 last:border-b-0">
            ${r.parts.map((b) => this._bill(b, today))}
          </div>`
        : ""
    }`;
  }

  private _bill(b: Bill, today: string): TemplateResult {
    return row(b.name, exactEuros(this.hass, b.amount), {
      sub: this._withReady(this._standing(b, today), {
        name: b.name,
        group: null,
        start: b.date,
        end: b.date,
        total: b.amount,
        parts: [b],
      }),
      end: "none",
    });
  }

  // "Fri 7 Mar, ready in Buffer": what the account set aside has for it.
  private _withReady(
    standing: string | TemplateResult,
    r: BillRow,
  ): string | TemplateResult {
    const ready = readyFor(r);
    if (!ready) return standing;
    const text = t(
      this.hass,
      `money.bills.${ready.all ? "ready" : "ready_part"}`,
      {
        account: ready.account,
        amount: plainEuros(this.hass, ready.amount),
      },
    );
    return html`${standing}, <span class="text-blueink">${text}</span>`;
  }

  // Where a bill stands, in colour only when it asks for attention.
  private _standing(b: Bill, today: string): string | TemplateResult {
    const hl = this.hass;
    const when = day(hl, b.date);
    if (b.status === "late")
      return subLine(
        t(hl, "money.bills.late", { count: b.daysLate }),
        "over",
        b.owner,
      );
    if (b.status === "paid") return subLine(`\u2713 ${when}`, "plain", b.owner);
    if (notSeen(b, today))
      return subLine(
        t(hl, "money.bills.not_seen", { date: when }),
        "reserved",
        b.owner,
      );
    return subLine(when, "plain", b.owner);
  }
}
