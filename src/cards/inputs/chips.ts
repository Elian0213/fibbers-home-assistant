/* A pill row; each chip runs an HA action, with an optional `active_when: {entity,
 * state}` blue tint. */
import { LitElement, html, css, type TemplateResult } from "lit";
import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { property, state } from "lit/decorators.js";

import { chip, chipRow } from "@/foundation/chip";
import { runAction, type ActionConfig } from "@shared/actions";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import type {
  HomeAssistant,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";

const EDITOR_SCHEMA = [
  {
    name: "chips",
    selector: {
      object: {
        multiple: true,
        label_field: "name",
        fields: {
          name: { label: "Name", selector: { text: {} } },
          icon: { label: "Icon", selector: { icon: {} } },
          entity: { label: "Entity", selector: { entity: {} } },
          tap_action: { label: "Tap action", selector: { ui_action: {} } },
          active_when: { label: "Active when", selector: { object: {} } },
        },
      },
    },
  },
];

/** A single chip in a `fibbers-chips` row. */
interface ChipConfig {
  name?: string;
  icon?: string;
  entity?: string;
  action?: ActionConfig;
  tap_action?: ActionConfig;
  active_when?: { entity?: string; state?: string };
}

interface ChipsConfig extends LovelaceCardConfig {
  chips: ChipConfig[];
}

/**
 * fibbers-chips — a pill row; each chip runs an HA action, with an optional
 * `active_when: {entity, state}` blue tint.
 */
@registerCard("fibbers-chips", "Fibbers Chips", "A row of action pills.")
export class FibbersChips extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() private config!: ChipsConfig;

  static styles = [
    twSheet,
    css`
      :host {
        display: block;
      }
    `,
  ];

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  /** Seed config with one example chip — this card takes an action list, not a single entity. */
  static getStubConfig(): ChipsConfig {
    return {
      type: "custom:fibbers-chips",
      chips: [
        {
          name: "All off",
          icon: "solar:power-bold-duotone",
          action: { action: "toggle" },
        },
      ],
    };
  }

  /** Validate + store the config; throws when `chips` isn't a list. */
  setConfig(config: ChipsConfig): void {
    if (!config || !Array.isArray(config.chips)) {
      throw new Error("fibbers-chips: `chips` must be a list");
    }
    this.config = config;
  }

  private _active({ active_when: aw }: ChipConfig): boolean {
    if (!aw || !aw.entity || !this.hass) return false;
    const st = this.hass.states[aw.entity];
    return !!(
      st && (aw.state != null ? st.state === aw.state : st.state === "on")
    );
  }

  render(): TemplateResult {
    const cfg = this.config;
    if (!cfg) return html``;
    return chipRow(
      cfg.chips.map((c) =>
        chip({
          label: c.name || "",
          name: c.entity || "action",
          icon: c.icon,
          on: c.active_when && this._active(c),
          tone: "blue",
          onTap: () =>
            this.hass &&
            runAction(c.action || c.tap_action, this.hass, this, c.entity),
        }),
      ),
    );
  }

  getCardSize(): number {
    return 1;
  }

  getGridOptions(): { columns: string; rows: string } {
    return { columns: "full", rows: "auto" };
  }
}
