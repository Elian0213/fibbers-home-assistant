/* A number to set: with a slider, or with plus and minus. Of a thermostat also its mode.
 *
 *   type: custom:fibbers-value
 *   entity: input_number.sunrise     # or number.*, climate.*
 *   mode: stepper                    # without it a slider; a thermostat always has the stepper */
import { html, nothing, type TemplateResult } from "lit";

import { forDomains, registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { choice } from "@/foundation/button";
import { line, tile } from "@/foundation/row";
import { slider } from "@/foundation/slider";
import { missing } from "@/foundation/status";
import { type } from "@/foundation/type";
import { langOf, t } from "@shared/i18n";
import { friendlyName, isUnavail, pickEntity } from "@shared/util";
import type {
  HassEntity,
  HomeAssistant,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";

import { HomeCard } from "./home-card";
import { NumberOf } from "./number";
import { isClimate, NUMBERS, withUnit } from "./number-math";

const DOMAINS = [...NUMBERS, "climate"];

interface ValueConfig extends LovelaceCardConfig {
  entity: string;
  name?: string;
  icon?: string;
  unit?: string;
  step?: number;
  mode?: "slider" | "stepper";
}

const SCHEMA = [
  {
    name: "entity",
    required: true,
    selector: { entity: { domain: DOMAINS } },
  },
  { name: "name", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
  { name: "unit", selector: { text: {} } },
  { name: "step", selector: { number: { mode: "box", step: "any" } } },
  {
    name: "mode",
    selector: {
      select: {
        mode: "dropdown",
        options: [
          { value: "slider", label: "Slider" },
          { value: "stepper", label: "Plus and minus" },
        ],
      },
    },
  },
];

const MODES = ["off", "heat", "cool", "auto", "heat_cool", "dry", "fan_only"];
const ACTIONS = ["heating", "cooling", "drying", "fan", "idle", "off"];

@registerCard(
  "fibbers-value",
  "Fibbers Value",
  "Sets a number or a thermostat: slide, or tap plus and minus.",
  { docs: "cards-home-value", suggest: forDomains(...DOMAINS) },
)
export class FibbersValue extends HomeCard<ValueConfig> {
  private _number = new NumberOf(this, () => this.config);

  static getStubConfig(
    _hass: HomeAssistant,
    entities: string[],
    others: string[],
  ): ValueConfig {
    return {
      type: "custom:fibbers-value",
      entity: DOMAINS.reduceRight(
        (found, domain) => pickEntity(domain, entities, others, found),
        "input_number.example",
      ),
    };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  protected problem({ entity }: ValueConfig): string | undefined {
    return DOMAINS.includes(String(entity).split(".")[0])
      ? undefined
      : "entity must be an input_number, a number or a climate";
  }

  setConfig(config: ValueConfig): void {
    if (this.config) this._number.bar.settle();
    super.setConfig(config);
  }

  protected watched(): string[] {
    return [this.config.entity];
  }

  protected content(): TemplateResult {
    const { hass } = this;
    const { entity, icon, mode } = this.config;
    const st = hass?.states[entity];
    const name = this.config.name ?? friendlyName(st, entity);
    if (hass && !st) return missing(hass, entity, "entity", name);
    const climate = isClimate(entity);
    if (isUnavail(st))
      return tile(
        line({
          name,
          icon:
            icon ??
            st?.attributes.icon ??
            (climate
              ? "solar:temperature-bold-duotone"
              : "solar:tuning-2-bold-duotone"),
          offline: t(hass, "common.offline"),
        }),
      );
    if (climate) return this._climate(st!, name);
    if (mode === "stepper")
      return tile(
        line({
          name,
          icon: icon ?? st!.attributes.icon,
          control: this._number.stepper(name),
        }),
      );
    return tile(
      html`<b class="${type.name} block leading-6 text-ink">${name}</b>
        ${slider({
          bar: this._number.bar,
          label: name,
          text: this._number.text,
          tall: true,
        })}`,
      { cls: "grid grid-cols-1 gap-2 py-3" },
    );
  }

  /** "Now 20.4°, heating" */
  private _now({ state, attributes: a }: HassEntity): string {
    const { hass } = this;
    let doing = state === "off" ? "off" : "on";
    if (ACTIONS.includes(a.hvac_action)) doing = `action_${a.hvac_action}`;
    const words = t(hass, `climate.${doing}`);
    const temp = Number(a.current_temperature ?? NaN);
    return Number.isFinite(temp)
      ? t(hass, "climate.now", {
          temp: withUnit(hass, temp, "°"),
          doing: words.toLocaleLowerCase(langOf(hass)),
        })
      : words;
  }

  private _climate(st: HassEntity, name: string): TemplateResult {
    const { hass } = this;
    const {
      temperature,
      target_temp_low: low,
      target_temp_high: high,
      hvac_modes: found,
    } = st.attributes;
    const modes = MODES.filter((m) => (found ?? []).includes(m));
    const range = [low, high].map((n) =>
      n == null ? "–" : withUnit(hass, Number(n), "°"),
    );
    let target: unknown = nothing;
    if (temperature != null) target = this._number.stepper(name);
    else if (low != null || high != null)
      target = html`<b class="${type.body} font-bold tabular-nums text-ink"
        >${range.join(" – ")}</b
      >`;
    return tile(
      html`<div class="flex flex-wrap items-center justify-between gap-3">
          <span class="min-w-[100px] flex-1">
            <b
              class="${type.name} block text-ink hyphens-auto [overflow-wrap:anywhere]"
              >${name}</b
            >
            <span class="${type.small} block text-muted">${this._now(st)}</span>
          </span>
          ${target}
        </div>
        ${
          modes.length
            ? choice(
                modes.map((mode) => ({
                  label: t(hass, `climate.mode_${mode}`),
                  on: st.state === mode,
                  onTap: () =>
                    hass?.callService("climate", "set_hvac_mode", {
                      entity_id: st.entity_id,
                      hvac_mode: mode,
                    }),
                })),
                {
                  label: name,
                  grid: `${modes.length === 4 ? "grid-cols-4" : "grid-cols-3"} @max-[280px]:grid-cols-2`,
                },
              )
            : nothing
        }`,
      { cls: "grid grid-cols-1 gap-3 py-3" },
    );
  }
}
