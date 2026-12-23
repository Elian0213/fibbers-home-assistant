/* ================================================================== *
 * fibbers-finance-why — the "Why this amount?" window: the bridge's sum
 * from what comes in and goes out this period to what is left, then what
 * yesterday cost and a usual day next to it, and in the bar below what is left
 * and what that is per day. A line opens what is in it. While no
 * income is known there is no sum, only today and the bridge's explanation in words.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { t } from "@shared/i18n";
import { cx } from "@shared/variants";

import {
  sumLines,
  type CalcLine,
  type Calculation,
  type SumLine,
} from "../finance/calculation";
import { readDayBudget, type DayBudget } from "../finance/day-budget";
import { DialogBody } from "../finance/dialog-body";
import { date, exactEuros, plainEuros, signedEuros } from "../finance/format";
import {
  allowanceName,
  incomeName,
  messageText,
  readable,
} from "../finance/labels";
import { row, rowSection, sumRow } from "../finance/parts";
import { savingsDialog } from "../finance/savings";
import { billsWindow, incomeWindow } from "../finance/windows";

// How a line says what is done and what is still to come.
const WORDS: Record<string, "income" | "bill" | "move"> = {
  salary: "income",
  allowance: "income",
  rent: "bill",
  fixed_costs: "bill",
  savings: "move",
};

/** Why today's budget is what it is. */
@customElement("fibbers-finance-why")
export class FibbersFinanceWhy extends DialogBody {
  protected readonly defaultEntity = "sensor.household_day_budget";

  /** What comes in and goes out, or today with the explanation. */
  protected content(): TemplateResult {
    return this.withSensor(() => {
      const m = this._model();
      if (!m) return this.empty(t(this.hass, "money.today.empty"));
      if (!m.calculation) return this._today(m);
      return html`${this._section(m, m.calculation, "in")}
      ${this._section(m, m.calculation, "out")} ${this._yesterday(m)}
      ${m.calculation.remaining > 0 ? this._around(m, m.calculation) : ""}`;
    });
  }

