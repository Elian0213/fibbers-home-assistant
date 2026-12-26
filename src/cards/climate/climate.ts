/* Thermostat: current temp + action, setpoint −/+, hvac-mode chips
 * (climate.set_temperature / set_hvac_mode). */
import { LitElement, html, css, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { forDomains, registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { chip, chipRow } from "@/foundation/chip";
import { line, tile } from "@/foundation/row";
import { type } from "@/foundation/type";
import { t } from "@shared/i18n";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import { pickEntity, isUnavail, clamp } from "@shared/util";
import { cx, pressable } from "@/foundation/variants";
import type {
  HomeAssistant,
  HassEntity,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";
import "@shared/icon";

const MODE: Record<string, { icon: string; key: string }> = {
  heat: { icon: "solar:fire-bold-duotone", key: "mode_heat" },
  cool: { icon: "solar:snowflake-bold-duotone", key: "mode_cool" },
  fan_only: { icon: "solar:wind-bold-duotone", key: "mode_fan_only" },
  auto: { icon: "solar:temperature-bold-duotone", key: "mode_auto" },
  heat_cool: { icon: "solar:temperature-bold-duotone", key: "mode_auto" },
  dry: { icon: "solar:wind-bold-duotone", key: "mode_dry" },
  off: { icon: "solar:power-bold-duotone", key: "mode_off" },
};
const ACTION_KEY: Record<string, string> = {
  heating: "action_heating",
  cooling: "action_cooling",
  drying: "action_drying",
  fan: "action_fan",
  idle: "action_idle",
  off: "action_off",
};

interface ClimateConfig extends LovelaceCardConfig {
  entity: string;
  name?: string;
}

const EDITOR_SCHEMA = [
  { name: "entity", selector: { entity: { domain: "climate" } } },
  { name: "name", selector: { text: {} } },
];

/**
 * fibbers-climate — thermostat tile: current temp + hvac action, a setpoint −/+
 * stepper and hvac-mode chips (climate.set_temperature / set_hvac_mode).
 */
@registerCard(
  "fibbers-climate",
  "Fibbers Climate",
  "Thermostat — setpoint and hvac modes.",
  {
    docs: "cards-devices-media-climate",
    suggest: forDomains("climate"),
  },
)
export class FibbersClimate extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() private config!: ClimateConfig;

  static styles = [
    twSheet,
    css`
      :host {
        display: block;
        container-type: inline-size;
      }
    `,
  ];

  static getStubConfig(
    _hass: HomeAssistant,
    entities: string[],
    entitiesFallback: string[],
  ): ClimateConfig {
    return {
      type: "custom:fibbers-climate",
      entity: pickEntity(
        "climate",
        entities,
        entitiesFallback,
        "climate.example",
      ),
    };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  /** Validate + store the config; throws when `entity` isn't given (a climate.*). */
  setConfig(config: ClimateConfig): void {
    if (!config || !config.entity) {
      throw new Error("fibbers-climate: `entity` (a climate.*) is required");
    }
    this.config = config;
  }

  private _st(): HassEntity | undefined {
    return this.hass && this.hass.states[this.config.entity];
  }

  private _bump(delta: number): void {
    const st = this._st();
    if (!st || isUnavail(st) || !this.hass) return;
    const step = Number(st.attributes.target_temp_step) || 0.5;
    const cur = Number(st.attributes.temperature);
    if (!Number.isFinite(cur)) return; // heat_cool/range has no single setpoint
    const min = st.attributes.min_temp ?? 5;
    const max = st.attributes.max_temp ?? 35;
    // Snap onto the step grid (not a fixed 0.1) so 0.5-step and 1-step
    // thermostats both land on valid setpoints; toFixed kills float drift.
    const snapped = Math.round((cur + delta * step) / step) * step;
    const next = clamp(Number(snapped.toFixed(2)), min, max);
    this.hass.callService("climate", "set_temperature", {
      entity_id: this.config.entity,
      temperature: next,
    });
  }

  /** Current temp + action, the setpoint stepper (inert for a range) and the mode chips. */
  render(): TemplateResult {
    const cfg = this.config;
    if (!cfg) return html``;
    const hl = this.hass;
    const st = this._st();
    const name =
      cfg.name || st?.attributes.friendly_name || t(hl, "climate.default_name");
    if (!st || isUnavail(st))
      return tile(
        line({
          name,
          icon: "solar:temperature-bold-duotone",
          offline: t(hl, st ? "common.offline" : "common.not_available"),
        }),
      );
    return tile(
      html`${this._renderHeader(hl, st, name)} ${this._renderSetpoint(hl, st)}
      ${this._renderModes(hl, st)}`,
      { cls: "grid gap-3 pb-4 pt-3" },
    );
  }

  private _renderHeader(
    hl: unknown,
    st: HassEntity,
    name: string,
  ): TemplateResult {
    const { current_temperature: cur, hvac_action: action } = st.attributes;
    return html`<div>
      <h2
        class="${type.heading} text-ink hyphens-auto [overflow-wrap:anywhere]"
      >
        ${name}
      </h2>
      <div class="flex flex-wrap items-baseline justify-between gap-x-2">
        <div class="${type.figure} text-ink">${cur != null ? cur : "—"}°</div>
        <span class="${type.small} text-ink2"
          >${ACTION_KEY[action] ? t(hl, `climate.${ACTION_KEY[action]}`) : t(hl, st.state !== "off" ? "climate.on" : "climate.off")}</span
        >
      </div>
    </div>`;
  }

  private _renderSetpoint(hl: unknown, st: HassEntity): TemplateResult {
    const a = st.attributes;
    const target = a.temperature;
    const low = a.target_temp_low;
    const high = a.target_temp_high;
    // heat_cool / range: no single `temperature`, so the −/+ can't act — show the
    // low–high band and disable the steppers.
    const range = target == null && (low != null || high != null);
    const canBump = !range && target != null;
    // Half a column has no room for it between the buttons: there it's above them.
    return html`<div
      class="flex items-center justify-center gap-4 @max-[240px]:flex-wrap @max-[240px]:gap-y-2"
    >
      ${this._stepBtn(-1, canBump)}
      <div
        class="min-w-[68px] text-center @max-[240px]:order-first @max-[240px]:basis-full"
      >
        <div class="${type.figure} text-accent">
          ${range ? `${low ?? "—"}–${high ?? "—"}` : (target ?? "—")}°
        </div>
        <div class="${type.small} text-ink2">${t(hl, "climate.setpoint")}</div>
      </div>
      ${this._stepBtn(1, canBump)}
    </div>`;
  }

  private _stepBtn(dir: number, canBump: boolean): TemplateResult {
    return html`<button
      type="button"
      aria-label=${dir > 0 ? "Raise setpoint" : "Lower setpoint"}
      ?disabled=${!canBump}
      class="${cx(
        "flex h-[56px] w-[56px] flex-none items-center justify-center rounded-full bg-card2 text-ink transition-transform active:scale-90",
        canBump
          ? pressable({ hover: "bright" })
          : "pointer-events-none opacity-40",
      )}"
      @click=${() => this._bump(dir)}
    >
      <fib-icon
        class="h-[28px] w-[28px] [--mdc-icon-size:28px]"
        icon=${
          dir > 0
            ? "solar:add-circle-bold-duotone"
            : "solar:minus-circle-bold-duotone"
        }
      ></fib-icon>
    </button>`;
  }

  private _renderModes(hl: unknown, st: HassEntity): TemplateResult | string {
    const modes = ((st.attributes.hvac_modes as string[]) || []).filter(
      (m) => MODE[m],
    );
    if (!modes.length) return "";
    return chipRow(
      modes.map((m) =>
        chip({
          label: t(hl, `climate.${MODE[m].key}`),
          icon: MODE[m].icon,
          on: st.state === m,
          onTap: () =>
            this.hass?.callService("climate", "set_hvac_mode", {
              entity_id: this.config.entity,
              hvac_mode: m,
            }),
        }),
      ),
    );
  }

  getCardSize(): number {
    return 3;
  }

  getGridOptions(): { columns: string; rows: string } {
    return { columns: "full", rows: "auto" };
  }
}
