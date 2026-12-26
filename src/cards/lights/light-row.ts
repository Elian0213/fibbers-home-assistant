/* The light row for sheets: the icon switches it, the name opens it, and under it a slider for
 * the brightness. A lamp that is only on or off has a switch. */
import { LitElement, html, css, nothing, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import {
  runAction,
  setLightBrightness,
  type ActionConfig,
} from "@shared/actions";
import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { line } from "@/foundation/row";
import { SlideBar, slider } from "@/foundation/slider";
import { entityToggles, onOff } from "@/foundation/switch";
import { t } from "@shared/i18n";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import {
  moreInfo,
  isUnavail,
  brightnessPct,
  friendlyName,
  isLight,
  pickEntity,
} from "@shared/util";
import type {
  HomeAssistant,
  HassEntity,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";

const EDITOR_SCHEMA = [
  { name: "entity", selector: { entity: { domain: "light" } } },
  { name: "name", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
];

interface LightRowConfig extends LovelaceCardConfig {
  entity: string;
  name?: string;
  icon?: string;
  icon_entity?: string;
  icon_tap_action?: ActionConfig;
  compact?: boolean;
  siblings?: string[];
  groupName?: string;
}

/**
 * fibbers-light-row — the light row for sheets: icon, name, what it shows
 * (`Warm`), and a slider bound to brightness_pct.
 */
@registerCard(
  "fibbers-light-row",
  "Fibbers Light Row",
  "Light row with a brightness slider, for sheets.",
  {
    docs: "cards-rooms-lights-scenes-light-row",
    suggest: (hass, id) =>
      isLight(id) && !Array.isArray(hass.states[id]?.attributes.entity_id)
        ? { entity: id }
        : null,
  },
)
export class FibbersLightRow extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() private config!: LightRowConfig;

  private _toggles = entityToggles(this, { domain: "light" });

  private _bar = new SlideBar(this, {
    current: () => brightnessPct(this._st()),
    commit: (pct) =>
      setLightBrightness(this.hass, this.config.entity, Math.round(pct)),
    keyStep: 5,
  });

  static styles = [
    twSheet,
    css`
      :host {
        display: block;
      }
    `,
  ];

  /** HA calls this to seed a fresh card — pick a real light so the default isn't empty. */
  static getStubConfig(
    _hass: HomeAssistant,
    entities: string[],
    entitiesFallback: string[],
  ): LightRowConfig {
    return {
      type: "custom:fibbers-light-row",
      entity: pickEntity("light", entities, entitiesFallback, "light.example"),
    };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  /** Validate + store the config; throws on a missing entity / malformed action so the editor surfaces it. */
  setConfig(config: LightRowConfig): void {
    if (!config || !config.entity) {
      throw new Error("fibbers-light-row: `entity` is required");
    }
    if (
      config.icon_tap_action != null &&
      (typeof config.icon_tap_action !== "object" ||
        typeof config.icon_tap_action.action !== "string")
    ) {
      throw new Error(
        "fibbers-light-row: `icon_tap_action` must be a HA action object (with an `action`)",
      );
    }
    if (this.config && this.config.entity !== config.entity) this._bar.settle();
    this.config = config;
  }

  // on/off-only light (supported_color_modes === ["onoff"]) → plain toggle, not a
  // slider; no attribute (legacy) means dimmable.
  private _dimmable(): boolean {
    const st = this._st();
    const modes = st && st.attributes.supported_color_modes;
    return !Array.isArray(modes) || modes.some((m: string) => m !== "onoff");
  }

  private _st(): HassEntity | undefined {
    return this.hass && this.hass.states[this.config.entity];
  }

  private _warmth(): string {
    const st = this._st();
    if (!st) return "";
    const hl = this.hass;
    const mode = st.attributes.color_mode;
    if (mode && ["hs", "rgb", "rgbw", "rgbww", "xy"].includes(mode))
      return t(hl, "light_row.color");
    const k =
      st.attributes.color_temp_kelvin ||
      (st.attributes.color_temp
        ? Math.round(1e6 / st.attributes.color_temp)
        : null);
    if (k == null) return "";
    if (k < 3000) return t(hl, "light_row.warm");
    if (k < 4600) return t(hl, "light_row.neutral");
    return t(hl, "light_row.cool");
  }

  private _iconAction(): ActionConfig {
    return this.config.icon_tap_action || { action: "toggle" };
  }

  private _moreInfo(): void {
    const cfg = this.config;
    // A group member carries its siblings so the modal can switch lamps in place.
    const extra = Array.isArray(cfg.siblings)
      ? { siblings: cfg.siblings, groupName: cfg.groupName }
      : undefined;
    moreInfo(this, cfg.entity, extra);
  }

  render(): TemplateResult {
    const cfg = this.config;
    if (!cfg) return html``;
    const st = this._st();
    const hl = this.hass;
    const offline = isUnavail(st);
    const on = !offline && st!.state === "on";
    const dimmable = this._dimmable();
    const name = cfg.name || friendlyName(st, cfg.entity);
    return html`<div class=${cfg.compact ? "" : "py-1"}>
      ${line({
        name,
        icon:
          cfg.icon ||
          (st && st.attributes.icon) ||
          "solar:lightbulb-bold-duotone",
        lit: on,
        onIcon: offline
          ? undefined
          : () =>
              runAction(
                this._iconAction(),
                this.hass,
                this,
                cfg.icon_entity || cfg.entity,
              ),
        second: on
          ? (dimmable && this._warmth()) || t(hl, "light_row.on")
          : t(hl, "light_row.off"),
        offline: offline ? t(hl, "common.offline") : undefined,
        control: dimmable ? undefined : onOff(this._toggles(cfg.entity, name)),
        onOpen: () => this._moreInfo(),
      })}
      ${
        dimmable && !offline ? slider({ bar: this._bar, label: name }) : nothing
      }
    </div>`;
  }

  getCardSize(): number {
    return 1;
  }

  getGridOptions(): { columns: string; rows: string } {
    return { columns: "full", rows: "auto" };
  }
}
