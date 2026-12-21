/* ================================================================== *
 * fibbers-savings-history — the savings account month by month, from the
 * `months` of fibbers-bridge's `sensor.household_savings`: net per month
 * around a zero line, or what went in and what came out side by side. A
 * native SVG bar chart (savings-model.ts lays out the bars and their value
 * labels) drawn at the chart's measured pixel width.
 *
 * Each month is a real button over its bars: hover, focus or tap shows a
 * tooltip with the month's figures, a click pins the month in the summary
 * row under the legend. The value labels hide on cards under 360px. The
 * figures are also in a visually hidden table for screen readers.
 * ================================================================== */
import {
  css,
  html,
  nothing,
  svg,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { customElement, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { langOf, t } from "@shared/i18n";
import { segmented } from "@shared/ui";
import { cx } from "@shared/variants";
import type {
  HassEntity,
  HomeAssistant,
  LovelaceCardEditor,
} from "@/types/home-assistant";

import { monthLabel, parseDay } from "./bank-format";
import { bankNotice, fmtAmount, signedEuro } from "./bank-views";
import { fmtEuro, isoDay } from "./model";
import { heading, MoneyCard } from "./money-card";
import {
  compactEuro,
  defaultMonth,
  historyBars,
  readSavings,
  tipAnchor,
  type HistoryBar,
  type HistoryMode,
  type SavingsMonth,
} from "./savings-model";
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
const H = 150;
const W0 = 300;
/** Cards narrower than this hide the value labels. */
const LABELS_MIN = 360;
/** The narrowest month slot (px) that fits one label, and two side by side. */
const SLOT_NET = 22;
const SLOT_FLOW = 52;

// Out is a darker amber so it differs from the green in lightness too.
const OUT = "color-mix(in srgb, var(--color-amber) 65%, var(--color-card))";

const FILL: Record<HistoryBar["tone"], string> = {
  in: "var(--color-accent)",
  out: OUT,
  down: OUT,
};

type Hl = HomeAssistant | undefined;

// "jan", "feb" … under the bars.
const shortMonth = (hl: Hl, ym: string): string =>
  monthLabel(hl, ym).split(" ")[0];

// "december 2026" in the tooltip and the summary.
const fullMonth = (hl: Hl, ym: string): string =>
  parseDay(`${ym}-01`).toLocaleDateString(langOf(hl), {
    month: "long",
    year: "numeric",
  });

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

/** In, out, net and balance of one month as label/value pairs. */
function figures(hl: Hl, m: SavingsMonth): [string, string, string][] {
  return [
    [t(hl, `${PREFIX}.in`), signedEuro(hl, m.in), ""],
    [t(hl, `${PREFIX}.out`), signedEuro(hl, -m.out), ""],
    [
      t(hl, `${PREFIX}.net`),
      signedEuro(hl, m.net),
      m.net < 0 ? "text-amber" : "",
    ],
    [t(hl, `${PREFIX}.balance`), fmtEuro(hl, m.balance), ""],
  ];
}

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

  private _monthAria(m: SavingsMonth): string {
    const hl = this.hass;
    return `${fullMonth(hl, m.month)}: ${figures(hl, m)
      .map(([label, value]) => `${label} ${value}`)
      .join(", ")}`;
  }

  private _tip(
    months: SavingsMonth[],
    w: number,
  ): TemplateResult | typeof nothing {
    const i = this._hover;
    if (i == null || !months[i]) return nothing;
    const hl = this.hass;
    const m = months[i];
    const slot = w / months.length;
    const anchor = tipAnchor(i, months.length);
    const pos: Record<typeof anchor, string> = {
      start: `left:${Math.max(0, i * slot)}px`,
      end: `right:${Math.max(0, w - (i + 1) * slot)}px`,
      center: `left:${(i + 0.5) * slot}px`,
    };
    return html`<div
      id="tip"
      role="tooltip"
      aria-label=${fullMonth(hl, m.month)}
      class="${cx(
        "tip grid gap-1 rounded-[10px] border border-line bg-card2 px-3 py-2",
        "text-[12px] shadow-[0_4px_14px_rgba(0,0,0,.35)]",
        anchor,
      )}"
      style=${pos[anchor]}
    >
      <div class="font-semibold text-ink">${fullMonth(hl, m.month)}</div>
      ${figures(hl, m).map(
        ([label, value, cls]) =>
          html`<div class="flex justify-between gap-4">
            <span class="text-ink2">${label}</span
            ><span class="${cx("tabular-nums text-ink", cls)}">${value}</span>
          </div>`,
      )}
    </div>`;
  }

  private _chart(months: SavingsMonth[], pinned: number): TemplateResult {
    const hl = this.hass;
    const w = this._chartW || W0;
    const slot = w / Math.max(1, months.length);
    const values = this._showValues(slot);
    const net = this._mode === "net";
    const negative = net && months.some((m) => Math.round(m.net) < 0);
    const pad = {
      top: values ? 16 : 4,
      bottom: values && negative ? 16 : 2,
    };
    const { bars, labels, zero } = historyBars(months, this._mode, w, H, pad);
    const lang = langOf(hl);
    const mark = this._hover ?? pinned;
    return html`<div class="grid gap-1.5">
      <div class="chart relative" style="height:${H}px">
        <svg
          viewBox="0 0 ${w} ${H}"
          width=${w}
          height=${H}
          class="block w-full overflow-visible"
          aria-hidden="true"
        >
          ${svg`<rect x=${mark * slot} y="0" width=${slot} height=${H} rx="8"
            fill="var(--color-card2)"></rect>`}
          ${bars.map(
            (b) =>
              svg`<rect x=${b.x} y=${b.y} width=${b.w} height=${b.h} rx="2"
                fill=${FILL[b.tone]}></rect>`,
          )}
          ${svg`<line x1="0" x2=${w} y1=${zero} y2=${zero}
            stroke="var(--color-line)" stroke-width="1"></line>`}
          ${
            values
              ? labels.map(
                  (l) =>
                    svg`<text x=${l.x} y=${l.y} text-anchor="middle"
                      font-size="10" style="font-variant-numeric:tabular-nums"
                      fill=${l.zero ? "var(--color-muted)" : "var(--color-ink2)"}
                      >${compactEuro(l.value, lang)}</text>`,
                )
              : nothing
          }
        </svg>
        <div class="absolute inset-0 flex">
          ${months.map(
            (m, i) =>
              html`<button
                type="button"
                class="slot h-full min-h-11 min-w-0 flex-1 cursor-pointer rounded-[8px] border-0 bg-transparent p-0"
                aria-label=${this._monthAria(m)}
                aria-pressed=${String(i === pinned)}
                aria-describedby=${this._hover === i ? "tip" : nothing}
                @pointerenter=${() => {
                  this._hover = i;
                }}
                @pointerleave=${(e: PointerEvent) => {
                  // A tap keeps its tooltip until the next tap or blur.
                  if (e.pointerType !== "touch") this._hover = null;
                }}
                @focus=${() => {
                  this._hover = i;
                }}
                @blur=${() => {
                  this._hover = null;
                }}
                @keydown=${(e: KeyboardEvent) => {
                  if (e.key === "Escape") this._hover = null;
                }}
                @click=${() => {
                  this._pinned = i;
                  this._hover = i;
                }}
              ></button>`,
          )}
        </div>
        ${this._tip(months, w)}
      </div>
      <div class="flex text-center text-[11px]" aria-hidden="true">
        ${months.map(
          (m, i) =>
            html`<span
              class="${cx(
                "min-w-0 flex-1 truncate",
                i === pinned ? "font-semibold text-ink" : "text-muted",
              )}"
              >${shortMonth(hl, m.month)}</span
            >`,
        )}
      </div>
    </div>`;
  }

  /** The pinned month's figures, under the legend. */
  private _summary(m: SavingsMonth): TemplateResult {
    const hl = this.hass;
    return html`<div class="grid gap-1.5" aria-live="polite">
      <div class="text-[12px] font-semibold text-ink">
        ${fullMonth(hl, m.month)}
      </div>
      <dl class="sum">
        ${figures(hl, m).map(
          ([label, value, cls]) =>
            html`<div class="grid gap-0.5 rounded-[10px] bg-card2 px-3 py-2">
              <dt class="text-[11px] text-ink2">${label}</dt>
              <dd
                class="${cx("m-0 text-[14px] font-semibold tabular-nums text-ink", cls)}"
              >
                ${value}
              </dd>
            </div>`,
        )}
      </dl>
    </div>`;
  }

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
    const pinned =
      this._pinned != null && this._pinned < months.length
        ? this._pinned
        : defaultMonth(months, isoDay(new Date()));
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
      ${this._chart(months, pinned)}
      <p class="text-[12px] text-muted">${t(hl, `${PREFIX}.hint`)}</p>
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
      ${this._summary(months[pinned])} ${table(hl, months, title)}`;
  }
}
