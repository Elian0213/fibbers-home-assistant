/* ================================================================== *
 * fibbers-agreements — the money agreements, one row each with a status icon
 * and a badge:
 *   cap       a category's budget is the cap
 *   counter   a counter against a maximum, e.g. once a month
 *   waitlist  purchases wait a number of hours first (chips with time left)
 *   rule      a category that should stay at € 0
 *   task      a one-off job with a "Gedaan" button
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx } from "@shared/variants";
import type { HassEntity, LovelaceCardEditor } from "@/types/home-assistant";

import { fmtEuro, type FinanceConfig, type FinanceModel } from "./model";
import { MoneyCard, catName, heading } from "./money-card";
import { budgetStatus, schedule } from "./period";

export interface AgreementRow {
  type: "cap" | "counter" | "waitlist" | "rule" | "task";
  name: string;
  category?: string;
  entity?: string;
  max?: number;
  hours?: number;
}

export interface AgreementsConfig extends FinanceConfig {
  rows: AgreementRow[];
}

type Tone = "ok" | "warn" | "bad" | "todo";

const TONE: Record<Tone, { icon: string; cls: string; badge: string }> = {
  ok: {
    icon: "solar:check-circle-bold-duotone",
    cls: "text-accent",
    badge: "bg-accentbg text-accenttx",
  },
  warn: {
    icon: "solar:danger-circle-bold-duotone",
    cls: "text-amber",
    badge: "bg-amberbg text-ambertx",
  },
  bad: {
    icon: "solar:close-circle-bold-duotone",
    cls: "text-red",
    badge: "bg-redbg text-redtx",
  },
  todo: {
    icon: "solar:clock-circle-bold-duotone",
    cls: "text-muted",
    badge: "bg-card2 text-ink2",
  },
};

const SCHEMA = [
  {
    name: "rows",
    selector: {
      object: {
        multiple: true,
        label_field: "name",
        fields: {
          name: { label: "Name", required: true, selector: { text: {} } },
          type: {
            label: "Type",
            required: true,
            selector: {
              select: {
                options: ["cap", "counter", "waitlist", "rule", "task"],
              },
            },
          },
          category: { label: "Category", selector: { text: {} } },
          entity: { label: "Entity", selector: { entity: {} } },
          max: { label: "Maximum", selector: { number: { min: 0 } } },
          hours: { label: "Wait hours", selector: { number: { min: 1 } } },
        },
      },
    },
  },
];

/** A waiting-list item: what, and when it went on the list. */
interface WaitItem {
  name: string;
  added: string;
}

// Items from an input_text/sensor whose state (or `items` attribute) is JSON.
function waitItems(st: HassEntity | undefined): WaitItem[] {
  let raw: unknown = st?.attributes.items;
  if (!Array.isArray(raw)) {
    try {
      raw = JSON.parse(st?.state || "[]");
    } catch (_) {
      raw = [];
    }
  }
  return Array.isArray(raw)
    ? raw.filter((i): i is WaitItem => !!i && typeof i.name === "string")
    : [];
}

