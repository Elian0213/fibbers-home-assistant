/* The money agreements, one row each with a status icon and a badge:
 *   cap       a category's budget is the cap
 *   counter   a counter against a maximum, e.g. once a month
 *   waitlist  purchases wait a number of hours first (chips with time left)
 *   rule      a category that should stay at € 0
 *   task      a one-off job with a "Gedaan" button */
import { html, nothing, type TemplateResult } from "lit";

import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { chip, chipRow } from "@/foundation/chip";
import { tile } from "@/foundation/row";
import { type } from "@/foundation/type";
import { t } from "@shared/i18n";
import { isUnavail } from "@shared/util";
import { cx, pressable } from "@shared/variants";
import type { HassEntity, LovelaceCardEditor } from "@/types/home-assistant";
import "@shared/icon";

import { fmtEuro, type FinanceConfig, type FinanceModel } from "./model";
import { MoneyCard, catName } from "./money-card";
import { budgetStatus, schedule } from "./period";

interface AgreementRow {
  type: "cap" | "counter" | "waitlist" | "rule" | "task";
  name: string;
  category?: string;
  entity?: string;
  max?: number;
  hours?: number;
}

interface AgreementsConfig extends FinanceConfig {
  rows: AgreementRow[];
}

type Tone = "ok" | "warn" | "bad" | "todo";

/** The rows that read an entity of their own. */
const OWN_ENTITY = ["counter", "waitlist", "task"];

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
    cls: "text-ink2",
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

@registerCard(
  "fibbers-agreements",
  "Fibbers Agreements",
  "Money agreements with their status: caps, counters, a 48-hour waiting list, rules and tasks.",
)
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
    if (r.entity && OWN_ENTITY.includes(r.type) && isUnavail(st))
      return { tone: "warn", badge: t(hl, "common.not_available") };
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
                class="${cx(
                  "min-h-[44px] rounded-[12px] border border-line bg-card2 px-[16px] font-semibold text-ink",
                  type.small,
                  pressable({ hover: "bright" }),
                )}"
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
          const when = ready
            ? t(hl, "finance.may_buy")
            : t(hl, "finance.hours_left", { n: Math.ceil(left) });
          return chip({ label: `${i.name} · ${when}`, on: ready });
        });
        return {
          tone: "ok",
          badge: t(hl, "finance.n_waiting", { count: items.length }),
          extra: items.length
            ? html`<div class="w-full">${chipRow(chips)}</div>`
            : undefined,
        };
      }
    }
  }

  protected body(m: FinanceModel): TemplateResult {
    const hl = this.hass;
    return tile(
      html`<h2 class="${type.heading} m-0 pb-[4px] text-ink">
          ${t(hl, "finance.agreements")}
        </h2>
        <ul class="m-0 list-none p-0">
          ${this.config.rows.map((r) => this._line(m, r))}
        </ul>`,
      { cls: "pt-[12px] pb-[4px]" },
    );
  }

  private _line(m: FinanceModel, r: AgreementRow): TemplateResult {
    const { tone, badge, extra } = this._row(m, r);
    const { icon, cls, badge: look } = TONE[tone];
    const isTask = r.type === "task" && extra;
    const category =
      r.category && r.type !== "waitlist" ? catName(this.hass, r.category) : "";
    return html`<li
      class="flex min-h-[56px] flex-wrap items-center gap-x-[12px] gap-y-[6px] border-t border-line py-[8px] first:border-t-0"
    >
      <!-- Half a column has no room for the icon beside the name. -->
      <span class="flex flex-none @max-[240px]:hidden ${cls}"
        ><fib-icon
          class="h-[24px] w-[24px] [--mdc-icon-size:24px]"
          icon=${icon}
        ></fib-icon
      ></span>
      <span class="min-w-[130px] flex-1">
        <span
          class="${type.name} block text-ink hyphens-auto [overflow-wrap:anywhere]"
          >${r.name}</span
        >
        ${
          category && category.toLowerCase() !== r.name.toLowerCase()
            ? html`<span class="${type.small} block text-ink2"
                >${category}</span
              >`
            : nothing
        }
      </span>
      ${
        isTask
          ? extra
          : html`<span
              class="${cx(
                "rounded-full px-[10px] py-[2px] font-semibold tabular-nums",
                type.small,
                look,
              )}"
              >${badge}</span
            >`
      }
      ${!isTask && extra ? extra : nothing}
    </li>`;
  }
}
