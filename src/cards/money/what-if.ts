/* ================================================================== *
 * fibbers-what-if — what if we spend more or less? A slider over a few
 * daily amounts; for each, Fibbers Bridge's `bank_budget` says where the
 * savings end on the goal date and how far that is from the goal. All
 * amounts are asked in one call. Admin only, as the bridge's command is.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import type { BankBudgetResult, WhatIf } from "./bank-api";
import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { date, euros } from "./finance/format";
import { cardTitle, TONE } from "./finance/parts";
import { BridgeQuery } from "./finance/store";

export interface WhatIfConfig extends FinanceCardConfig {
  /** The daily amounts the slider offers, 1 to 10 (the bridge's limit). */
  per_day?: number[];
}

const PER_DAY = [20, 30, 40, 50, 60, 70, 80, 90, 100, 110];

const SCHEMA = [
  {
    name: "per_day",
    selector: { number: { min: 1, mode: "box", unit_of_measurement: "€" } },
    multiple: true,
  },
];

/** Where the savings end for another daily amount. */
@customElement("fibbers-what-if")
export class FibbersWhatIf extends FinanceCard<WhatIfConfig> {
  protected readonly grid = { rows: 4 };

  /** The slider's position; unset until the reader moves it. */
  @state() private _index?: number;

  private _query = new BridgeQuery(this, () =>
    this.config ? ["bank_budget", { per_day: this._amounts() }] : null,
  );

  static getStubConfig(): WhatIfConfig {
    return { type: "custom:fibbers-what-if" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** per_day, when set, is 1 to 10 amounts above zero. */
  protected configProblem(config: WhatIfConfig): string | null {
    const p = config.per_day;
    if (p == null) return null;
    const ok =
      Array.isArray(p) &&
      p.length >= 1 &&
      p.length <= 10 &&
      p.every((n) => typeof n === "number" && n > 0);
    return ok ? null : "per_day must be 1 to 10 amounts above zero";
  }

  /** None: the card re-renders for its query and a bank sync only. */
  protected watched(): string[] {
    return [];
  }

  private _amounts(): number[] {
    return [...(this.config.per_day ?? PER_DAY)].sort((a, b) => a - b);
  }

  /** The slider and where the savings end. */
  protected content(): TemplateResult {
    return this.withQuery(this._query, (r) =>
      r.goal && r.what_if.length
        ? this._whatIf(r)
        : this.empty(t(this.hass, "money.goal.no_goal")),
    );
  }

  private _whatIf(r: BankBudgetResult): TemplateResult {
    const hl = this.hass;
    const options = r.what_if;
    // Start on the most that still reaches the goal: the answer to "how much
    // more could we spend", without the card doing any sums.
    const fits = options.map((o) => o.difference >= 0).lastIndexOf(true);
    const i = Math.min(this._index ?? Math.max(0, fits), options.length - 1);
    const pick = options[i];
    return html`${cardTitle(t(hl, "money.whatif.title"))}
      <div class="grid grid-cols-1">
        <div class="flex items-baseline justify-between gap-3">
          <label for="per-day" class="text-[15px] text-ink2"
            >${t(hl, "money.whatif.label")}</label
          >
          <b class="shrink-0 text-[22px] tabular-nums text-ink"
            >${euros(hl, pick.per_day)}</b
          >
        </div>
        <input
          id="per-day"
          type="range"
          class="h-11 w-full [accent-color:var(--color-accent)]"
          min="0"
          max=${options.length - 1}
          step="1"
          .value=${String(i)}
          aria-valuetext=${t(hl, "money.whatif.per_day", {
            amount: euros(hl, pick.per_day),
          })}
          @input=${(e: Event) => {
            this._index = Number((e.target as HTMLInputElement).value);
          }}
        />
      </div>
      ${this._result(pick, r.goal?.goal_date ?? "")}`;
  }

  private _result(w: WhatIf, goalDate: string): TemplateResult {
    const hl = this.hass;
    const tone = TONE[w.difference >= 0 ? "good" : "reserved"].text;
    let verdict = t(hl, "money.whatif.exact");
    if (w.difference > 0)
      verdict = t(hl, "money.whatif.above", {
        amount: euros(hl, w.difference),
      });
    if (w.difference < 0)
      verdict = t(hl, "money.whatif.short", {
        amount: euros(hl, -w.difference),
      });
    return html`<div
      class="flex items-baseline justify-between gap-3"
      role="status"
    >
      <span class="text-[15px] text-ink2"
        >${t(hl, "money.whatif.on", { date: date(hl, goalDate) })}</span
      >
      <span class="text-right"
        ><b class="${cx("text-[28px] leading-tight tabular-nums", tone)}"
          >${euros(hl, w.projected)}</b
        >
        <span class="${cx("block text-[14px] font-semibold", tone)}"
          >${verdict}</span
        ></span
      >
    </div>`;
  }
}