/** The money agreements, one row each with a status icon and badge. */
@customElement("fibbers-agreements")
export class FibbersAgreements extends MoneyCard<AgreementsConfig> {
  static getStubConfig(): AgreementsConfig {
    return {
      type: "custom:fibbers-agreements",
      rows: [{ type: "cap", name: "Uitjes", category: "uitjes" }],
    };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  setConfig(config: AgreementsConfig): void {
    if (!config || !Array.isArray(config.rows))
      throw new Error("fibbers-agreements: `rows` must be a list");
    super.setConfig(config);
  }

  private _row(
    m: FinanceModel,
    r: AgreementRow,
  ): { tone: Tone; badge: string; extra?: TemplateResult } {
    const hl = this.hass;
    const st = r.entity ? this.hass?.states[r.entity] : undefined;
    const cat = m.flex.find((c) => c.key === r.category);
    switch (r.type) {
      case "cap": {
        if (!cat) return { tone: "todo", badge: "—" };
        const s = budgetStatus(
          cat.spent,
          cat.budget,
          schedule(cat.budget, m.period.day, m.period.days),
        );
        let tone: Tone = "ok";
        if (s === "tight") tone = "warn";
        else if (s === "over") tone = "bad";
        return {
          tone,
          badge: `${fmtEuro(hl, cat.spent)} / ${fmtEuro(hl, cat.budget)}`,
        };
      }
      case "counter": {
        const n = Number(st?.state) || 0;
        const max = r.max ?? 1;
        let tone: Tone = "ok";
        if (n > max) tone = "bad";
        else if (n === max) tone = "warn";
        return { tone, badge: `${n} / ${max}` };
      }
      case "rule": {
        const spent = cat?.spent || 0;
        return {
          tone: spent > 0 ? "bad" : "ok",
          badge: spent > 0 ? fmtEuro(hl, spent) : t(hl, "finance.kept"),
        };
      }
      case "task": {
        const done = st?.state === "on";
        return {
          tone: done ? "ok" : "todo",
          badge: done ? t(hl, "finance.done") : t(hl, "finance.open"),
          extra: done
            ? undefined
            : html`<button
                type="button"
                class="h-11 flex-none rounded-[10px] border border-line px-3 text-[13px] font-semibold text-ink"
                @click=${() =>
                  this.hass?.callService("input_boolean", "turn_on", {
                    entity_id: r.entity,
                  })}
              >
                ${t(hl, "finance.mark_done")}
              </button>`,
        };
      }
      case "waitlist":
      default: {
        const hours = r.hours || 48;
        const items = waitItems(st);
        const chips = items.map((i) => {
          const left = hours - (m.now.getTime() - Date.parse(i.added)) / 3.6e6;
          const ready = !(left > 0);
          return html`<span
            class="${cx(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px]",
              ready ? "bg-accentbg text-accenttx" : "bg-card2 text-ink2",
            )}"
            >${i.name} ·
            ${
              ready
                ? t(hl, "finance.may_buy")
                : t(hl, "finance.hours_left", { n: Math.ceil(left) })
            }</span
          >`;
        });
        return {
          tone: "ok",
          badge: t(hl, "finance.n_waiting", { count: items.length }),
          extra: items.length
            ? html`<div class="col-span-full flex flex-wrap gap-1.5 pl-8">
                ${chips}
              </div>`
            : undefined,
        };
      }
    }
  }

  protected body(m: FinanceModel): TemplateResult {
    const hl = this.hass;
    return html`
      ${heading("solar:hand-shake-bold-duotone", t(hl, "finance.agreements"))}
      <div class="grid gap-1" role="list">
        ${this.config.rows.map((r) => {
          const { tone, badge, extra } = this._row(m, r);
          const tt = TONE[tone];
          const isTask = r.type === "task" && extra;
          return html`<div
            class="grid min-h-11 grid-cols-[auto_1fr_auto] items-center gap-x-2.5 gap-y-1.5 py-1.5"
            role="listitem"
          >
            <fib-icon
              class="h-5 w-5 ${tt.cls} [--mdc-icon-size:20px]"
              icon=${tt.icon}
            ></fib-icon>
            <span class="min-w-0">
              <span class="block truncate text-[13px] text-ink">${r.name}</span>
              ${
                r.category &&
                r.type !== "waitlist" &&
                catName(hl, r.category).toLowerCase() !== r.name.toLowerCase()
                  ? html`<span class="block truncate text-[11px] text-muted"
                      >${catName(hl, r.category)}</span
                    >`
                  : nothing
              }
            </span>
            ${
              isTask
                ? extra
                : html`<span
                    class="${cx(
                      "rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums",
                      tt.badge,
                    )}"
                    >${badge}</span
                  >`
            }
            ${!isTask && extra ? extra : nothing}
          </div>`;
        })}
      </div>
    `;
  }
}
