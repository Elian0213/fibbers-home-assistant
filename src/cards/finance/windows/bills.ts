/* The fixed costs of this pay period: what is still to pay, the late ones first, or what is paid. Those
 * that belong together are one row that unfolds in place. */
import { html, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { dayMark } from "@/foundation/mark";
import { registerElement } from "@core/register";
import { t } from "@shared/i18n";

import {
  billRowName,
  billSections,
  readyFor,
  type BillRow,
} from "../lib/bill-groups";
import {
  BILL_FILTERS,
  billsFor,
  notSeen,
  readDayBudget,
  type Bill,
  type BillFilter,
} from "../lib/day-budget";
import { DialogBody, type DialogBodyConfig } from "../lib/dialog-body";
import {
  date,
  day,
  fromToday,
  monthShort,
  plainEuros,
  signedEuros,
} from "../lib/format";
import { midSentence } from "../lib/labels";
import { lead, row, rowSection, sectionNote, subLine } from "../lib/parts";
import { billsSays } from "../lib/sentences";
import { tabs } from "../lib/tabs";
import { DAY_BUDGET } from "../lib/period-names";

interface BillsDialogConfig extends DialogBodyConfig {
  /** What to start on (default to pay). */
  filter?: BillFilter;
  /** Only the rent, or all but the rent. */
  rent?: boolean;
}

const total = (bills: { amount: number }[]): number =>
  bills.reduce((sum, b) => sum + b.amount, 0);

@registerElement("fibbers-finance-bills")
export class FibbersFinanceBills extends DialogBody<BillsDialogConfig> {
  protected readonly defaultEntity = DAY_BUDGET;

  @state() private _picked?: BillFilter;

  /** The groups that are unfolded. */
  @state() private _unfolded: Record<string, boolean> = {};

  private get _filter(): BillFilter {
    return this._picked ?? this.config.filter ?? "to_pay";
  }

  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const hl = this.hass;
      const m = readDayBudget(st.attributes);
      if (!m?.bills.length) return this.empty(t(hl, "money.bills.none"));
      const { today } = m;
      const { rent } = this.config;
      const bills = m.bills.filter((b) => rent == null || !!b.rent === rent);
      const { late, open, paid } = billSections(billsFor(bills, this._filter));
      const rows = (found: BillRow[]): TemplateResult[] =>
        found.map((r) => this._row(r, today.date));
      return html`${lead(
        billsSays(hl, total(billsFor(bills, "to_pay")), today.budget),
      )}
      ${this._tabs(bills)}
      ${
        late.length
          ? html`<div class="rounded-box border-2 border-orange px-3">
              ${rows(late)}
            </div>`
          : ""
      }
      ${
        open.length
          ? rowSection(
              t(hl, "money.bills.to_come"),
              late.length
                ? signedEuros(hl, -total(open.flatMap((r) => r.parts)), true)
                : "",
              rows(open),
            )
          : ""
      }
      ${paid.length ? html`<div>${rows(paid)}</div>` : ""}
      ${
        late.length || open.length || paid.length
          ? ""
          : sectionNote(t(hl, `money.bills.none_${this._filter}`))
      }`;
    });
  }

  private _tabs(bills: Bill[]): TemplateResult {
    const hl = this.hass;
    return tabs<BillFilter>(
      BILL_FILTERS.map((value) => {
        const found = billsFor(bills, value);
        return {
          value,
          label: `${t(hl, `money.bills.filter.${value}`)}, ${found.length}`,
          amount: signedEuros(hl, -total(found), true),
        };
      }),
      this._filter,
      (picked) => {
        this._picked = picked;
      },
      t(hl, "money.bills.filter_label"),
    );
  }

  private _row(r: BillRow, today: string): TemplateResult {
    if (!r.group) return this._bill(r.parts[0], today);
    const hl = this.hass;
    const open = this._unfolded[r.group] ?? false;
    const count = r.parts.length;
    const owners = [...new Set(r.parts.map((b) => b.owner).filter(Boolean))];
    const when =
      r.start === r.end
        ? t(hl, "money.day.parts", { count })
        : t(hl, "money.bills.until", { count, date: date(hl, r.end) });
    const { group } = r;
    return html`${row(billRowName(hl, r), signedEuros(hl, -r.total, true), {
      lead: this._mark(r.start),
      sub: this._withReady(
        [owners.length === 1 ? owners[0] : "", when].filter(Boolean).join(", "),
        r,
      ),
      end: open ? "fold" : "unfold",
      onTap: () => {
        this._unfolded = { ...this._unfolded, [group]: !open };
      },
    })}
    ${
      open
        ? html`<div class="border-b border-line pl-[52px] last:border-b-0">
            ${r.parts.map((b) => this._bill(b, today, true))}
          </div>`
        : ""
    }`;
  }

  private _mark(iso: string, late = false): TemplateResult {
    return dayMark(
      String(Number(iso.slice(8))),
      monthShort(this.hass, iso.slice(0, 7)),
      late,
    );
  }

  /** `part` of a group: its day is in words, as the group has the mark. */
  private _bill(b: Bill, today: string, part = false): TemplateResult {
    const hl = this.hass;
    return row(b.name, signedEuros(hl, -b.amount, true), {
      lead: part ? undefined : this._mark(b.date, b.status === "late"),
      sub: this._withReady(this._standing(b, today, part), {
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

  // "Joint, in 4 days, ready in Buffer": what the account set aside has for it.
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
    return html`${standing}, <span class="text-ink">${text}</span>`;
  }

  // Where it stands, in orange only when it asks for attention.
  private _standing(
    b: Bill,
    today: string,
    part: boolean,
  ): string | TemplateResult {
    const hl = this.hass;
    if (b.status === "late")
      return subLine(
        t(hl, "money.bills.late", { count: b.daysLate }),
        "over",
        b.owner,
      );
    if (b.status === "open" && notSeen(b, today))
      return subLine(
        t(hl, "money.bills.not_seen", { date: day(hl, b.date) }),
        "over",
        b.owner,
      );
    let when = part ? day(hl, b.date) : "";
    if (!part && b.status === "open")
      when = midSentence(fromToday(hl, b.date, today));
    return [b.owner, when].filter(Boolean).join(", ");
  }
}
