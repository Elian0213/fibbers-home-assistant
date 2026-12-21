/* ================================================================== *
 * fibbers-day-budget — what the household can spend, from fibbers-bridge's
 * `sensor.household_day_budget`: the one big number left today (with what
 * was spent and how far over, only when over), tomorrow's budget and the
 * week from tomorrow, and a per-day view of the coming week or the last one.
 * `money_tiles: true` adds what is on the accounts, still coming in and
 * still to pay, with a notice while there is nothing to spend until the
 * next income.
 *
 * On a phone the per-day view opens under a "View per day" button; once the
 * card is wide the three figures sit side by side and the days are always
 * shown as seven columns. The element is wiring and layout CSS only;
 * templates in day-budget-views.ts.
 * ================================================================== */
import {
  css,
  html,
  nothing,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { customElement, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { hassChanged } from "@shared/hass-gate";
import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";
import type { HassEntity, LovelaceCardEditor } from "@/types/home-assistant";
import "@shared/icon";

import { bankNotice } from "./bank-views";
import { readDayBudget } from "./day-budget-model";
import {
  daysView,
  figuresView,
  moneyView,
  type DayView,
  type MoneyFigures,
} from "./day-budget-views";
import {
  essentialsNotice,
  readFixedCosts,
  readIncomes,
  sumStates,
} from "./household-money-model";
import { isoDay } from "./model";
import { MoneyCard } from "./money-card";
import { SensorCard, type SensorCardConfig } from "./sensor-card";

export interface DayBudgetConfig extends SensorCardConfig {
  /** On the accounts, still coming in and fixed costs open, plus the
   * "only the essentials" notice (default false). */
  money_tiles?: boolean;
  /** The balance sensors "On the accounts" adds up. */
  accounts?: string[];
}

const SCHEMA = [
  { name: "entity", selector: { entity: { domain: "sensor" } } },
  { name: "money_tiles", selector: { boolean: {} } },
  {
    name: "accounts",
    selector: { entity: { domain: "sensor", multiple: true } },
  },
];

const PREFIX = "money.day_budget";

/** Left to spend today, from fibbers-bridge's household day budget. */
@customElement("fibbers-day-budget")
export class FibbersDayBudget extends SensorCard<DayBudgetConfig> {
  protected readonly defaultEntity = "sensor.household_day_budget";

  protected readonly defaultIcon = "solar:wallet-money-bold-duotone";

  protected readonly titleKey = `${PREFIX}.title`;

  /** Whether the per-day view is open (phone only; wide cards always show it). */
  @state() private _open = false;

  @state() private _view: DayView = "coming";

  static getStubConfig(): DayBudgetConfig {
    return { type: "custom:fibbers-day-budget" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  static styles = [
    ...MoneyCard.styles,
    css`
      .figures {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        gap: 8px;
      }
      .hero {
        grid-column: 1 / -1;
      }
      .panel.closed {
        display: none;
      }
      .money {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(104px, 1fr));
        gap: 8px;
      }
      .days {
        display: grid;
      }
      .day {
        display: flex;
        align-items: center;
        gap: 12px;
        min-height: 44px;
        padding: 8px 0;
      }
      .day + .day {
        border-top: 1px solid var(--color-line);
      }
      @container (min-width: 600px) {
        .figures {
          grid-template-columns: repeat(3, minmax(0, 1fr));
        }
        .hero {
          grid-column: auto;
          border-radius: 12px;
          background: var(--color-card2);
          padding: 12px;
        }
        .toggle {
          display: none;
        }
        .panel.closed {
          display: grid;
        }
        .days {
          grid-template-columns: repeat(7, minmax(0, 1fr));
          gap: 6px;
        }
        .day {
          flex-direction: column;
          align-items: stretch;
          gap: 2px;
          padding: 10px;
          border-radius: 12px;
          background: var(--color-card2);
        }
        .day + .day {
          border-top: 0;
        }
      }
    `,
  ];

  private _accounts(): string[] {
    const a = this.config?.accounts;
    return Array.isArray(a) ? a.filter((id) => typeof id === "string") : [];
  }

  /** The sensor and, with money tiles, the account balances. */
  protected shouldUpdate(changed: PropertyValues): boolean {
    return hassChanged(changed, this.hass, [
      this.entityId(),
      ...(this.config?.money_tiles ? this._accounts() : []),
    ]);
  }

  private _money(st: HassEntity): MoneyFigures {
    const today = isoDay(new Date());
    const ids = this._accounts();
    return {
      notice: essentialsNotice(st.attributes, today),
      onAccounts: ids.length ? sumStates(this.hass?.states ?? {}, ids) : null,
      comingIn: readIncomes(st.attributes, today).toCome,
      fixedOpen: readFixedCosts(st.attributes, today).openTotal,
    };
  }

  private _onView = (v: DayView): void => {
    this._view = v;
  };

  /** Today, tomorrow and the week, the money tiles, then the per-day view. */
  protected content(st: HassEntity): TemplateResult {
    const hl = this.hass;
    const m = readDayBudget(st.attributes);
    if (!m) return bankNotice(t(hl, "common.not_available"));
    return html`${figuresView(hl, m)}
      ${this.config.money_tiles ? moneyView(hl, this._money(st)) : nothing}
      <button
        type="button"
        class="${cx(
          "toggle flex min-h-11 items-center gap-1.5 justify-self-start rounded-[8px] border-0",
          "bg-transparent px-1 text-[13px] font-medium text-blueink",
          "focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent",
          pressable({ hover: "none" }),
        )}"
        aria-expanded=${this._open ? "true" : "false"}
        aria-controls="per-day"
        @click=${() => {
          this._open = !this._open;
        }}
      >
        ${t(hl, `${PREFIX}.per_day`)}
        <fib-icon
          class="${cx(
            "h-4 w-4 transition-transform [--mdc-icon-size:16px]",
            this._open ? "rotate-180" : "",
          )}"
          icon="solar:alt-arrow-down-bold-duotone"
          aria-hidden="true"
        ></fib-icon>
      </button>
      <div
        id="per-day"
        class="${cx("panel grid gap-2.5", this._open ? "" : "closed")}"
      >
        ${daysView(hl, m, this._view, this._onView)}
      </div>`;
  }
}
