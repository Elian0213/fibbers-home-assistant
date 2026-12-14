/* ================================================================== *
 * fibbers-savings-goal — progress towards a goal with two milestones, today's
 * room to save (the hatched sliver, booked at midnight), and the month each
 * milestone is reached on the current plan. `variant: tile` is the compact ring.
 * Also shows the prompts that need an answer (payday, extra income, milestone);
 * the answers run scripts from packages/finance.yaml.
 * ================================================================== */
import { html, nothing, svg, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { moreInfo } from "@shared/util";
import { cx, pressable } from "@shared/variants";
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
import { monthsTo } from "./period";

export interface SavingsGoalConfig extends FinanceConfig {
  variant?: "full" | "tile";
  icon?: string;
  /** Turned off on payday by the package; the prompt shows until it is on again. */
  payday_done_entity?: string;
  /** on while extra income waits for an answer; its amount in extra_income_entity. */
  extra_income_flag_entity?: string;
  extra_income_entity?: string;
  /** on once the first milestone has been celebrated. */
  milestone_done_entity?: string;
}

const SCHEMA = [
  {
    name: "variant",
    selector: {
      select: {
        options: [
          { value: "full", label: "Full" },
          { value: "tile", label: "Tile" },
        ],
      },
    },
  },
  { name: "icon", selector: { icon: {} } },
  ...FINANCE_SCHEMA,
];

const addMonths = (d: Date, n: number): Date =>
  new Date(d.getFullYear(), d.getMonth() + n, 1);

/** A savings goal with two milestones and today's room to save. */
@customElement("fibbers-savings-goal")
export class FibbersSavingsGoal extends MoneyCard<SavingsGoalConfig> {
  static getStubConfig(): SavingsGoalConfig {
    return { type: "custom:fibbers-savings-goal" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  private _on(id: string): boolean {
    return this.hass?.states[id]?.state === "on";
  }

  private _script(name: string, variables: Record<string, unknown> = {}): void {
    Promise.resolve(
      this.hass?.callService("script", "turn_on", {
        entity_id: `script.${name}`,
        variables,
      }),
    ).catch(() => {});
  }

  // A milestone's month on the current plan: "mrt 2027", "Gehaald" or "Niet met dit plan".
  private _when(m: FinanceModel, goal: number): string {
    const hl = this.hass;
    const n = monthsTo(m.savings, goal, m.planSaving);
    if (n === 0) return t(hl, "finance.reached");
    if (n == null) return t(hl, "finance.not_on_plan");
    return fmtMonth(hl, addMonths(m.now, n));
  }

  private _prompts(m: FinanceModel): TemplateResult[] {
    const hl = this.hass;
    const c = this.config;
    const names = goalNames(hl, c);
    const out: TemplateResult[] = [];
    const prompt = (
      text: string,
      actions: [string, () => void, boolean?][],
    ): TemplateResult =>
      html`<div class="grid gap-2 rounded-[12px] bg-card2 p-3">
        <div class="text-[13px] text-ink">${text}</div>
        <div class="flex gap-2">
          ${actions.map(
            ([label, run, primary]) =>
              html`<button
                type="button"
                class="${cx(
                  "h-11 flex-1 rounded-[10px] px-3 text-[13px] font-semibold",
                  primary
                    ? "bg-accent text-bg"
                    : cx("border border-line text-ink", pressable()),
                )}"
                @click=${run}
              >
                ${label}
              </button>`,
          )}
        </div>
      </div>`;

    const paydayDone = c.payday_done_entity || "input_boolean.salaris_verdeeld";
    if (this.hass?.states[paydayDone] && !this._on(paydayDone))
      out.push(
        prompt(
          t(hl, "finance.payday_prompt", { amount: fmtEuro(hl, m.planSaving) }),
          [
            [
              t(hl, "finance.payday_all"),
              () =>
                this._script("financien_salaris_verdelen", { naar_pot: true }),
              true,
            ],
            [
              t(hl, "finance.payday_adjust"),
              () =>
                moreInfo(this, c.savings_entity || "input_number.spaargeld"),
            ],
          ],
        ),
      );

    const extraFlag =
      c.extra_income_flag_entity || "input_boolean.vraag_extra_inkomen";
    if (this._on(extraFlag)) {
      const amount = Number(
        this.hass?.states[c.extra_income_entity || "input_number.extra_inkomen"]
          ?.state,
      );
      out.push(
        prompt(
          t(hl, "finance.extra_prompt", {
            amount: fmtEuro(hl, Number.isFinite(amount) ? amount : 0),
            pot: names.pot,
          }),
          [
            [
              t(hl, "finance.extra_yes"),
              () =>
                this._script("financien_extra_inkomen", {
                  naar_spaarpot: true,
                }),
              true,
            ],
            [
              t(hl, "finance.extra_no"),
              () =>
                this._script("financien_extra_inkomen", {
                  naar_spaarpot: false,
                }),
            ],
          ],
        ),
      );
    }

    const milestone =
      c.milestone_done_entity || "input_boolean.mijlpaal_gevierd";
    const [first] = m.goals;
    if (
      first > 0 &&
      m.savings >= first &&
      this.hass?.states[milestone] &&
      !this._on(milestone)
    )
      out.push(
        html`<div
          class="flex items-center gap-3 rounded-[12px] border border-accentline bg-accentbg p-3"
        >
          <fib-icon
            class="h-6 w-6 flex-none text-accent [--mdc-icon-size:24px]"
            icon="solar:cup-star-bold-duotone"
          ></fib-icon>
          <div class="min-w-0 flex-1 text-[13px] font-semibold text-accenttx">
            ${t(hl, "finance.milestone_reached", { name: names.levels[0] })}
          </div>
          <button
            type="button"
            class="h-11 flex-none rounded-[10px] bg-accent px-3 text-[13px] font-semibold text-bg"
            @click=${() =>
              this.hass?.callService("input_boolean", "turn_on", {
                entity_id: milestone,
              })}
          >
            ${t(hl, "finance.milestone_ok")}
          </button>
        </div>`,
      );
    return out;
  }

  // The bar runs to the furthest goal that is set.
  private _target(m: FinanceModel): number {
    return [...m.goals].reverse().find((g) => g > 0) || 0;
  }

  private _icon(): string {
    return this.config.icon || "solar:target-bold-duotone";
  }

  private _tile(m: FinanceModel): TemplateResult {
    const hl = this.hass;
    const goal = this._target(m);
    const frac = goal > 0 ? Math.min(1, m.savings / goal) : 0;
    const r = 22;
    const c = 2 * Math.PI * r;
    return html`<div class="flex items-center gap-3">
      <svg
        viewBox="0 0 56 56"
        class="h-14 w-14 flex-none -rotate-90"
        role="img"
        aria-label=${t(hl, "finance.goal_pct", { pct: Math.round(frac * 100) })}
      >
        ${svg`<circle cx="28" cy="28" r=${r} fill="none" stroke="var(--color-track)" stroke-width="6"></circle>
        <circle cx="28" cy="28" r=${r} fill="none" stroke="var(--color-accent)" stroke-width="6"
          stroke-linecap="round" stroke-dasharray=${`${c * frac} ${c}`}></circle>`}
      </svg>
      <div class="min-w-0 flex-1">
        <div class="truncate text-[12px] text-muted">
          ${goalNames(hl, this.config).pot}
        </div>
        <div class="text-[18px] font-semibold tabular-nums text-ink">
          ${fmtEuro(hl, m.savings)}
        </div>
        ${
          m.todayPossible > 0
            ? html`<div class="text-[12px] font-medium text-accent">
                ${t(hl, "finance.plus_today", {
                  amount: fmtEuro(hl, m.todayPossible),
                })}
              </div>`
            : nothing
        }
      </div>
    </div>`;
  }

  protected body(m: FinanceModel): TemplateResult {
    if (this.config.variant === "tile") return this._tile(m);
    const hl = this.hass;
    const names = goalNames(hl, this.config);
    const goal = this._target(m);
    const pct = (v: number): number =>
      goal > 0 ? Math.min(100, (v / goal) * 100) : 0;
    const saved = pct(m.savings);
    const sliver = Math.max(0, pct(m.savings + m.todayPossible) - saved);
    const firstAt = pct(m.goals[0]);
    return html`
      ${heading(
        this._icon(),
        names.pot,
        html`<span class="text-[12px] tabular-nums text-ink2"
          >${Math.round(saved)}%</span
        >`,
      )}
      ${this._prompts(m)}
      <div class="flex items-baseline justify-between gap-2">
        <span class="text-[22px] font-semibold tabular-nums text-ink"
          >${fmtEuro(hl, m.savings)}</span
        >
        <span class="text-[12px] tabular-nums text-muted"
          >${t(hl, "finance.of_goal", { goal: fmtEuro(hl, goal) })}</span
        >
      </div>
      <div class="relative pb-5 pt-1">
        <div
          class="relative h-3 overflow-hidden rounded-full bg-track"
          role="meter"
          aria-label=${names.pot}
          aria-valuemin="0"
          aria-valuemax=${Math.round(goal)}
          aria-valuenow=${Math.round(Math.min(m.savings, goal))}
        >
          <div
            class="absolute inset-y-0 left-0 bg-accent"
            style="width:${saved}%"
          ></div>
          <div
            class="absolute inset-y-0"
            style="left:${saved}%;width:${sliver}%;background:repeating-linear-gradient(135deg,var(--color-green) 0 3px,transparent 3px 6px)"
            aria-hidden="true"
          ></div>
        </div>
        ${
          m.goals[0] > 0 && firstAt < 100
            ? html`<span
                  class="absolute top-0 h-5 w-0.5 -translate-x-1/2 bg-ink"
                  style="left:${firstAt}%"
                  aria-hidden="true"
                ></span>
                <span
                  class="absolute bottom-0 -translate-x-1/2 whitespace-nowrap text-[11px] text-ink2"
                  style="left:${Math.min(85, Math.max(15, firstAt))}%"
                  >${names.levels[0]}</span
                >`
            : nothing
        }
      </div>
      ${
        m.todayPossible > 0
          ? html`<div
              class="flex items-center gap-2 rounded-[10px] bg-accentbg px-3 py-2 text-[13px] text-accenttx"
            >
              <fib-icon
                class="h-4 w-4 flex-none [--mdc-icon-size:16px]"
                icon="solar:add-circle-bold-duotone"
              ></fib-icon>
              <span class="flex-1">${t(hl, "finance.today_possible")}</span>
              <b class="tabular-nums">+ ${fmtEuro(hl, m.todayPossible)}</b>
            </div>`
          : nothing
      }
      <div class="grid grid-cols-2 gap-2 text-[12px]">
        ${[0, 1].map(
          (i) =>
            html`<div class="min-w-0 rounded-[10px] bg-card2 px-3 py-2">
              <div class="truncate text-muted">${names.levels[i]}</div>
              <div class="font-semibold text-ink">
                ${this._when(m, m.goals[i])}
              </div>
            </div>`,
        )}
      </div>
    `;
  }

  getGridOptions(): { columns: string | number; rows: string } {
    return this.config?.variant === "tile"
      ? { columns: 6, rows: "auto" }
      : { columns: "full", rows: "auto" };
  }
}
