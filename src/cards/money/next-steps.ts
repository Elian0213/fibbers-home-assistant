/* ================================================================== *
 * fibbers-next-steps — "What should we do next?" Two or three steps, the
 * largest amount at stake first, each a short title and one line. Advice
 * this version has no words for is left out.
 * Takes over fibbers-money-health.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import {
  hasMessage,
  messages,
  messageText,
  type Message,
} from "./finance/labels";
import { cardTitle, TONE, type Tone } from "./finance/parts";

const SCHEMA = [{ name: "entity", selector: { entity: { domain: "sensor" } } }];

// Three steps keep the card at three numbers, one per step.
const MAX_STEPS = 3;

const TONES: Record<string, Tone> = {
  save_this_period: "savings",
  save_on_payday: "savings",
  cover_fixed_costs: "reserved",
  max_per_day: "good",
  stop_savings_withdrawals: "over",
};

/** The household's next steps, in words. */
@customElement("fibbers-next-steps")
export class FibbersNextSteps extends FinanceCard {
  protected readonly grid = { rows: 4 };

  // Fallback until Fibbers Bridge reports next steps of its own: the money
  // health sensor's advice, which already comes ordered by what is at stake.
  protected readonly defaultEntity = "sensor.household_money_health";

  static getStubConfig(): FinanceCardConfig {
    return { type: "custom:fibbers-next-steps" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** The question and up to three steps. */
  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const hl = this.hass;
      const steps = messages(st.attributes.advice)
        .filter((s) => hasMessage(hl, "advice", s, "title"))
        .slice(0, MAX_STEPS);
      if (!steps.length) return this.empty(t(hl, "money.steps.none"));
      return html`${cardTitle(t(hl, "money.steps.title"))}
        <ol class="m-0 grid list-none gap-3 p-0">
          ${steps.map((s, i) => this._step(s, i + 1))}
        </ol>`;
    });
  }

  private _step(step: Message, n: number): TemplateResult {
    const hl = this.hass;
    const tone = TONES[step.key] ?? "plain";
    return html`<li class="flex items-start gap-3">
      <span
        class="${cx(
          "grid size-7 shrink-0 place-items-center rounded-full text-[13px] font-bold",
          TONE[tone].soft,
        )}"
        aria-hidden="true"
        >${n}</span
      >
      <span class="min-w-0">
        <span class="${cx("block text-[15px] font-semibold", TONE[tone].text)}"
          >${messageText(hl, "advice", step, "title")}</span
        >
        <span class="block text-[13.5px] leading-normal text-ink2"
          >${messageText(hl, "advice", step, "line")}</span
        >
      </span>
    </li>`;
  }
}
