/* ================================================================== *
 * savings-target-views — the presentational fragments of
 * fibbers-savings-target: balance against the goal, the needed / pace /
 * difference rows, the what-if control with its projection, the
 * needed-vs-pace line chart, the compact tile from the savings sensor and
 * the explain variant that shows how the projection adds up.
 * Pure functions of their inputs.
 * ================================================================== */
import { html, nothing, svg, type TemplateResult } from "lit";

import { t } from "@shared/i18n";
import { segmented } from "@shared/ui";
import { cx } from "@shared/variants";
import type { HomeAssistant } from "@/types/home-assistant";

import type { BankGoal, WhatIf } from "./bank-api";
import { longDate, monthLabel } from "./bank-format";
import {
  amountCls,
  listGroup,
  listRow,
  signedEuro,
  thinBar,
} from "./bank-views";
import { fmtEuro } from "./model";
import type { Savings, SavingsExplain } from "./savings-model";
import { linePath, type GoalChart } from "./savings-target-math";
import type { WhatIfChoice } from "./whatif";

type Hl = HomeAssistant | undefined;

/** The balance as the one big number, the goal beside it and a thin bar. */
export function goalHero(hl: Hl, g: BankGoal): TemplateResult {
  const label = t(hl, "finance.goal.progress", {
    pct: Math.round(g.progress_pct),
    count: g.paydays_left,
  });
  return html`<div class="grid gap-2">
    <div class="flex items-baseline justify-between gap-3">
      <span
        class="${cx(
          "text-[34px] font-semibold leading-none tabular-nums text-ink",
          amountCls(g.balance),
        )}"
        >${fmtEuro(hl, g.balance)}</span
      >
      <span class="text-[13px] tabular-nums text-muted"
        >${t(hl, "finance.of_goal", { goal: fmtEuro(hl, g.goal) })}</span
      >
    </div>
    ${thinBar(g.progress_pct / 100, label)}
    <div class="text-[12px] tabular-nums text-muted">${label}</div>
  </div>`;
}

/**
 * The compact tile: the balance, "of € 20.000 · 25 May 2027", a bar, and
 * where the current pace ends, amber with what is short when it falls short.
 */
export function savingsTile(hl: Hl, s: Savings): TemplateResult {
  const goal = s.goal ?? 0;
  const ofGoal = t(hl, "finance.of_goal", { goal: fmtEuro(hl, goal) });
  const pace =
    s.projected != null
      ? t(hl, "money.savings.pace", { amount: fmtEuro(hl, s.projected) })
      : "";
  const short =
    s.shortfall > 0
      ? t(hl, "money.savings.short", { amount: fmtEuro(hl, s.shortfall) })
      : "";
  return html`<div class="grid gap-2">
    <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
      <span
        class="${cx(
          "text-[28px] font-semibold leading-none tabular-nums text-ink",
          amountCls(s.balance),
        )}"
        >${fmtEuro(hl, s.balance)}</span
      >
      <span class="text-[13px] tabular-nums text-muted"
        >${s.goalDate ? `${ofGoal} · ${longDate(hl, s.goalDate)}` : ofGoal}</span
      >
    </div>
    ${thinBar(s.progressPct / 100, ofGoal)}
    ${
      pace || short
        ? html`<div
            class="${cx(
              "text-[12px] tabular-nums",
              short ? "text-amber" : "text-muted",
            )}"
          >
            ${[pace, short].filter(Boolean).join(" · ")}
          </div>`
        : nothing
    }
  </div>`;
}

/** Nodig per salaris, Verwacht in huidig tempo, Verschil. */
export const goalRows = (hl: Hl, g: BankGoal): TemplateResult =>
  listGroup([
    listRow(
      t(hl, "finance.goal.needed"),
      fmtEuro(hl, Math.max(0, g.needed_per_payday)),
    ),
    listRow(
      t(hl, "finance.goal.pace"),
      fmtEuro(hl, g.projected_at_current_pace),
      g.pace_per_day != null
        ? {
            sub: t(hl, "finance.goal.per_day", {
              amount: fmtEuro(hl, g.pace_per_day),
            }),
          }
        : {},
    ),
    listRow(t(hl, "finance.goal.difference"), signedEuro(hl, g.difference), {
      valueCls: amountCls(g.difference),
    }),
  ]);

// "€ 35: Dagbudget · € 42: Huidig tempo" — what the non-round choices are.
function choiceCaption(hl: Hl, choices: WhatIfChoice[]): string {
  return choices
    .filter((c) => c.kind !== "step")
    .map((c) => `${fmtEuro(hl, c.value)}: ${t(hl, `finance.whatif.${c.kind}`)}`)
    .join(" · ");
}

