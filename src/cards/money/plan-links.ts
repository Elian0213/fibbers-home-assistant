/* ================================================================== *
 * fibbers-plan-links — what is behind the plan, a window each: the savings
 * in and out, the fixed costs and what is still coming in.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { readDayBudget } from "./finance/day-budget";
import type { DialogKind, DialogSpec } from "./finance/dialog";
import { openFinanceDialog } from "./finance/dialog-body";
import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { icon } from "./finance/icons";
import { savingsDialog } from "./finance/savings";
import { billsWindow, comingInWindow } from "./finance/windows";

const SCHEMA = [{ name: "entity", selector: { entity: { domain: "sensor" } } }];

/** Three ways on from the plan. */
@customElement("fibbers-plan-links")
export class FibbersPlanLinks extends FinanceCard {
  protected readonly grid = { rows: 3 };

  protected readonly defaultEntity = "sensor.household_day_budget";

  static getStubConfig(): FinanceCardConfig {
    return { type: "custom:fibbers-plan-links" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** A row per window, or a column when there is room. */
  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const hl = this.hass;
      const m = readDayBudget(st.attributes);
      if (!m) return this.empty(t(hl, "money.state.unknown"));
      return html`<nav
        class="-my-3 @[400px]:-my-[18px]"
        aria-labelledby="title"
      >
        <h2 id="title" class="sr-only">${t(hl, "money.links.label")}</h2>
        <ul
          class="m-0 grid list-none grid-cols-1 gap-x-12 p-0 @[720px]:grid-cols-3"
        >
          ${this._link("savings", "savings", savingsDialog(hl))}
          ${this._link("bills", "bills", billsWindow(hl, m, this.entityId()))}
          ${this._link(
            "coming_in",
            "coming-in",
            comingInWindow(hl, this.entityId()),
          )}
        </ul>
      </nav>`;
    });
  }

  private _link(
    name: string,
    kind: DialogKind,
    window: DialogSpec,
  ): TemplateResult {
    return html`<li
      class="border-t border-line first:border-t-0 @[720px]:border-t-0"
    >
      <button
        type="button"
        class="${cx(
          "flex min-h-[52px] w-full items-center gap-3 border-0 bg-transparent p-0 text-left text-[16px] text-ink",
          pressable({ hover: "bright" }),
        )}"
        @click=${() => openFinanceDialog(this, kind, window)}
      >
        <span class="min-w-0 flex-1"
          >${t(this.hass, `money.links.${name}`)}</span
        >
        ${icon("open", { cls: "text-ink2" })}
      </button>
    </li>`;
  }
}
