/* ================================================================== *
 * savings-target-views — the presentational fragments of
 * fibbers-savings-target: balance against the goal, the needed / pace /
 * difference rows, the what-if control with its projection, the
 * needed-vs-pace line chart, and the compact tile from the savings sensor.
 * Pure functions of their inputs.
 * ================================================================== */
import { html, nothing, svg, type TemplateResult } from "lit";

import { t } from "@shared/i18n";
import { segmented } from "@shared/ui";
import { cx } from "@shared/variants";
import type { HomeAssistant } from "@/types/home-assistant";

import type { BankGoal, WhatIf } from "./bank-api";
import { longDate } from "./bank-format";
import {
  amountCls,
  listGroup,
  listRow,
  signedEuro,
  thinBar,
} from "./bank-views";
import { fmtEuro } from "./model";
import type { Savings } from "./savings-model";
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
