/* ================================================================== *
 * fibbers-savings-forecast — savings from now to August next year under every
 * plan: the selected plan bold, the others faint, the goals as dashed lines, a
 * dot where a line reaches a goal, and one sentence saying what it means.
 * ================================================================== */
import { html, svg, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import {
  FINANCE_SCHEMA,
  fmtEuro,
  fmtMonth,
  goalNames,
  type FinanceConfig,
  type FinanceModel,
} from "./model";
import { MoneyCard, heading } from "./money-card";
import { forecast, forecastEnd, reachesOn, type ForecastPoint } from "./period";

/** Savings under every plan until August next year. */
@customElement("fibbers-savings-forecast")
export class FibbersSavingsForecast extends MoneyCard {
  static getStubConfig(): FinanceConfig {
    return { type: "custom:fibbers-savings-forecast" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(FINANCE_SCHEMA);
  }

  // One sentence for the selected plan: when it reaches the first milestone, and
  // how much sooner another plan would.
  private _sentence(
    m: FinanceModel,
    lines: { plan: string; pts: ForecastPoint[] }[],
    end: Date,
  ): string {
    const hl = this.hass;
    const goal = m.goals[0];
    const name = goalNames(hl, this.config).levels[0];
    const mine = lines.find((l) => l.plan === m.plan)!;
    const at = reachesOn(mine.pts, goal);
    if (!at)
      return t(hl, "finance.forecast_never", {
        plan: m.plan,
        name,
        month: fmtMonth(hl, end),
      });
    const faster = lines
      .filter((l) => l.plan !== m.plan)
      .map((l) => ({ plan: l.plan, at: reachesOn(l.pts, goal) }))
      .filter((l): l is { plan: string; at: Date } => !!l.at && l.at < at)
      .sort((a, b) => a.at.getTime() - b.at.getTime())[0];
    const base = t(hl, "finance.forecast_reach", {
      plan: m.plan,
      name,
      month: fmtMonth(hl, at),
    });
    if (!faster) return base;
    const months =
      (at.getFullYear() - faster.at.getFullYear()) * 12 +
      at.getMonth() -
      faster.at.getMonth();
    return `${base} ${t(hl, "finance.forecast_faster", { plan: faster.plan, count: months })}`;
  }

  protected body(m: FinanceModel): TemplateResult {
    const hl = this.hass;
    const end = forecastEnd(m.now);
    const lines = m.plans.map((plan) => ({
      plan,
      pts: forecast(m.savings, m.savingFor(plan), m.now, end),
    }));
    const { levels } = goalNames(hl, this.config);
    const goals = m.goals
      .map((v, i) => ({ name: levels[i], v }))
      .filter((g) => g.v > 0);
    const values = lines.flatMap((l) => l.pts.map((p) => p.value));
    const n = lines[0]?.pts.length || 1;
    // The y-axis starts a little under the lowest point, not at 0, so the
    // difference between plans is visible; it reaches the highest goal.
    const hi = Math.max(1, ...goals.map((g) => g.v), ...values) * 1.04;
    const lo = Math.max(0, Math.min(...values, hi) * 0.9);
    const x = (i: number): number => (i / Math.max(1, n - 1)) * 100;
    const y = (v: number): number => 100 - ((v - lo) / (hi - lo || 1)) * 100;
    const path = (pts: ForecastPoint[]): string =>
      pts.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.value)}`).join("");
    // Draw the faint plans first so the selected one sits on top.
    const ordered = [...lines].sort(
      (a, b) => Number(a.plan === m.plan) - Number(b.plan === m.plan),
    );
    const months = lines[0]?.pts || [];
    const sentence = this._sentence(m, lines, end);
    return html`
      ${heading("solar:graph-up-bold-duotone", t(hl, "finance.forecast"))}
      <div class="relative mt-1 h-40" role="img" aria-label=${sentence}>
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          class="absolute inset-0 h-full w-full overflow-visible"
          aria-hidden="true"
        >
          ${goals.map(
            (g) => svg`<line x1="0" x2="100" y1=${y(g.v)} y2=${y(g.v)}
              stroke="var(--color-muted)" stroke-width="1" stroke-dasharray="4 4"
              vector-effect="non-scaling-stroke"></line>`,
          )}
          ${ordered.map((l) => {
            const sel = l.plan === m.plan;
            return svg`<path d=${path(l.pts)} fill="none"
              stroke=${sel ? "var(--color-accent)" : "var(--color-ink2)"}
              stroke-width=${sel ? 3 : 1.5} opacity=${sel ? 1 : 0.4}
              stroke-linejoin="round" stroke-linecap="round"
              vector-effect="non-scaling-stroke"></path>`;
          })}
        </svg>
        ${goals.map(
          (g) =>
            html`<span
              class="absolute left-0 -translate-y-full pb-0.5 text-[10px] text-ink2"
              style="top:${y(g.v)}%"
              >${g.name} · ${fmtEuro(hl, g.v)}</span
            >`,
        )}
        ${ordered.flatMap((l) => {
          const sel = l.plan === m.plan;
          return goals
            .map((g) => l.pts.findIndex((p) => p.value >= g.v))
            .filter((i) => i > 0)
            .map(
              (i) =>
                html`<span
                  class="${
                    sel
                      ? "h-2.5 w-2.5 bg-accent"
                      : "h-1.5 w-1.5 bg-ink2 opacity-60"
                  } absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
                  style="left:${x(i)}%;top:${y(l.pts[i].value)}%"
                ></span>`,
            );
        })}
      </div>
      <div class="flex justify-between text-[10px] text-muted">
        ${[0, Math.floor((n - 1) / 2), n - 1].map(
          (i) =>
            html`<span>${months[i] ? fmtMonth(hl, months[i].date) : ""}</span>`,
        )}
      </div>
      <div class="flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
        ${lines.map(
          (l) =>
            html`<span
              class="inline-flex items-center gap-1.5 ${
                l.plan === m.plan ? "font-semibold text-ink" : "text-muted"
              }"
              ><span
                class="inline-block h-0.5 w-3 rounded-full ${
                  l.plan === m.plan ? "bg-accent" : "bg-ink2"
                }"
              ></span
              >${l.plan}</span
            >`,
        )}
      </div>
      <p class="text-[13px] text-ink">${sentence}</p>
    `;
  }
}
