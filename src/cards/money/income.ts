/* ================================================================== *
 * fibbers-income — the incomes of this pay period, from the `incomes` of
 * fibbers-bridge's `sensor.household_day_budget`: what came in and what is
 * still to come in the heading, a bar, and one row per income with a status
 * tile (✓ in, amber days to go, red late), who, the payer, the amount and
 * when. `compact: true` is the summary line alone, e.g. as the summary of a
 * fibbers-collapse.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx } from "@shared/variants";
import type {
  HassEntity,
  HomeAssistant,
  LovelaceCardEditor,
} from "@/types/home-assistant";

import { dayLabel } from "./bank-format";
import { bankNotice } from "./bank-views";
import {
  readIncomes,
  type IncomeRow,
  type IncomeState,
  type Incomes,
} from "./household-money-model";
import { fmtEuro, isoDay } from "./model";
import { heading } from "./money-card";
import { SensorCard, type SensorCardConfig } from "./sensor-card";

type Hl = HomeAssistant | undefined;

export interface IncomeConfig extends SensorCardConfig {
  /** Only the summary line (default false). */
  compact?: boolean;
}

const SCHEMA = [
  { name: "entity", selector: { entity: { domain: "sensor" } } },
  { name: "title", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
  { name: "compact", selector: { boolean: {} } },
];

const PREFIX = "money.income";

// The status tile's colours: green, amber and red differ in lightness too.
const TONE: Record<IncomeState, string> = {
  received: "bg-accentbg text-accent",
  expected: "bg-amberbg text-amber",
  late: "bg-redbg text-red",
};

const STATUS_TEXT: Record<IncomeState, string> = {
  received: "text-accent",
  expected: "text-amber",
  late: "text-red",
};

/** "Salary Person A", "Allowance Household", or the person for another kind. */
function who(hl: Hl, r: IncomeRow): string {
  const key = `${PREFIX}.kind.${r.kind}`;
  const text = t(hl, key, { person: r.person });
  return text === key ? r.person : text;
}

/** What the tile shows: ✓, the days to go ("3d") or "!". */
function tileText(r: IncomeRow): string {
  if (r.state === "received") return "✓";
  if (r.state === "late") return "!";
  return r.days > 0 ? `${r.days}d` : "…";
}

/** "received Fri 18 Dec", "expected Thu 24 Dec", "late · expected Sun 20 Dec". */
function status(hl: Hl, r: IncomeRow): string {
  const date = dayLabel(hl, r.date);
  if (r.state === "received") return t(hl, `${PREFIX}.received_on`, { date });
  if (r.state === "late") return t(hl, `${PREFIX}.late_on`, { date });
  return t(hl, `${PREFIX}.expected_on`, { date });
}

/** The tile's name: "Received", "Late", or "Expected in 3 days". */
function tileLabel(hl: Hl, r: IncomeRow): string {
  if (r.state === "expected" && r.days > 0)
    return t(hl, `${PREFIX}.expected_in`, { count: r.days });
  return t(hl, `${PREFIX}.state.${r.state}`);
}

/** The amount: as it came in, or "± €…" while expected. */
function amount(hl: Hl, r: IncomeRow): string {
  if (r.amount == null) return "–";
  const text = fmtEuro(hl, r.amount);
  return r.state === "received" ? text : `± ${text}`;
}

/** "€ 3.032 received · € 2.441 still to come". */
export function incomeSummary(hl: Hl, m: Incomes): string {
  const parts = [
    t(hl, `${PREFIX}.received`, { amount: fmtEuro(hl, m.received) }),
  ];
  if (m.toCome > 0)
    parts.push(t(hl, `${PREFIX}.to_come`, { amount: fmtEuro(hl, m.toCome) }));
  return parts.join(" · ");
}

/** The incomes of this pay period, in and still to come. */
@customElement("fibbers-income")
export class FibbersIncome extends SensorCard<IncomeConfig> {
  protected readonly defaultEntity = "sensor.household_day_budget";

  protected readonly defaultIcon = "solar:wallet-money-bold-duotone";

  protected readonly titleKey = `${PREFIX}.title`;

  static getStubConfig(): IncomeConfig {
    return { type: "custom:fibbers-income", compact: false };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  private _row(r: IncomeRow): TemplateResult {
    const hl = this.hass;
    const state = tileLabel(hl, r);
    return html`<li class="flex min-h-11 items-center gap-3 py-2.5">
      <span
        class="${cx(
          "flex h-9 w-9 flex-none items-center justify-center rounded-[12px] text-[13px] font-bold tabular-nums",
          TONE[r.state],
        )}"
        role="img"
        aria-label=${state}
        >${tileText(r)}</span
      >
      <div class="min-w-0 flex-1">
        <div class="truncate text-[14px] font-semibold text-ink">
          ${who(hl, r)}
        </div>
        ${
          r.payer
            ? html`<div class="truncate text-[12px] text-muted">
                ${r.payer}
              </div>`
            : nothing
        }
      </div>
      <div class="flex-none text-right">
        <div class="text-[14px] font-semibold tabular-nums text-ink">
          ${amount(hl, r)}
        </div>
        <div class="${cx("text-[12px]", STATUS_TEXT[r.state])}">
          ${status(hl, r)}
        </div>
      </div>
    </li>`;
  }

  /** The summary, a bar and a row per income; or only the summary when compact. */
  protected content(st: HassEntity): TemplateResult {
    const hl = this.hass;
    const m = readIncomes(st.attributes, isoDay(new Date()));
    const summary = incomeSummary(hl, m);
    const icon = this.config.icon || this.defaultIcon;
    // Compact: the heading row with the summary beside it, nothing else.
    if (this.config.compact)
      return heading(
        icon,
        this.cardTitle(),
        html`<span class="min-w-0 truncate text-[13px] tabular-nums text-ink2"
          >${summary}</span
        >`,
      );
    const head = heading(icon, this.cardTitle());
    if (!m.rows.length)
      return html`${head} ${bankNotice(t(hl, `${PREFIX}.none`))}`;
    const total = m.received + m.toCome;
    const pct = total > 0 ? Math.round((m.received / total) * 100) : 0;
    return html`${head}
      <div class="grid gap-2">
        <div class="text-[13px] tabular-nums text-ink2">${summary}</div>
        <div
          class="h-2 w-full overflow-hidden rounded-full bg-track"
          role="meter"
          aria-label=${summary}
          aria-valuemin="0"
          aria-valuemax="100"
          aria-valuenow=${pct}
        >
          <div
            class="h-full rounded-full bg-accent"
            style="width:${pct}%"
          ></div>
        </div>
      </div>
      <ul class="m-0 grid list-none divide-y divide-line p-0">
        ${m.rows.map((r) => this._row(r))}
      </ul>`;
  }
}
