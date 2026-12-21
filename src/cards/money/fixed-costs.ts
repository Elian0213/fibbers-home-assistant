/* ================================================================== *
 * fibbers-fixed-costs — the fixed costs of this pay period, from the
 * `fixed_costs` of fibbers-bridge's `sensor.household_day_budget`: what is
 * paid of the total with a bar, filter tabs (still to pay, paid, all) and a
 * row per cost with a dot (a filled blue one when paid, an amber ring while
 * open, and the status in words), whose it is, when it is expected and the
 * amount. Open costs come first, by expected day.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { segmented } from "@shared/ui";
import { cx } from "@shared/variants";
import type {
  HassEntity,
  HomeAssistant,
  LovelaceCardEditor,
} from "@/types/home-assistant";

import { shortDate } from "./bank-format";
import { bankNotice } from "./bank-views";
import { readFixedCosts, type FixedCostRow } from "./household-money-model";
import { fmtEuro, isoDay } from "./model";
import { heading } from "./money-card";
import { SensorCard, type SensorCardConfig } from "./sensor-card";

type Hl = HomeAssistant | undefined;
type Filter = "open" | "paid" | "all";

export interface FixedCostsConfig extends SensorCardConfig {
  /** The tab it opens on (default open: still to pay). */
  filter?: Filter;
}

const PREFIX = "money.fixed_costs";

const SCHEMA = [
  { name: "entity", selector: { entity: { domain: "sensor" } } },
  { name: "title", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
  {
    name: "filter",
    selector: {
      select: {
        options: [
          { value: "open", label: "Still to pay" },
          { value: "paid", label: "Paid" },
          { value: "all", label: "All" },
        ],
      },
    },
  },
];

const FILTERS: Filter[] = ["open", "paid", "all"];

/** "Person A · ~ 28 Dec", or "~ 28 Dec" for a joint cost. */
const when = (hl: Hl, r: FixedCostRow): string =>
  [r.owner, `~ ${shortDate(hl, r.due)}`].filter(Boolean).join(" · ");

/** The fixed costs of this pay period, paid and still to pay. */
@customElement("fibbers-fixed-costs")
export class FibbersFixedCosts extends SensorCard<FixedCostsConfig> {
  protected readonly defaultEntity = "sensor.household_day_budget";

  protected readonly defaultIcon = "solar:bill-list-bold-duotone";

  protected readonly titleKey = `${PREFIX}.title`;

  /** The tab picked here; the config's `filter` until then. */
  @state() private _filter?: Filter;

  static getStubConfig(): FixedCostsConfig {
    return { type: "custom:fibbers-fixed-costs", filter: "open" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  private _current(): Filter {
    const f = this._filter ?? this.config.filter;
    return f && FILTERS.includes(f) ? f : "open";
  }

  private _row(r: FixedCostRow): TemplateResult {
    const hl = this.hass;
    return html`<li class="flex min-h-11 items-center gap-3 py-2">
      <span
        class="${cx(
          "h-2.5 w-2.5 flex-none rounded-full",
          r.paid ? "bg-blue" : "border-2 border-amber",
        )}"
        aria-hidden="true"
      ></span>
      <div class="min-w-0 flex-1">
        <div class="truncate text-[14px] text-ink">${r.name}</div>
        <div class="truncate text-[12px] text-muted">${when(hl, r)}</div>
      </div>
      <div class="flex-none text-right">
        <div class="text-[14px] font-semibold tabular-nums text-ink">
          ${fmtEuro(hl, r.amount)}
        </div>
        <div
          class="${cx("text-[12px]", r.paid ? "text-blueink" : "text-amber")}"
        >
          ${t(hl, `${PREFIX}.${r.paid ? "paid" : "open"}`)}
        </div>
      </div>
    </li>`;
  }

  /** Paid of the total with a bar, the tabs and the rows of the picked tab. */
  protected content(st: HassEntity): TemplateResult {
    const hl = this.hass;
    const m = readFixedCosts(st.attributes, isoDay(new Date()));
    const head = heading(
      this.config.icon || this.defaultIcon,
      this.cardTitle(),
    );
    if (!m.rows.length)
      return html`${head} ${bankNotice(t(hl, `${PREFIX}.none`))}`;
    const filter = this._current();
    const rows = m.rows.filter(
      (r) => filter === "all" || r.paid === (filter === "paid"),
    );
    const summary = t(hl, `${PREFIX}.paid_of`, {
      paid: fmtEuro(hl, m.paidTotal),
      total: fmtEuro(hl, m.total),
    });
    const pct = m.total > 0 ? Math.round((m.paidTotal / m.total) * 100) : 0;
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
          <div class="h-full rounded-full bg-blue" style="width:${pct}%"></div>
        </div>
      </div>
      ${segmented<Filter>({
        options: FILTERS.map((f) => ({
          value: f,
          label: t(hl, `${PREFIX}.filters.${f}`),
        })),
        value: filter,
        onSelect: (v) => {
          this._filter = v;
        },
        label: t(hl, `${PREFIX}.filter`),
        panel: "costs",
      })}
      <div id="costs" role="tabpanel" aria-labelledby=${`costs-${filter}`}>
        ${
          rows.length
            ? html`<ul class="m-0 grid list-none divide-y divide-line p-0">
                ${rows.map((r) => this._row(r))}
              </ul>`
            : bankNotice(t(hl, `${PREFIX}.empty.${filter}`))
        }
      </div>`;
  }
}