/** The what-if control and what the selected daily amount leads to. */
export function whatIfSection(
  hl: Hl,
  d: {
    goal: BankGoal;
    choices: WhatIfChoice[];
    selected: number | null;
    result: WhatIf | undefined;
    onSelect: (value: number) => void;
  },
): TemplateResult {
  if (!d.choices.length) return html``;
  const label = t(hl, "finance.goal.whatif");
  const caption = choiceCaption(hl, d.choices);
  return html`<div class="grid gap-2">
    <div class="text-[13px] font-medium text-ink2">${label}</div>
    ${segmented({
      options: d.choices.map((c) => ({
        value: String(c.value),
        label: fmtEuro(hl, c.value),
      })),
      value: d.selected == null ? undefined : String(d.selected),
      onSelect: (v) => d.onSelect(Number(v)),
      label,
    })}
    ${listGroup([
      listRow(
        t(hl, "finance.goal.saved_on", {
          date: longDate(hl, d.goal.goal_date),
        }),
        d.result ? fmtEuro(hl, d.result.projected) : "–",
      ),
      listRow(
        t(hl, "finance.goal.vs_goal"),
        d.result ? signedEuro(hl, d.result.difference) : "–",
        { valueCls: d.result ? amountCls(d.result.difference) : "" },
      ),
    ])}
    ${
      caption
        ? html`<div class="text-[12px] tabular-nums text-muted">
            ${caption}
          </div>`
        : nothing
    }
  </div>`;
}

const W = 300;
const H = 110;

// A short legend swatch: dashed for "Nodig", solid for "Huidig tempo".
const swatch = (dashed: boolean): TemplateResult =>
  html`<span
    class="${cx(
      "w-5 border-t-2",
      dashed ? "border-dashed border-ink2" : "border-accent",
    )}"
    aria-hidden="true"
  ></span>`;

/** Needed (dashed staircase) vs current pace (solid line), with a text legend. */
export function goalChartView(
  hl: Hl,
  g: BankGoal,
  chart: GoalChart,
): TemplateResult {
  const date = longDate(hl, g.goal_date);
  const summary = t(hl, "finance.goal.chart_label", {
    goal: fmtEuro(hl, g.goal),
    pace: fmtEuro(hl, g.projected_at_current_pace),
    date,
  });
  return html`<div class="grid gap-1.5">
    <div class="text-[13px] font-medium text-ink2">
      ${t(hl, "finance.goal.chart")}
    </div>
    <svg
      viewBox="0 0 ${W} ${H}"
      preserveAspectRatio="none"
      class="h-28 w-full overflow-visible"
      role="img"
      aria-label=${summary}
    >
      ${svg`<path d=${linePath(chart.needed, chart, W, H)} fill="none"
          stroke="var(--color-ink2)" stroke-width="1.5" stroke-dasharray="4 3"
          vector-effect="non-scaling-stroke"></path>
        <path d=${linePath(chart.pace, chart, W, H)} fill="none"
          stroke="var(--color-accent)" stroke-width="2"
          vector-effect="non-scaling-stroke"></path>`}
    </svg>
    <div class="flex justify-between text-[11px] tabular-nums text-muted">
      <span>${t(hl, "finance.goal.today")}</span><span>${date}</span>
    </div>
    <div class="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-ink2">
      <span class="flex items-center gap-1.5"
        >${swatch(true)}${t(hl, "finance.goal.legend_needed")}</span
      >
      <span class="flex items-center gap-1.5"
        >${swatch(false)}${t(hl, "finance.goal.legend_pace")}</span
      >
    </div>
  </div>`;
}

// The bar segments: saved, expected extra (a darker green) and short (amber
// stripes), so they differ in lightness and pattern, not only in hue.
const SEG_SAVED = "var(--color-accent)";
const SEG_EXTRA =
  "color-mix(in srgb, var(--color-accent) 50%, var(--color-card))";
const SEG_SHORT =
  "repeating-linear-gradient(135deg, var(--color-amber) 0 5px, color-mix(in srgb, var(--color-amber) 45%, var(--color-card)) 5px 10px)";

/** One figure of the sum: a label over a big amount. */
const sumTile = (
  label: string,
  value: string,
  cls = "text-ink",
): TemplateResult =>
  html`<div class="grid content-start gap-1 rounded-[12px] bg-card2 p-3">
    <div class="text-[12px] leading-snug text-ink2">${label}</div>
    <div
      class="${cx("text-[20px] font-semibold leading-tight tabular-nums", cls)}"
    >
      ${value}
    </div>
  </div>`;

