/* ================================================================== *
 * fibbers-insights — "How is it going?" The day budget sensor's
 * `insights`: the last seven full days against a usual day, what goes well
 * and what to watch. The bridge picks the lines and their order; each
 * opens the window or page behind it.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { runAction, type ActionConfig } from "@shared/actions";
import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { numOr, str } from "./finance/attrs";
import { readDayBudget, type DayBudget } from "./finance/day-budget";
import { openFinanceDialog } from "./finance/dialog-body";
import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import {
  date,
  euros,
  monthLong,
  monthName,
  signedEuros,
  weekday,
} from "./finance/format";
import { icon, type IconName } from "./finance/icons";
import {
  underUsual,
  type InsightLine,
  type Insights,
  type PastDay,
} from "./finance/insights";
import { midSentence } from "./finance/labels";
import { TONE, type Tone } from "./finance/parts";
import { savingsDialog } from "./finance/savings";
import { billsWindow } from "./finance/windows";

export interface InsightsConfig extends FinanceCardConfig {
  /** Where the open questions lead, usually the Accounts page. */
  tap_action?: ActionConfig;
}

const SCHEMA = [
  { name: "entity", selector: { entity: { domain: "sensor" } } },
  { name: "tap_action", selector: { ui_action: {} } },
];

/** A line in words. */
interface Words {
  icon: IconName;
  text: string;
  value: string;
}

/** The last week, what goes well and what to watch. */
@customElement("fibbers-insights")
export class FibbersInsights extends FinanceCard<InsightsConfig> {
  protected readonly grid = { rows: 6 };

  protected readonly defaultEntity = "sensor.household_day_budget";

  protected readonly surfaceClass = "";

  static getStubConfig(): InsightsConfig {
    return { type: "custom:fibbers-insights" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** The week, then the lines that are there. */
  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const m = readDayBudget(st.attributes);
      if (!m?.insights) return this.empty(t(this.hass, "money.state.unknown"));
      const { good, watch } = m.insights;
      return html`<div class="flex h-full flex-col justify-between gap-4">
        ${this._week(m.insights)}
        ${this._list(m, "money.insights.good", good, "good")}
        ${this._list(m, "money.insights.watch", watch, "reserved")}
      </div>`;
    });
  }

  private _week({ streak, days, perDay }: Insights): TemplateResult {
    const hl = this.hass;
    const row = streak >= 2;
    const count = row
      ? streak
      : days.filter((d) => underUsual(d, perDay)).length;
    return html`<div class="grid grid-cols-1 gap-3">
      <h2 class="m-0 text-[20px] font-bold leading-tight">
        ${t(hl, row ? "money.insights.streak" : "money.insights.week", {
          count,
          amount: euros(hl, perDay),
        })}
      </h2>
      <ol class="m-0 grid list-none grid-cols-7 p-0">
        ${days.map((d) => this._day(d, perDay))}
      </ol>
    </div>`;
  }

  private _day(d: PastDay, perDay: number): TemplateResult {
    const hl = this.hass;
    const under = underUsual(d, perDay);
    const mark = under
      ? icon("check", { size: 16, stroke: 3 })
      : html`<span
          class="h-0.5 w-2.5 rounded-full bg-current"
          aria-hidden="true"
        ></span>`;
    return html`<li
      class="flex flex-col items-center gap-1.5 text-[13px] text-ink2"
    >
      <span
        class="${cx(
          "grid size-8 place-items-center rounded-full",
          under ? "bg-accent text-bg" : "bg-track text-ink2",
        )}"
        >${d.known ? mark : ""}<span class="sr-only"
          >${d.known ? euros(hl, d.spent) : t(hl, "money.state.unknown")}</span
        ></span
      >${weekday(hl, d.date)}
    </li>`;
  }

  private _list(
    m: DayBudget,
    title: string,
    lines: InsightLine[],
    tone: Tone,
  ): TemplateResult | string {
    const rows = lines.flatMap((l) => {
      const words = this._words(l);
      return words ? [this._line(words, tone, this._opens(m, l, words))] : [];
    });
    if (!rows.length) return "";
    return html`<div>
      <h3 class="${cx("m-0 text-[13px] font-semibold", TONE[tone].text)}">
        ${t(this.hass, title)}
      </h3>
      <ul class="m-0 grid list-none grid-cols-1 p-0">
        ${rows}
      </ul>
    </div>`;
  }

  private _line(
    words: Words,
    tone: Tone,
    open: (() => void) | null,
  ): TemplateResult {
    const cls =
      "flex min-h-[var(--fib-hit)] w-full items-center gap-3 border-0 bg-transparent p-0 text-left text-ink";
    const inner = html`${icon(words.icon, { size: 20, cls: TONE[tone].text })}
      <span class="min-w-0 flex-1 text-[15px] break-words leading-snug"
        >${words.text}</span
      >
      <b class="shrink-0 text-[15px] font-bold tabular-nums"
        >${words.value}</b
      >`;
    return html`<li>
      ${
        open
          ? html`<button
              type="button"
              class="${cx(cls, pressable({ hover: "bright" }))}"
              @click=${open}
            >
              ${inner}
            </button>`
          : html`<div class="${cls}">${inner}</div>`
      }
    </li>`;
  }

  /** A line in words, or null for a kind a newer bridge added. */
  private _words({ kind, params }: InsightLine): Words | null {
    const hl = this.hass;
    const amount = numOr(params.amount, 0);
    const category = midSentence(str(params.label));
    const say = (key: string, vars: Record<string, unknown> = {}): string =>
      t(hl, `money.insights.${key}`, vars);
    switch (kind) {
      case "saved":
        return {
          icon: "toSavings",
          text: say("saved"),
          value: signedEuros(hl, amount),
        };
      case "month_less":
        return {
          icon: "down",
          text: say("month_less", {
            category,
            month: monthName(hl, str(params.month)),
          }),
          value: signedEuros(hl, amount),
        };
      case "late":
        return {
          icon: "warning",
          text: say("late", { name: params.name, count: params.days }),
          value: euros(hl, amount),
        };
      case "bills_short":
        return {
          icon: "warning",
          text: say("bills_short", { date: date(hl, str(params.date)) }),
          value: euros(hl, amount),
        };
      case "month_more":
        return {
          icon: "up",
          text: t(hl, "money.standouts.above", { category }),
          value: signedEuros(hl, amount),
        };
      case "questions":
        return {
          icon: "question",
          text: say("ask"),
          value: String(params.count),
        };
      default:
        return null;
    }
  }

  /** Opens what is behind a line; null when that is nowhere to be found. */
  private _opens(
    m: DayBudget,
    { opens, params }: InsightLine,
    { text }: Words,
  ): (() => void) | null {
    const hl = this.hass;
    const action = this.config.tap_action;
    switch (opens) {
      case "savings":
        return () => openFinanceDialog(this, "savings", savingsDialog(hl));
      case "bills":
        return () =>
          openFinanceDialog(this, "bills", billsWindow(hl, m, this.entityId()));
      case "category":
        return () =>
          openFinanceDialog(this, "category", {
            title: text,
            subtitle: monthLong(hl, str(params.month)),
            params: {
              category: params.category,
              start: params.start,
              end: params.end,
              basis: "month",
            },
          });
      case "accounts":
        return action ? () => runAction(action, hl, this) : null;
      default:
        return null;
    }
  }
}
