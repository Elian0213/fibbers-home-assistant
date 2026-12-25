// The title of a section.
import { LitElement, html, css, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { type } from "@/foundation/type";
import { reflectTheme } from "@shared/theme-host";
import { twSheet } from "@shared/tw";
import type {
  HomeAssistant,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";

interface SectionConfig extends LovelaceCardConfig {
  label: string;
}

const EDITOR_SCHEMA = [{ name: "label", selector: { text: {} } }];

@registerCard("fibbers-section", "Fibbers Section", "The title of a section.")
export class FibbersSection extends LitElement implements LovelaceCard {
  @state() private config!: SectionConfig;

  static styles = [
    twSheet,
    css`
      :host {
        display: block;
      }
    `,
  ];

  static getStubConfig(): SectionConfig {
    return { type: "custom:fibbers-section", label: "Section" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  setConfig(config: SectionConfig): void {
    if (!config || !config.label) {
      throw new Error("fibbers-section: `label` is required");
    }
    this.config = config;
  }

  /** A static label needs no state — but still follow HA's light/dark mode. */
  set hass(hass: HomeAssistant | undefined) {
    reflectTheme(this, hass);
  }

  render(): TemplateResult {
    if (!this.config) return html``;
    return html`<h2
      class="${type.heading} m-0 px-0.5 pt-0.5 text-ink [overflow-wrap:anywhere]"
    >
      ${this.config.label}
    </h2>`;
  }

  getCardSize(): number {
    return 1;
  }

  getGridOptions(): { columns: string; rows: string } {
    return { columns: "full", rows: "auto" };
  }
}