  /** The result: what is left and what a day gets. */
  protected footer(): TemplateResult | null {
    const m = this._model();
    const c = m?.calculation;
    if (!m || !c) return null;
    const hl = this.hass;
    const left = this._result(
      t(hl, "money.calc.remaining"),
      exactEuros(hl, c.remaining),
      c.remaining < 0 ? "text-red" : "text-ink",
    );
    if (c.remaining <= 0)
      return html`${left}
      ${this._note(
        t(hl, "money.calc.nothing", { date: date(hl, c.payday.date) }),
      )}`;
    return html`${left} ${c.parts.length > 1 ? this._parts(c) : this._perDay(c)}`;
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
          t(hl, "money.why.spent"),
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
      }
      ${this._yesterday(m)}`;
  }

  /** What yesterday cost, and why today's card payments aren't there yet. */
  private _yesterday({
    yesterday,
    reported,
  }: DayBudget): TemplateResult | string {
    if (!yesterday && !reported) return "";
    const hl = this.hass;
    const budget = yesterday?.budget;
    const sub =
      budget == null
        ? ""
        : t(hl, "money.today.of", { amount: exactEuros(hl, budget) });
    return html`<div class="grid grid-cols-1 gap-1.5">
      ${
        yesterday
          ? html`<div>
              ${row(
                t(hl, "money.why.yesterday"),
                exactEuros(hl, yesterday.spent),
                { sub, end: "none" },
              )}
            </div>`
          : ""
      }
      ${reported ? this._note(t(hl, "money.why.day_after")) : ""}
    </div>`;
  }

  private _note(text: string): TemplateResult {
    return html`<p class="m-0 text-[14px] leading-normal text-ink2">
      ${text}
    </p>`;
  }

  // ---- what comes in and goes out -------------------------------------------

  private _section(
    m: DayBudget,
    c: Calculation,
    section: CalcLine["section"],
  ): TemplateResult {
    const hl = this.hass;
    const rows = sumLines(c, section).map((l) => {
      const onTap = this._opens(l, m, c);
      return row(this._label(l), this._amount(l.section, l.amount), {
        sub: this._detail(l, m, c.since),
        end: onTap ? "open" : "none",
        onTap,
      });
    });
    return rowSection(
      t(hl, `money.calc.${section}`),
      this._amount(section, section === "in" ? c.totalIn : c.totalOut),
      rows,
      { tone: "text-ink", ends: true },
    );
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

  /** What is done (✓), what is still to come and when. */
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
    if (!l.expected) return l.done ? `✓ ${done}` : "";
    const parts = m.bills.filter((b) => b.rent && b.status !== "paid").length;
    if (!l.done)
      return l.key === "rent" && parts > 1
        ? say("parts", l.expectedOn, { count: parts })
        : say(l.late ? "late" : "expected", l.expectedOn);
    if (words === "move" && l.done > 0)
      return `✓ ${done}, ${say("expected", l.expectedOn)}`;
    return `✓ ${say("both", l.expectedOn, {
      done: exactEuros(hl, Math.abs(l.done)),
      expected: exactEuros(hl, Math.abs(l.expected)),
    })}`;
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
      return () => this.openOver("income", incomeWindow(hl, range));
    if (WORDS[l.key] === "bill")
      return () =>
        this.openOver("bills", {
          ...billsWindow(hl, m, this.entityId()),
          title: `${this._label(l)}: ${exactEuros(hl, Math.abs(l.amount))}`,
          params: {
            entity: this.entityId(),
            filter: "all",
            rent: l.key === "rent",
          },
        });
    if (l.key === "savings")
      return () => this.openOver("savings", savingsDialog(hl));
    // Its amount can be 0: what moved there is what is behind it.
    const moved = l.key === "set_aside" ? l.done : l.amount;
    if (["spent", "own_accounts", "set_aside"].includes(l.key) && moved)
      return () =>
        this.openOver("payments", {
          title: `${this._label(l)}: ${exactEuros(hl, Math.abs(moved))}`,
          subtitle: this._detail(l, m, c.since),
          params: { ...range, line: l.key, person: l.person, name: l.name },
        });
    return undefined;
  }

  /** What explains the amount a day: spent today, a raise, a usual day. */
  private _around(m: DayBudget, c: Calculation): TemplateResult {
    const hl = this.hass;
    const { today, usualPerDay, belowUsual } = m;
    const raise = c.parts.length > 1 && c.parts.find((p) => p.income)?.income;
    const lines = [
      today.spent > 0 &&
        t(hl, "money.today.spent_of", {
          spent: exactEuros(hl, today.spent),
          budget: exactEuros(hl, today.budget),
        }),
      raise &&
        t(hl, "money.calc.raise", {
          person: raise.person,
          date: date(hl, raise.date),
        }),
      usualPerDay &&
        t(hl, "money.calc.usual", { amount: exactEuros(hl, usualPerDay) }),
      belowUsual &&
        t(hl, "money.calc.lasts", { date: date(hl, belowUsual.lastsUntil) }),
    ];
    return html`<div class="grid grid-cols-1 gap-1.5">
      ${lines.map((line) => (line ? this._note(line) : ""))}
    </div>`;
  }

  // ---- the result -----------------------------------------------------------

  private _result(label: string, value: string, tone: string): TemplateResult {
    return html`<div
      class="${cx("flex items-baseline justify-between gap-3 text-[15px]", tone)}"
    >
      <span class="min-w-0 text-ink">${label}</span>
      <span class="shrink-0 font-semibold tabular-nums">${value}</span>
    </div>`;
  }

  /** The same amount every day until payday. */
  private _perDay(c: Calculation): TemplateResult {
    const hl = this.hass;
    const [{ days, perDay }] = c.parts;
    return html`${this._result(
        t(hl, "money.calc.days_until", { date: date(hl, c.payday.date) }),
        `÷ ${days}`,
        "text-ink",
      )}
      <div
        class="flex items-baseline justify-between gap-3 border-t border-line pt-2.5"
      >
        <span class="text-[16px] font-semibold text-ink"
          >${t(hl, "money.calc.per_day_label")}</span
        >
        <span
          class="text-[28px] font-bold leading-none tabular-nums text-accent"
          >${exactEuros(hl, perDay)}</span
        >
      </div>`;
  }

  /** The days before and after an income each have their own amount. */
  private _parts(c: Calculation): TemplateResult {
    const hl = this.hass;
    return html`${c.parts.map((p) =>
      this._result(
        t(hl, "money.calc.range", {
          from: date(hl, p.start),
          to: date(hl, p.end),
          count: p.days,
        }),
        t(hl, "money.calc.per_day", { amount: exactEuros(hl, p.perDay) }),
        "text-accent",
      ),
    )}`;
  }
}
