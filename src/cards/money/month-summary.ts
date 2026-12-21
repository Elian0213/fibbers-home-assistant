/* ================================================================== *
 * fibbers-month-summary — "What happened in February 2031?" The month the
 * Past page shows, in a verdict and three figures: what came in, what was
 * spent and what was saved, each against usual in words. Previous and next
 * move the whole page. Takes over the role of fibbers-bank-periods.
 * ================================================================== */
import { html, svg, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { isUnauthorized } from "./bank-api";
import { euros, signedEuros } from "./finance/format";
import { pill, TONE, usualTone, usualWord, type Tone } from "./finance/parts";
import {
  PastCard,
  type PastCardConfig,
  type PastView,
} from "./finance/past-card";
import type { SpendingMonth } from "./finance/spending";
import { BridgeQuery } from "./finance/store";

const SCHEMA = [
  {
    name: "basis",
    selector: { select: { options: ["month", "period"], mode: "dropdown" } },
  },
  { name: "count", selector: { number: { min: 1, max: 13, mode: "box" } } },
  { name: "group", selector: { text: {} } },
];

const VERDICT: Record<string, [string, Tone]> = {
  above: ["money.summary.heavy", "over"],
  below: ["money.summary.light", "good"],
  normal: ["money.summary.normal", "plain"],
};

const chevron = (d: string): TemplateResult =>
  html`<svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2.4"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    ${svg`<path d=${d}></path>`}
  </svg>`;

/** One month of the Past page in words and three figures. */
@customElement("fibbers-month-summary")
export class FibbersMonthSummary extends PastCard {
  protected readonly grid = { columns: 12, rows: 3 };

  // What came in is known per pay period only, and only to an admin.
  private _periods = new BridgeQuery(this, () =>
    this.config?.basis === "period"
      ? ["bank_periods", { count: this.config.count ?? 13 }]
      : null,
  );

  static getStubConfig(): PastCardConfig {
    return { type: "custom:fibbers-month-summary" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** The question with its verdict, the arrows and the three figures. */
  protected past({ months, index }: PastView): TemplateResult {
    const hl = this.hass;
    const m = months[index];
    const [verdict, tone] = m.partial
      ? ["money.usual.running", "plain" as Tone]
      : (VERDICT[m.spentFlag ?? "normal"] ?? VERDICT.normal);
    return html`<div
        class="flex flex-wrap items-center justify-between gap-2.5"
      >
        <div class="flex flex-wrap items-center gap-3">
          <h2 class="m-0 text-[20px] font-bold text-ink">
            ${t(hl, "money.summary.title", { month: this.monthName(m) })}
          </h2>
          ${pill(t(hl, verdict), tone)}
        </div>
        <div class="flex gap-2">
          ${this._step(months, index - 1, "money.summary.previous", "M15 6l-6 6 6 6")}
          ${this._step(months, index + 1, "money.summary.next", "M9 6l6 6-6 6")}
        </div>
      </div>
      <div class="grid grid-cols-1 gap-3 @[560px]:grid-cols-3">
        ${this._cameIn(m)}
        ${this._figure(
          t(hl, "money.summary.spent"),
          euros(hl, m.spent),
          usualTone(m.spentFlag),
          usualWord(hl, m.spentFlag),
        )}
        ${this._figure(
          t(hl, "money.summary.saved"),
          signedEuros(hl, m.saved),
          m.saved < 0 ? "over" : usualTone(m.savedFlag, true),
          usualWord(hl, m.savedFlag),
        )}
      </div>`;
  }

  private _step(
    months: SpendingMonth[],
    i: number,
    label: string,
    path: string,
  ): TemplateResult {
    const target = months[i];
    return html`<button
      type="button"
      class="${cx(
        "grid size-11 place-items-center rounded-[12px] border border-line bg-card2 text-ink",
        pressable({ hover: "bright" }),
        !target && "opacity-40",
      )}"
      aria-label=${t(this.hass, label)}
      ?disabled=${!target}
      @click=${() => target && this.month.select(target.key)}
    >
      ${chevron(path)}
    </button>`;
  }

  // Per pay period from bank_periods (admin only); the bridge does not
  // report a calendar month's income, so the card says so instead.
  private _cameIn(m: SpendingMonth): TemplateResult {
    const hl = this.hass;
    const label = t(hl, "money.summary.came_in");
    const q = this._periods;
    const period = q.value?.periods.find((p) => p.start === m.start);
    if (period)
      return this._figure(label, euros(hl, period.income), "plain", "");
    let hint = "";
    if (this.basis() === "month") hint = t(hl, "money.summary.came_in_hint");
    else if (q.error && isUnauthorized(q.error))
      hint = t(hl, "money.state.admin_only");
    return this._figure(label, t(hl, "money.state.unknown"), "plain", hint);
  }

  private _figure(
    label: string,
    value: string,
    tone: Tone,
    sub: string,
  ): TemplateResult {
    return html`<div class="rounded-[14px] bg-card2 p-3.5">
      <div class="text-[13px] text-ink2">${label}</div>
      <div
        class="${cx("mt-0.5 text-[26px] font-bold tabular-nums", TONE[tone].text)}"
      >
        ${value}
      </div>
      ${sub ? html`<div class="mt-0.5 text-[12.5px] text-ink2">${sub}</div>` : ""}
    </div>`;
  }
}
