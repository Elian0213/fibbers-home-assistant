/* ================================================================== *
 * fibbers-finance-why — the "Why this amount?" dialog of fibbers-today:
 * the bridge's sum from what comes in this period to the amount per day,
 * then today's budget, what was spent and what is left. A line opens what
 * is in it. With a bridge that has no `calculation`, only today and the
 * bridge's explanation in words.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";

import type { CalcLine, CalcPart, Calculation } from "../finance/calculation";
import { readDayBudget, type DayBudget } from "../finance/day-budget";
import type { DialogKind } from "../finance/dialog";
import { DialogBody } from "../finance/dialog-body";
import { date, euros, signedEuros } from "../finance/format";
import { messageText, readable } from "../finance/labels";
import { chevron, sectionTitle, sumRow, TONE } from "../finance/parts";

// How a line says what is done and what is still to come.
const WORDS: Record<string, "income" | "bill" | "move"> = {
  salary: "income",
  allowance: "income",
  other_income: "income",
  rent: "bill",
  fixed_costs: "bill",
  savings: "move",
};

/** Why today's amount is what it is. */
@customElement("fibbers-finance-why")
export class FibbersFinanceWhy extends DialogBody {
  protected readonly defaultEntity = "sensor.household_day_budget";

  /** The sum and today, or today with the explanation. */
  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const hl = this.hass;
      const m = readDayBudget(st.attributes);
      if (!m) return this.empty(t(hl, "money.today.empty"));
      const c = m.calculation;
      if (!c) return html`${this._today(m)} ${this._explanation(m)}`;
      return html`${this._section(c, "in", m.today.date)}
        ${sumRow(t(hl, "money.calc.total_in"), euros(hl, c.totalIn), "plain", true)}
        ${this._section(c, "out", m.today.date)}
        ${sumRow(
          t(hl, "money.calc.remaining"),
          euros(hl, c.remaining),
          c.remaining < 0 ? "over" : "good",
          true,
        )}
        ${this._perDay(c)}
        <section class="grid gap-2 pt-2">
          ${sectionTitle(t(hl, "money.calc.today"))} ${this._today(m)}
          ${m.explanation?.key === "over_budget" ? this._explanation(m) : ""}
        </section>`;
    });
  }

  // ---- today ----------------------------------------------------------------

  private _today({ today }: DayBudget): TemplateResult {
    const hl = this.hass;
    return html`${sumRow(t(hl, "money.why.budget"), euros(hl, today.budget))}
    ${sumRow(t(hl, "money.why.spent"), signedEuros(hl, -today.spent), "over")}
    ${sumRow(t(hl, "money.why.left"), euros(hl, today.left), today.left < 0 ? "over" : "good", true)}`;
  }

  private _explanation(m: DayBudget): TemplateResult | string {
    return m.explanation
      ? this._note(messageText(this.hass, "explanation", m.explanation))
      : "";
  }

  private _note(text: string): TemplateResult {
    return html`<p class="m-0 text-[14px] leading-normal text-ink2">
      ${text}
    </p>`;
  }

  // ---- the sum --------------------------------------------------------------

  private _section(
    c: Calculation,
    section: CalcLine["section"],
    today: string,
  ): TemplateResult {
    const lines = c.lines.filter((l) => l.section === section);
    return html`<section class="grid gap-1">
      ${sectionTitle(t(this.hass, `money.calc.${section}`))}
      <ul class="m-0 list-none p-0">
        ${lines.map(
          (l) =>
            html`<li class="border-b border-line last:border-b-0">
              ${this._line(l, c, today)}
            </li>`,
        )}
      </ul>
    </section>`;
  }

  private _line(l: CalcLine, c: Calculation, today: string): TemplateResult {
    const hl = this.hass;
    const label = this._label(l);
    const open = this._opens(l, c, today);
    const content = html`<span class="min-w-0 flex-1">
        <span class="block text-[15px] font-medium text-ink">${label}</span>
        <span class="block text-[13px] text-ink2"
          >${this._detail(l, c.since)}</span
        >
      </span>
      <span class="shrink-0 text-[15px] font-semibold tabular-nums text-ink"
        >${signedEuros(hl, l.amount)}</span
      >
      <span class="flex w-4 shrink-0 justify-end text-ink2" aria-hidden="true"
        >${open ? chevron("M9 6l6 6-6 6") : ""}</span
      >`;
    const row =
      "flex min-h-[var(--fib-hit)] w-full items-center gap-2.5 py-2 text-left";
    if (!open) return html`<div class=${row}>${content}</div>`;
    return html`<button
      type="button"
      class=${cx(row, pressable({ hover: "bright" }))}
      @click=${() =>
        this.openOver(open.kind, {
          title: `${label}: ${euros(hl, Math.abs(l.amount))}`,
          subtitle: open.subtitle,
          params: open.params,
        })}
    >
      ${content}
    </button>`;
  }

  private _label(l: CalcLine): string {
    const hl = this.hass;
    const person = l.person ?? "";
    if (l.key === "salary") return t(hl, "money.income.salary", { person });
    if (l.key === "allowance")
      return t(hl, "money.income.allowance", {
        name: messageText(hl, "allowance", { key: l.name ?? "toeslag" }),
        person,
      });
    const path = `money.calc.line.${l.key}`;
    const text = t(hl, path);
    // A newer bridge can have a line without words here; the sum needs it.
    return text === path ? readable(l.key) : text;
  }

  // What is done (✓) and what is still expected (○), each with its date, in
  // words: the marks only repeat them.
  private _detail(l: CalcLine, since: string): TemplateResult | string {
    const hl = this.hass;
    const words = WORDS[l.key];
    if (!words) {
      const path = `money.calc.detail.${l.key}`;
      const text = t(hl, path, { date: date(hl, since) });
      return text === path ? "" : text;
    }
    const both = !!l.done && !!l.expected;
    const says = (what: string, n: number, on: string | null): string => {
      const text = t(hl, `money.calc.${words}.${what}`, {
        date: on ? date(hl, on) : "",
      });
      return both ? `${euros(hl, Math.abs(n))} ${text}` : text;
    };
    const back = words === "move" && l.done > 0;
    return html`${
      l.done
        ? html`<span class="whitespace-nowrap"
              ><span aria-hidden="true">✓ </span>${says(
                back ? "back" : "done",
                l.done,
                l.doneOn,
              )}</span
            >${both ? ", " : ""}`
        : ""
    }${
      l.expected
        ? html`<span class="whitespace-nowrap"
            ><span aria-hidden="true">○ </span>${says(
              l.late ? "late" : "expected",
              l.expected,
              l.expectedOn,
            )}</span
          >`
        : ""
    }`;
  }

  // The dialog that shows what is in a line; none for what was already there.
  private _opens(
    l: CalcLine,
    c: Calculation,
    today: string,
  ): {
    kind: DialogKind;
    subtitle?: string;
    params: Record<string, unknown>;
  } | null {
    const range = { start: c.since, end: today };
    const subtitle = t(this.hass, "money.calc.payments", {
      date: date(this.hass, c.since),
    });
    if (WORDS[l.key] === "income")
      return { kind: "income", params: { ...range, basis: "period" } };
    if (WORDS[l.key] === "bill")
      return {
        kind: "bills",
        params: {
          entity: this.entityId(),
          filter: "all",
          rent: l.key === "rent",
        },
      };
    if (l.key === "savings") return { kind: "savings", params: {} };
    if (l.key === "spent")
      return {
        kind: "payments",
        subtitle,
        params: { ...range, filter: "out" },
      };
    if (l.key === "own_accounts")
      return { kind: "payments", params: { ...range, filter: "transfers" } };
    return null;
  }

  // ---- the days -------------------------------------------------------------

  private _perDay(c: Calculation): TemplateResult {
    const hl = this.hass;
    const until = t(
      hl,
      c.payday.person ? "money.calc.until_salary" : "money.calc.until",
      { person: c.payday.person, date: date(hl, c.payday.date) },
    );
    if (c.remaining <= 0)
      return this._note(
        t(hl, "money.calc.nothing", { date: date(hl, c.payday.date) }),
      );
    if (c.parts.length === 1)
      return this._part(
        `÷ ${t(hl, "money.calc.days", { count: c.parts[0].days })}`,
        until,
        c.parts[0],
      );
    const raise = c.parts.find((p) => p.income)?.income;
    return html`${c.parts.map((p) =>
      this._part(
        p.start === p.end
          ? date(hl, p.start)
          : `${date(hl, p.start)} – ${date(hl, p.end)}`,
        t(hl, "money.calc.days", { count: p.days }),
        p,
      ),
    )}
    ${
      raise
        ? this._note(
            t(hl, "money.calc.raise", {
              person: raise.person,
              date: date(hl, raise.date),
            }),
          )
        : ""
    }`;
  }

  private _part(title: string, sub: string, p: CalcPart): TemplateResult {
    const hl = this.hass;
    return html`<div class="flex items-baseline justify-between gap-3">
      <span class="min-w-0">
        <span class="block text-[15px] font-medium text-ink">${title}</span>
        <span class="block text-[13px] text-ink2">${sub}</span>
      </span>
      <span
        class="${cx("shrink-0 text-[17px] font-bold tabular-nums", TONE.good.text)}"
        >${t(hl, "money.calc.per_day", { amount: euros(hl, p.perDay) })}</span
      >
    </div>`;
  }
}
