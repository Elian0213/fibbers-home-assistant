/* `input_datetime` shown big and legible (not an ISO string); handles has_date/has_time.
 * Tap opens more-info to edit (no custom picker). */
import { LitElement, html, css, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { forDomains, registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { arrow, line, tile } from "@/foundation/row";
import { type } from "@/foundation/type";
import { t } from "@shared/i18n";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import { clockTime } from "@shared/time";
import { friendlyName, moreInfo, fmtState, pickEntity } from "@shared/util";
import { cx } from "@/foundation/variants";
import type {
  HomeAssistant,
  HassEntity,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";
import "@shared/icon";

const EDITOR_SCHEMA = [
  { name: "entity", selector: { entity: {} } },
  { name: "name", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
];

interface DateTimeConfig extends LovelaceCardConfig {
  entity: string;
  name?: string;
  icon?: string;
}

/**
 * fibbers-datetime — input_datetime shown big and legible (not an ISO string);
 * handles has_date/has_time. Tap opens more-info to edit (no custom picker).
 */
@registerCard(
  "fibbers-datetime",
  "Fibbers Datetime",
  "Time / date row for input_datetime.",
  {
    docs: "cards-inputs-controls-datetime",
    suggest: forDomains("input_datetime"),
  },
)
export class FibbersDateTime extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() private config!: DateTimeConfig;

  static styles = [
    twSheet,
    css`
      :host {
        display: block;
      }
    `,
  ];

  /** Seed config for the picker — an input_datetime entity from the dashboard, or a placeholder. */
  static getStubConfig(
    _hass: HomeAssistant,
    entities: string[],
    entitiesFallback: string[],
  ): DateTimeConfig {
    return {
      type: "custom:fibbers-datetime",
      entity: pickEntity(
        "input_datetime",
        entities,
        entitiesFallback,
        "input_datetime.example",
      ),
    };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  /** Validate + store the config; throws when `entity` is missing. */
  setConfig(config: DateTimeConfig): void {
    if (!config || !config.entity) {
      throw new Error("fibbers-datetime: `entity` is required");
    }
    this.config = config;
  }

  private _st(): HassEntity | undefined {
    return this.hass && this.hass.states[this.config.entity];
  }

  // time-only → the big time on the clock of the profile; otherwise HA's localised value (falls back to state).
  private _display(st: HassEntity): string {
    const a = st.attributes || {};
    if (a.has_time && !a.has_date) return clockTime(this.hass, st.state) || "—";
    return fmtState(this.hass, st) || st.state || "—";
  }

  render(): TemplateResult {
    const cfg = this.config;
    if (!cfg) return html``;
    const st = this._st();
    const name = cfg.name || friendlyName(st, cfg.entity);
    if (!st)
      return tile(
        line({ name, offline: t(this.hass, "common.not_available") }),
      );
    const timeOnly = st.attributes.has_time && !st.attributes.has_date;
    return tile(
      html`<button
        type="button"
        class="flex w-full cursor-pointer items-center gap-3 rounded-[10px] py-2 text-left"
        @click=${() => moreInfo(this, cfg.entity)}
      >
        <span
          class="flex h-[44px] w-[44px] flex-none items-center justify-center rounded-[14px] bg-accentbg text-accent"
          ><fib-icon
            class="h-[24px] w-[24px] [--mdc-icon-size:24px]"
            icon=${
              cfg.icon ||
              st.attributes.icon ||
              "solar:clock-circle-bold-duotone"
            }
          ></fib-icon
        ></span>
        <span class="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <span class="${type.small} block text-ink2">${name}</span>
          <span
            class="${cx(
              "block text-ink",
              timeOnly ? type.figure : type.heading,
            )}"
            >${this._display(st)}</span
          >
        </span>
        ${arrow}
      </button>`,
    );
  }

  getCardSize(): number {
    return 1;
  }

  getGridOptions(): { columns: string; rows: string } {
    return { columns: "full", rows: "auto" };
  }
}
