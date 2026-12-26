/* Switch row for input_boolean/switch/automation (shared pill). Optional
 * `secondary`/`secondary_entity` subline and `confirm` guard. */
import { LitElement, html, css, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { forDomains, registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { line, tile } from "@/foundation/row";
import { entityToggles, onOff } from "@/foundation/switch";
import { t } from "@shared/i18n";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import { fmtState, friendlyName, pickEntity } from "@shared/util";
import type {
  HomeAssistant,
  HassEntity,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";
import "@shared/icon";

interface ToggleConfig extends LovelaceCardConfig {
  entity: string;
  name?: string;
  icon?: string;
  secondary?: string;
  secondary_entity?: string;
  confirm?: boolean;
}

const EDITOR_SCHEMA = [
  { name: "entity", selector: { entity: {} } },
  { name: "name", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
  { name: "secondary", selector: { text: {} } },
  { name: "secondary_entity", selector: { entity: {} } },
  { name: "confirm", selector: { boolean: {} } },
];

/**
 * fibbers-toggle — switch row for input_boolean/switch/automation on a shared pill.
 * Optional `secondary`/`secondary_entity` subline and a `confirm` guard.
 */
@registerCard(
  "fibbers-toggle",
  "Fibbers Toggle",
  "Switch row for input_boolean, switch and automation.",
  {
    docs: "cards-inputs-controls-toggle",
    suggest: forDomains("input_boolean", "switch"),
  },
)
export class FibbersToggle extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() private config!: ToggleConfig;

  private _toggles = entityToggles(this, {
    ask: () => {
      const { confirm, name, entity } = this.config;
      // eslint-disable-next-line no-alert -- `confirm: true` asks with the browser's own dialog
      return !confirm || window.confirm(`${name || entity}?`);
    },
  });

  static styles = [
    twSheet,
    css`
      :host {
        display: block;
      }
    `,
  ];

  static getStubConfig(
    _hass: HomeAssistant,
    entities: string[],
    entitiesFallback: string[],
  ): ToggleConfig {
    return {
      type: "custom:fibbers-toggle",
      entity: pickEntity(
        "input_boolean",
        entities,
        entitiesFallback,
        pickEntity(
          "switch",
          entities,
          entitiesFallback,
          "input_boolean.example",
        ),
      ),
    };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  /** Validate + store the config; throws when `entity` is missing (any domain is accepted). */
  setConfig(config: ToggleConfig): void {
    if (!config || !config.entity) {
      throw new Error("fibbers-toggle: `entity` is required");
    }
    this.config = config;
  }

  private _st(): HassEntity | undefined {
    return this.hass && this.hass.states[this.config.entity];
  }

  private _secondary(): string {
    const { hass } = this;
    const cfg = this.config;
    if (cfg.secondary) return cfg.secondary;
    if (cfg.secondary_entity && hass) {
      const s = hass.states[cfg.secondary_entity];
      return s ? fmtState(hass, s) : "";
    }
    return "";
  }

  render(): TemplateResult {
    const cfg = this.config;
    if (!cfg) return html``;
    const st = this._st();
    const name = cfg.name || friendlyName(st, cfg.entity);
    let offline: string | undefined;
    if (!st) offline = t(this.hass, "common.not_available");
    else if (st.state === "unavailable")
      offline = t(this.hass, "common.offline");
    return tile(
      line({
        name,
        icon: cfg.icon || st?.attributes.icon || "solar:power-bold-duotone",
        lit: st?.state === "on",
        second: this._secondary(),
        offline,
        control: onOff(this._toggles(cfg.entity, name)),
      }),
    );
  }

  getCardSize(): number {
    return 1;
  }

  getGridOptions(): { columns: string; rows: string } {
    return { columns: "full", rows: "auto" };
  }
}
