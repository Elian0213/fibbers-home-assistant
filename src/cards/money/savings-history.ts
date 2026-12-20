/* ================================================================== *
 * fibbers-savings-history — the savings account month by month, from the
 * `months` of fibbers-bridge's `sensor.household_savings`: net per month
 * around a zero line, or what went in and what came out. A native SVG bar
 * chart (savings-model.ts lays out the bars) with the same figures in a
 * visually hidden table for screen readers.
 * ================================================================== */
import { html, nothing, svg, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { segmented } from "@shared/ui";
import type {
  HassEntity,
  HomeAssistant,
  LovelaceCardEditor,
} from "@/types/home-assistant";

import { monthLabel } from "./bank-format";
import { bankNotice, fmtAmount } from "./bank-views";
import { fmtEuro } from "./model";
import { heading } from "./money-card";
import {
  historyBars,
  readSavings,
  type HistoryBar,
  type HistoryMode,
  type SavingsMonth,
} from "./savings-model";
import { SensorCard, type SensorCardConfig } from "./sensor-card";

const PREFIX = "money.savings";

const SCHEMA = [
  { name: "entity", selector: { entity: { domain: "sensor" } } },
  { name: "title", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
];

const W = 300;
const H = 120;

const FILL: Record<HistoryBar["tone"], string> = {
  in: "var(--color-accent)",
  out: "var(--color-amber)",
  down: "var(--color-amber)",
};

type Hl = HomeAssistant | undefined;

// "jan", "feb" … under the bars.
const shortMonth = (hl: Hl, ym: string): string =>
  monthLabel(hl, ym).split(" ")[0];

/** A legend swatch and its label. */
const key = (colour: string, label: string): TemplateResult =>
  html`<span class="flex items-center gap-1.5">
    <span
      class="h-2.5 w-2.5 rounded-[3px]"
      style="background:${colour}"
      aria-hidden="true"
    ></span
    >${label}
  </span>`;

/** The months as a table, for screen readers only. */
function table(
  hl: Hl,
  months: SavingsMonth[],
  caption: string,
): TemplateResult {
  return html`<table class="sr-only">
    <caption>
      ${caption}
    </caption>
    <thead>
      <tr>
        <th scope="col">${t(hl, `${PREFIX}.month`)}</th>
        <th scope="col">${t(hl, `${PREFIX}.in`)}</th>
        <th scope="col">${t(hl, `${PREFIX}.out`)}</th>
        <th scope="col">${t(hl, `${PREFIX}.net`)}</th>
        <th scope="col">${t(hl, `${PREFIX}.balance`)}</th>
      </tr>
    </thead>
    <tbody>
      ${months.map(
        (m) =>
          html`<tr>
            <th scope="row">${monthLabel(hl, m.month)}</th>
            <td>${fmtEuro(hl, m.in)}</td>
            <td>${fmtEuro(hl, m.out)}</td>
            <td>${fmtAmount(hl, m.net)}</td>
            <td>${fmtEuro(hl, m.balance)}</td>
          </tr>`,
      )}
    </tbody>
  </table>`;
}

/** Savings per month: net, or in and out, as bars. */
@customElement("fibbers-savings-history")
export class FibbersSavingsHistory extends SensorCard {
  protected readonly defaultEntity = "sensor.household_savings";

  protected readonly defaultIcon = "solar:chart-2-bold-duotone";

  protected readonly titleKey = `${PREFIX}.history`;

  @state() private _mode: HistoryMode = "net";

  static getStubConfig(): SensorCardConfig {
    return { type: "custom:fibbers-savings-history" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  private _chart(months: SavingsMonth[]): TemplateResult {
    const hl = this.hass;
    const { bars, zero } = historyBars(months, this._mode, W, H);
    return html`<div class="grid gap-1.5">
      <svg
        viewBox="0 0 ${W} ${H}"
        preserveAspectRatio="none"
        class="h-32 w-full overflow-visible"
        aria-hidden="true"
      >
        ${bars.map(
          (b) =>
            svg`<rect x=${b.x} y=${b.y} width=${b.w} height=${b.h} rx="2"
              fill=${FILL[b.tone]}></rect>`,
        )}
        ${svg`<line x1="0" x2=${W} y1=${zero} y2=${zero}
          stroke="var(--color-line)" stroke-width="1"
          vector-effect="non-scaling-stroke"></line>`}
      </svg>
      <div class="flex text-center text-[11px] text-muted" aria-hidden="true">
        ${months.map(
          (m) =>
            html`<span class="min-w-0 flex-1 truncate"
              >${shortMonth(hl, m.month)}</span
            >`,
        )}
      </div>
    </div>`;
  }

  /** Heading, the view switch, the bars and their legend. */
  protected content(st: HassEntity): TemplateResult {
    const hl = this.hass;
    const title = this.cardTitle();
    const s = readSavings(st.state, st.attributes);
    const head = heading(
      this.config.icon || this.defaultIcon,
      title,
      s
        ? html`<span class="flex-none text-[13px] tabular-nums text-ink2"
            >${fmtEuro(hl, s.balance)}</span
          >`
        : nothing,
    );
    if (!s?.months.length)
      return html`${head} ${bankNotice(t(hl, `${PREFIX}.empty`))}`;
    const flow = this._mode === "flow";
    return html`${head}
      ${segmented<HistoryMode>({
        options: [
          { value: "net", label: t(hl, `${PREFIX}.net_per_month`) },
          { value: "flow", label: t(hl, `${PREFIX}.in_out`) },
        ],
        value: this._mode,
        onSelect: (v) => {
          this._mode = v;
        },
        label: t(hl, `${PREFIX}.views`),
      })}
      ${this._chart(s.months)}
      <div
        class="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-ink2"
        aria-hidden="true"
      >
        ${
          flow
            ? html`${key(FILL.in, t(hl, `${PREFIX}.in`))}
              ${key(FILL.out, t(hl, `${PREFIX}.out`))}`
            : html`${key(FILL.in, t(hl, `${PREFIX}.up`))}
              ${key(FILL.down, t(hl, `${PREFIX}.down`))}`
        }
      </div>
      ${table(hl, s.months, title)}`;
  }
}