/** A legend swatch with its label and amount. */
const segKey = (bg: string, label: string, value: string): TemplateResult =>
  html`<span class="flex items-center gap-1.5">
    <span
      class="h-2.5 w-2.5 flex-none rounded-[3px]"
      style="background:${bg}"
      aria-hidden="true"
    ></span>
    ${label}
    <span class="tabular-nums text-ink">${value}</span>
  </span>`;

/**
 * The explain variant: how "at this pace … · … short" adds up. Four tiles
 * (saved now + paydays × average = expected, goal − expected = short), a bar
 * scaled to the goal in three segments with a legend, and two short texts:
 * where the average comes from and what reaching the goal takes.
 */
export function explainView(hl: Hl, e: SavingsExplain): TemplateResult {
  const P = "money.savings.explain";
  const eur = (n: number): string => fmtEuro(hl, n);
  const date = e.goalDate ? longDate(hl, e.goalDate) : "";
  const goal = Math.max(1, e.goal);
  const savedW = Math.min(1, Math.max(0, e.saved) / goal);
  const extraW = Math.min(1 - savedW, Math.max(0, e.expectedExtra) / goal);
  const shortW = Math.max(0, 1 - savedW - extraW);
  const pct = (f: number): string => `${(f * 100).toFixed(2)}%`;
  const short = e.shortfall > 0;
  const barLabel = t(hl, `${P}.bar`, {
    saved: eur(e.saved),
    extra: eur(e.expectedExtra),
    short: eur(e.shortfall),
    goal: eur(e.goal),
  });
  const since = e.since ? monthLabel(hl, e.since) : "";
  return html`<div class="explain-tiles">
      ${sumTile(t(hl, `${P}.saved_now`), eur(e.saved))}
      ${sumTile(
        t(hl, `${P}.paydays`, { count: e.paydaysLeft, amount: eur(e.avg) }),
        `+${eur(e.expectedExtra)}`,
      )}
      ${sumTile(
        date ? t(hl, `${P}.expected_on`, { date }) : t(hl, `${P}.expected`),
        eur(e.projected),
      )}
      ${
        short
          ? sumTile(t(hl, `${P}.short`), eur(e.shortfall), "text-amber")
          : sumTile(t(hl, `${P}.on_track`), eur(0))
      }
    </div>
    <div class="grid gap-2">
      <div
        class="flex h-3 w-full overflow-hidden rounded-full bg-track"
        role="img"
        aria-label=${barLabel}
      >
        <div style="width:${pct(savedW)};background:${SEG_SAVED}"></div>
        <div style="width:${pct(extraW)};background:${SEG_EXTRA}"></div>
        ${
          short
            ? html`<div
                style="width:${pct(shortW)};background:${SEG_SHORT}"
              ></div>`
            : nothing
        }
      </div>
      <div
        class="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-ink2"
        aria-hidden="true"
      >
        ${segKey(SEG_SAVED, t(hl, `${P}.key_saved`), eur(e.saved))}
        ${segKey(SEG_EXTRA, t(hl, `${P}.key_extra`), eur(e.expectedExtra))}
        ${
          short
            ? segKey(SEG_SHORT, t(hl, `${P}.key_short`), eur(e.shortfall))
            : nothing
        }
        <span class="ml-auto tabular-nums"
          >${t(hl, `${P}.key_goal`, { amount: eur(e.goal) })}</span
        >
      </div>
    </div>
    <div class="grid gap-3 text-[13px] leading-relaxed text-ink2">
      <div class="grid gap-0.5">
        <h3 class="m-0 text-[13px] font-semibold text-ink">
          ${t(hl, `${P}.avg_title`, { amount: eur(e.avg) })}
        </h3>
        <p class="m-0 tabular-nums">
          ${t(hl, since ? `${P}.avg_body` : `${P}.avg_body_nosince`, {
            since,
            in: eur(e.totalIn),
            out: eur(e.totalOut),
          })}
          ${
            e.withdrawnThisMonth > 0
              ? t(hl, `${P}.withdrawn`, { amount: eur(e.withdrawnThisMonth) })
              : t(hl, `${P}.withdrawn_none`)
          }
        </p>
      </div>
      <div class="grid gap-0.5">
        <h3 class="m-0 text-[13px] font-semibold text-ink">
          ${t(hl, `${P}.need_title`)}
        </h3>
        <p class="m-0 tabular-nums">
          ${
            e.paydaysLeft > 0
              ? t(hl, e.moreThanNow > 0 ? `${P}.need_more` : `${P}.need_ok`, {
                  goal: eur(e.goal),
                  saved: eur(e.saved),
                  count: e.paydaysLeft,
                  needed: eur(e.needed),
                  more: eur(e.moreThanNow),
                  avg: eur(e.avg),
                })
              : t(hl, `${P}.no_paydays`, { date })
          }
        </p>
      </div>
    </div>`;
}
