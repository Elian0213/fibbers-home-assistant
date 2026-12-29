/* "Why this amount a day?" What comes in and goes out until payday, in four groups that unfold, then what
 * is left and what that is per day. A line opens what is in it. While no income is known there is no
 * sum, only today and the bridge's explanation in words. */
import { html, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { registerElement } from "@core/register";
import { t } from "@shared/i18n";
import { stack, type Fill } from "@/foundation/bars";
import { cx } from "@/foundation/variants";

import {
  sumLines,
  type CalcLine,
  type Calculation,
  type SumLine,
} from "../lib/calculation";
import { readDayBudget, type DayBudget } from "../lib/day-budget";
import { DialogBody, openFinanceDialog } from "../lib/dialog-body";
import { date, exactEuros, plainEuros, signedEuros } from "../lib/format";
import {
  allowanceName,
  incomeName,
  messageText,
  readable,
} from "../lib/labels";
import { lead, row, sumRow } from "../lib/parts";
import { savingsDialog } from "../lib/savings";
import { whySays } from "../lib/sentences";
import { billsWindow, incomeWindow } from "../lib/windows";
import { DAY_BUDGET } from "../lib/period-names";

// How a line says what is done and what is still to come.
const WORDS: Record<string, "income" | "bill" | "move"> = {
  salary: "income",
  allowance: "income",
  rent: "bill",
  fixed_costs: "bill",
  savings: "move",
};

interface Group {
  key: "in" | "bills" | "savings" | "spent";
  fill: Fill;
  lines: SumLine[];
  total: number;
}

@registerElement("fibbers-finance-why")
export class FibbersFinanceWhy extends DialogBody {
  protected readonly defaultEntity = DAY_BUDGET;

  @state() private _unfolded: Record<string, boolean> = {};

  protected content(): TemplateResult {
    return this.withSensor(() => {
      const m = this._model();
      if (!m) return this.empty(t(this.hass, "money.today.empty"));
      const c = m.calculation;
      if (!c) return this._today(m);
      const hl = this.hass;
      const groups = this._groups(c);
      const goes = groups.filter((g) => g.key !== "in");
      return html`<div class="grid grid-cols-1 gap-4">
          ${lead(whySays(hl, m.today.budget, c))}
          ${stack([
            ...goes.map((g) => ({
              share: Math.max(0, -g.total),
              fill: g.fill,
            })),
            { share: Math.max(0, c.remaining), fill: "mint" as const },
          ])}
        </div>
        <div>${groups.map((g) => this._group(g, m, c))}</div>
        ${this._left(c)}
        <div class="grid grid-cols-1 gap-1.5">
          ${c.remaining > 0 ? this._around(m) : ""}
          ${m.reported ? this._note(t(hl, "money.why.day_after")) : ""}
        </div>`;
    });
  }

  private _model(): DayBudget | null {
    const st = this.hass?.states[this.entityId()];
    return st ? readDayBudget(st.attributes) : null;
  }

  // While no income is known.
  private _today(m: DayBudget): TemplateResult {
    const { today, explanation } = m;
    const hl = this.hass;
    return html`<div class="grid grid-cols-1 gap-2">
        ${sumRow(t(hl, "money.why.budget"), exactEuros(hl, today.budget))}
        ${sumRow(
          t(hl, "money.why.spent_today"),
          signedEuros(hl, -today.spent, true),
          "over",
        )}
        ${sumRow(
          t(hl, "money.why.left"),
          exactEuros(hl, today.left),
          today.left < 0 ? "over" : "good",
          true,
        )}
      </div>
      ${
        explanation
          ? this._note(messageText(hl, "explanation", explanation))
          : ""
      }`;
  }

  private _note(text: string): TemplateResult {
    return html`<p class="m-0 text-small leading-normal text-muted">
      ${text}
    </p>`;
  }

  // ---- what comes in and goes out -------------------------------------------

  private _groups(c: Calculation): Group[] {
    const group = (key: Group["key"], fill: Fill, lines: SumLine[]): Group => ({
      key,
      fill,
      lines,
      total: lines.reduce((sum, l) => sum + l.amount, 0),
    });
    const goes = sumLines(c, "out");
    const pick = (...keys: string[]): SumLine[] =>
      goes.filter((l) => keys.includes(l.key));
    const bills = pick("rent", "fixed_costs", "set_aside");
    const savings = pick("savings", "own_accounts");
    const spent = goes.filter(
      (l) => !bills.includes(l) && !savings.includes(l),
    );
    return [
      group("in", "mint", sumLines(c, "in")),
      group("bills", "bar", bills),
      group("savings", "ink", savings),
      group("spent", "bar2", spent),
    ].filter((g) => g.lines.length);
  }

  private _group(g: Group, m: DayBudget, c: Calculation): TemplateResult {
    const hl = this.hass;
    const open = this._unfolded[g.key] ?? g.key === "in";
    const comes = g.key === "in";
    return html`${row(
      t(hl, `money.why.${g.key}`),
      signedEuros(hl, g.total, true),
      {
        lead: html`<span
          class="${cx("size-3.5 flex-none rounded-[1px]", comes && "border-2 border-mint")}"
          style="${comes ? "" : `background: var(--color-${g.fill})`}"
          aria-hidden="true"
        ></span>`,
        tone: comes ? "text-mint" : undefined,
        end: open ? "fold" : "unfold",
        onTap: () => {
          this._unfolded = { ...this._unfolded, [g.key]: !open };
        },
      },
    )}
    ${
      open
        ? html`<div class="border-b border-line pl-[26px] last:border-b-0">
            ${g.lines.map((l) => this._line(l, m, c))}
          </div>`
        : ""
    }`;
  }

  private _line(l: SumLine, m: DayBudget, c: Calculation): TemplateResult {
    const onTap = this._opens(l, m, c);
    return row(this._label(l), this._amount(l.section, l.amount), {
      sub: this._detail(l, m, c.since),
      end: onTap ? "open" : "none",
      onTap,
    });
  }

  // Everything that goes out has a minus; a plus under "Comes in" says nothing.
  private _amount(section: CalcLine["section"], n: number): string {
    return section === "in"
      ? exactEuros(this.hass, n)
      : signedEuros(this.hass, n, true);
  }

  private _label(l: SumLine): string {
    const hl = this.hass;
    if (l.key === "salary")
      return incomeName(hl, {
        kind: "salary",
        name: null,
        person: l.person ?? "",
      });
    if (l.key === "allowance") return allowanceName(hl, l.name);
    const path = `money.calc.line.${l.key}`;
    const text = t(hl, path, { account: l.name ?? "" });
    // The sum needs every line, also one without words here.
    return text === path ? readable(l.key) : text;
  }

  /** What is done, what is still to come and when. */
  private _detail(l: SumLine, m: DayBudget, since: string): string {
    const hl = this.hass;
    if (l.key === "other") {
      const amountOf = (key: string): string =>
        exactEuros(hl, l.parts.find((p) => p.key === key)?.amount ?? 0);
      return t(hl, "money.calc.detail.other", {
        income: amountOf("other_income"),
        opening: amountOf("opening"),
      });
    }
    if (l.key === "set_aside")
      return l.expected && l.purpose
        ? t(hl, `money.calc.set_aside.${l.purpose}`, {
            amount: plainEuros(hl, l.expected),
          })
        : "";
    const words = WORDS[l.key];
    if (words) return this._progress(l, m, words);
    const path = `money.calc.detail.${l.key}`;
    const text = t(hl, path, { date: date(hl, since) });
    return text === path ? "" : text;
  }

  private _progress(
    l: SumLine,
    m: DayBudget,
    words: "income" | "bill" | "move",
  ): string {
    const hl = this.hass;
    const say = (what: string, on: string | null, more = {}): string =>
      t(hl, `money.calc.${words}.${what}`, {
        date: on ? date(hl, on) : "",
        ...more,
      });
    // Money out is negative: above zero more came back than went in.
    const done = say(
      words === "move" && l.done > 0 ? "back" : "done",
      l.doneOn,
    );
    if (!l.expected) return l.done ? done : "";
    const parts = m.bills.filter((b) => b.rent && b.status !== "paid").length;
    if (!l.done)
      return l.key === "rent" && parts > 1
        ? say("parts", l.expectedOn, { count: parts })
        : say(l.late ? "late" : "expected", l.expectedOn);
    if (words === "move" && l.done > 0)
      return `${done}, ${say("expected", l.expectedOn)}`;
    return say("both", l.expectedOn, {
      done: exactEuros(hl, Math.abs(l.done)),
      expected: exactEuros(hl, Math.abs(l.expected)),
    });
  }

  /** Opens what is in a line; undefined when there is nothing behind it. */
  private _opens(
    l: SumLine,
    m: DayBudget,
    c: Calculation,
  ): (() => void) | undefined {
    const hl = this.hass;
    const range = { start: c.since, end: m.today.date };
    if (l.section === "in" && (l.key === "other" || WORDS[l.key]))
      return () => openFinanceDialog(this, "income", incomeWindow(hl, range));
    if (WORDS[l.key] === "bill")
      return () =>
        openFinanceDialog(this, "bills", {
          ...billsWindow(hl, m, this.entityId()),
          title: this._label(l),
          params: {
            entity: this.entityId(),
            filter: l.expected ? "to_pay" : "paid",
            rent: l.key === "rent",
          },
        });
    if (l.key === "savings")
      return () => openFinanceDialog(this, "savings", savingsDialog(hl));
    // Its amount can be 0: what moved there is what is behind it.
    const moved = l.key === "set_aside" ? l.done : l.amount;
    if (["spent", "own_accounts", "set_aside"].includes(l.key) && moved)
      return () =>
        openFinanceDialog(this, "payments", {
          title: `${this._label(l)}: ${exactEuros(hl, Math.abs(moved))}`,
          subtitle: this._detail(l, m, c.since),
          params: { ...range, line: l.key, person: l.person, name: l.name },
        });
    return undefined;
  }

  /** What was spent today, and what a usual day would do. */
  private _around({ today, usualPerDay, belowUsual }: DayBudget): unknown {
    const hl = this.hass;
    const lines = [
      today.spent > 0 &&
        t(hl, "money.today.spent_of", {
          spent: exactEuros(hl, today.spent),
          budget: exactEuros(hl, today.budget),
        }),
      usualPerDay &&
        t(hl, "money.calc.usual", { amount: exactEuros(hl, usualPerDay) }),
      belowUsual &&
        t(hl, "money.calc.lasts", { date: date(hl, belowUsual.lastsUntil) }),
    ];
    return lines.map((line) => (line ? this._note(line) : ""));
  }

  /** What is left, and what that is per day; days before and after an income have their own. */
  private _left({ remaining, parts }: Calculation): TemplateResult {
    const hl = this.hass;
    const line = (label: string, value: string, tone = ""): TemplateResult =>
      html`<p class="m-0 flex items-baseline justify-between gap-3 text-body">
        <span class="min-w-0">${label}</span>
        <b class="shrink-0 font-semibold tabular-nums ${tone}">${value}</b>
      </p>`;
    const perDay = (amount: number): string =>
      t(hl, "money.calc.per_day", { amount: exactEuros(hl, amount) });
    return html`<div class="grid grid-cols-1 gap-2 rounded-box bg-mintbg p-3.5">
      ${line(
        t(hl, "money.why.until_payday"),
        exactEuros(hl, remaining),
        remaining > 0 ? "text-mint" : "text-orange",
      )}
      ${
        remaining > 0
          ? parts.map((p) =>
              line(
                parts.length > 1
                  ? t(hl, "money.calc.range", {
                      from: date(hl, p.start),
                      to: date(hl, p.end),
                      count: p.days,
                    })
                  : t(hl, "money.why.divided", { count: p.days }),
                perDay(p.perDay),
              ),
            )
          : ""
      }
    </div>`;
  }
}
