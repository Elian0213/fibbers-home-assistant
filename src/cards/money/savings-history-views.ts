/* ================================================================== *
 * savings-history-views — the templates of fibbers-savings-history: the
 * SVG bar chart with a button per month over it, the tooltip, the legend,
 * the pinned month's figures and the visually hidden table. Pure functions
 * of their inputs; the element owns the state, the measuring and the CSS
 * (.chart, .slot, .tip, .sum). The bars are laid out by savings-model.ts.
 * ================================================================== */
import { html, nothing, svg, type TemplateResult } from "lit";

import { langOf, t } from "@shared/i18n";
import { cx } from "@shared/variants";
import type { HomeAssistant } from "@/types/home-assistant";

import { monthLabel, parseDay } from "./bank-format";
import { fmtAmount, signedEuro, swatch } from "./bank-views";
import { fmtEuro } from "./model";
import {
  compactEuro,
  historyBars,
  tipAnchor,
  type HistoryBar,
  type HistoryMode,
  type SavingsMonth,
} from "./savings-model";

type Hl = HomeAssistant | undefined;

const PREFIX = "money.savings";

// Out is a darker amber so it differs from the green in lightness too.
const OUT = "color-mix(in srgb, var(--color-amber) 65%, var(--color-card))";

const FILL: Record<HistoryBar["tone"], string> = {
  in: "var(--color-accent)",
  out: OUT,
  down: OUT,
};

const monthDate = (ym: string): Date => parseDay(`${ym}-01`);

// "jan", "feb" … under the bars.
const shortMonth = (hl: Hl, ym: string): string =>
  monthDate(ym)
    .toLocaleDateString(langOf(hl), { month: "short" })
    .replace(/\./g, "");

// "december 2026" in the tooltip and the summary.
const fullMonth = (hl: Hl, ym: string): string =>
  monthDate(ym).toLocaleDateString(langOf(hl), {
    month: "long",
    year: "numeric",
  });

/** In, out, net and balance of one month: label, value and the value's class. */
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

/** "december 2026: In +€ 500, Out −€ 100, Net +€ 400, Balance € 9.800". */
const monthLabelFull = (hl: Hl, m: SavingsMonth): string =>
  `${fullMonth(hl, m.month)}: ${figures(hl, m)
    .map(([label, value]) => `${label} ${value}`)
    .join(", ")}`;

/** The tooltip over month `i`, kept inside the chart at its edges. */
function tipView(
  hl: Hl,
  months: SavingsMonth[],
  i: number,
  width: number,
): TemplateResult {
  const m = months[i];
  const slot = width / months.length;
  const anchor = tipAnchor(i, months.length);
  const pos: Record<typeof anchor, string> = {
    start: `left:${Math.max(0, i * slot)}px`,
    end: `right:${Math.max(0, width - (i + 1) * slot)}px`,
    center: `left:${(i + 0.5) * slot}px`,
  };
  return html`<div
    aria-hidden="true"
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

/** What {@link chartView} draws, and what it reports back. */
export interface ChartOpts {
  months: SavingsMonth[];
  mode: HistoryMode;
  /** The chart's width and height in px. */
  width: number;
  height: number;
  /** Draw the value labels. */
  values: boolean;
  /** The pinned month, and the one hovered or focused (null: none). */
  pinned: number;
  hover: number | null;
  onHover: (i: number | null) => void;
  onPin: (i: number) => void;
}

/**
 * The bars at the measured pixel size (so text and strokes don't stretch),
 * a transparent button per month over them, the tooltip, and the month
 * names under them with the pinned one highlighted. The month buttons carry
 * the figures as their names; the tooltip is for the eye only.
 */
export function chartView(hl: Hl, o: ChartOpts): TemplateResult {
  const { months, width: w, height: h } = o;
  const slot = w / Math.max(1, months.length);
  const negative =
    o.mode === "net" && months.some((m) => Math.round(m.net) < 0);
  const pad = {
    top: o.values ? 16 : 4,
    bottom: o.values && negative ? 16 : 2,
  };
  const { bars, labels, zero } = historyBars(months, o.mode, w, h, pad);
  const lang = langOf(hl);
  const mark = o.hover ?? o.pinned;
  return html`<div class="grid gap-1.5">
    <div class="chart relative" style="height:${h}px">
      <svg
        viewBox="0 0 ${w} ${h}"
        width=${w}
        height=${h}
        class="block w-full overflow-visible"
        aria-hidden="true"
      >
        ${svg`<rect x=${mark * slot} y="0" width=${slot} height=${h} rx="8"
          fill="var(--color-card2)"></rect>`}
        ${bars.map(
          (b) =>
            svg`<rect x=${b.x} y=${b.y} width=${b.w} height=${b.h} rx="2"
              fill=${FILL[b.tone]}></rect>`,
        )}
        ${svg`<line x1="0" x2=${w} y1=${zero} y2=${zero}
          stroke="var(--color-line)" stroke-width="1"></line>`}
        ${
          o.values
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
              aria-label=${monthLabelFull(hl, m)}
              aria-pressed=${String(i === o.pinned)}
              @pointerenter=${() => o.onHover(i)}
              @pointerleave=${(e: PointerEvent) => {
                // A tap keeps its tooltip until the next tap or blur.
                if (e.pointerType !== "touch") o.onHover(null);
              }}
              @focus=${() => o.onHover(i)}
              @blur=${() => o.onHover(null)}
              @keydown=${(e: KeyboardEvent) => {
                if (e.key === "Escape") o.onHover(null);
              }}
              @click=${() => {
                o.onPin(i);
                o.onHover(i);
              }}
            ></button>`,
        )}
      </div>
      ${o.hover != null ? tipView(hl, months, o.hover, w) : nothing}
    </div>
    <div class="flex text-center text-[11px]" aria-hidden="true">
      ${months.map(
        (m, i) =>
          html`<span
            class="${cx(
              "min-w-0 flex-1 truncate",
              i === o.pinned ? "font-semibold text-ink" : "text-muted",
            )}"
            >${shortMonth(hl, m.month)}</span
          >`,
      )}
    </div>
  </div>`;
}

/** The legend: saved / taken out for net, in / out for in and out. */
export const legendView = (hl: Hl, mode: HistoryMode): TemplateResult =>
  html`<div
    class="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-ink2"
    aria-hidden="true"
  >
    ${
      mode === "flow"
        ? html`${swatch(FILL.in, t(hl, `${PREFIX}.in`))}
          ${swatch(FILL.out, t(hl, `${PREFIX}.out`))}`
        : html`${swatch(FILL.in, t(hl, `${PREFIX}.up`))}
          ${swatch(FILL.down, t(hl, `${PREFIX}.down`))}`
    }
  </div>`;

/** The pinned month's in, out, net and balance. */
export const summaryView = (hl: Hl, m: SavingsMonth): TemplateResult =>
  html`<div class="grid gap-1.5" aria-live="polite">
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

/** The months as a table, for screen readers only. */
export const tableView = (
  hl: Hl,
  months: SavingsMonth[],
  caption: string,
): TemplateResult =>
  html`<table class="sr-only">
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
