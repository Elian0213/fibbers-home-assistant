/* ================================================================== *
 * fibbers-savings-history — the savings account month by month, from the
 * `months` of fibbers-bridge's `sensor.household_savings`: net per month
 * around a zero line, or what went in and what came out side by side, with
 * each bar's value on it.
 *
 * Each month is a real button over its bars: hover, focus or tap shows a
 * tooltip with the month's figures, a click pins the month in the summary
 * row under the legend. The value labels hide on cards under 360px and
 * where a month is too narrow for them. The element owns the state and
 * measures the chart; templates in savings-history-views.ts, the bar
 * layout in savings-model.ts.
 * ================================================================== */
import {
  css,
  html,
  nothing,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { customElement, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { segmented } from "@shared/ui";
import type { HassEntity, LovelaceCardEditor } from "@/types/home-assistant";

import { bankNotice } from "./bank-views";
import { fmtEuro, isoDay } from "./model";
import { heading, MoneyCard } from "./money-card";
import {
  chartView,
  legendView,
  summaryView,
  tableView,
} from "./savings-history-views";
import { defaultMonth, readSavings, type HistoryMode } from "./savings-model";
import { SensorCard, type SensorCardConfig } from "./sensor-card";

const PREFIX = "money.savings";

export interface SavingsHistoryConfig extends SensorCardConfig {
  /** Draw each bar's value on the chart (default true). */
  show_values?: boolean;
}

const SCHEMA = [
  { name: "entity", selector: { entity: { domain: "sensor" } } },
  { name: "title", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
  { name: "show_values", selector: { boolean: {} } },
];

/** Chart height in px, and the width used until the chart is measured. */
const CHART_H = 150;
const CHART_W0 = 300;
/** Cards narrower than this hide the value labels. */
const LABELS_MIN = 360;
/** The narrowest month slot (px) that fits one label, and two side by side. */
const SLOT_NET = 22;
const SLOT_FLOW = 52;

/** Savings per month: net, or in and out, as bars. */
@customElement("fibbers-savings-history")
export class FibbersSavingsHistory extends SensorCard<SavingsHistoryConfig> {
  protected readonly defaultEntity = "sensor.household_savings";

  protected readonly defaultIcon = "solar:chart-2-bold-duotone";

  protected readonly titleKey = `${PREFIX}.history`;

  @state() private _mode: HistoryMode = "net";

  /** The month under the pointer or keyboard focus (its tooltip shows). */
  @state() private _hover: number | null = null;

  /** The month clicked last; null shows the current month. */
  @state() private _pinned: number | null = null;

  /** The chart's and the card's measured widths; 0 until measured. */
  @state() private _chartW = 0;

  @state() private _cardW = 0;

  private _ro?: ResizeObserver;

  private _observed?: Element | null;

  static getStubConfig(): SavingsHistoryConfig {
    return { type: "custom:fibbers-savings-history", show_values: true };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  static styles = [
    ...MoneyCard.styles,
    css`
      .tip {
        position: absolute;
        top: 0;
        z-index: 1;
        pointer-events: none;
        min-width: 150px;
      }
      .tip.center {
        transform: translateX(-50%);
      }
      .sum {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
        margin: 0;
      }
      @container (min-width: 440px) {
        .sum {
          grid-template-columns: repeat(4, minmax(0, 1fr));
        }
      }
      .slot:focus-visible {
        outline: 2px solid var(--color-accent);
        outline-offset: -2px;
      }
    `,
  ];

  connectedCallback(): void {
    super.connectedCallback();
    if (typeof ResizeObserver === "undefined") return;
    this._ro = new ResizeObserver((entries) => {
      entries.forEach((e) => {
        const w = Math.round(e.contentRect.width);
        if (e.target === this) this._cardW = w;
        else this._chartW = w;
      });
    });
    this._ro.observe(this);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._ro?.disconnect();
    this._ro = undefined;
    this._observed = null;
  }

  // Measure the chart box once it is rendered (or re-rendered after a notice).
  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    const box = this.renderRoot.querySelector(".chart");
    if (!this._ro || box === this._observed) return;
    if (this._observed) this._ro.unobserve(this._observed);
    if (box) this._ro.observe(box);
    this._observed = box;
  }

  // Labels on cards of 360px and up, and only where a month's slot fits them:
  // one label per month for net, two side by side for in and out.
  private _showValues(slot: number): boolean {
    if (this.config.show_values === false) return false;
    if (this._cardW > 0 && this._cardW < LABELS_MIN) return false;
    return slot >= (this._mode === "net" ? SLOT_NET : SLOT_FLOW);
  }

  private _onHover = (i: number | null): void => {
    this._hover = i;
  };

  private _onPin = (i: number): void => {
    this._pinned = i;
  };

  /** Heading, the view switch, the bars, their legend and the pinned month. */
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
    const { months } = s;
    // Indexes from before the months changed may point past the end.
    const inRange = (i: number | null): i is number =>
      i != null && i < months.length;
    const pinned = inRange(this._pinned)
      ? this._pinned
      : defaultMonth(months, isoDay(new Date()));
    const width = this._chartW || CHART_W0;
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
      ${chartView(hl, {
        months,
        mode: this._mode,
        width,
        height: CHART_H,
        values: this._showValues(width / months.length),
        pinned,
        hover: inRange(this._hover) ? this._hover : null,
        onHover: this._onHover,
        onPin: this._onPin,
      })}
      <p class="text-[12px] text-muted">${t(hl, `${PREFIX}.hint`)}</p>
      ${legendView(hl, this._mode)} ${summaryView(hl, months[pinned])}
      ${tableView(hl, months, title)}`;
  }
}
