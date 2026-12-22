/* ================================================================== *
 * fibbers-sheet — invisible card (invisible-card.ts); registers {id, title,
 * cards[]} with the sheet layer (core/body-sheet.ts), which opens on hash `#<id>`.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { formEditor } from "@core/editor";
import type { ChildCards } from "@shared/child-cards";
import { customElement, state } from "lit/decorators.js";

import {
  registerSheet,
  unregisterSheet,
  updateSheetHass,
  type SheetCard,
} from "@core/body-sheet";
import type {
  HomeAssistant,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";
import "@shared/icon";

import { InvisibleCard, mockFrame } from "./invisible-card";

const EDITOR_SCHEMA = [
  { name: "id", required: true, selector: { text: {} } },
  { name: "title", selector: { text: {} } },
  { name: "subtitle", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
  // Nested cards have no form; edit them as YAML here or in the sheet's own view.
  { name: "cards", selector: { object: {} } },
];

/** YAML/editor config accepted by `fibbers-sheet`. */
export interface SheetCardConfig extends LovelaceCardConfig {
  id: string;
  title?: string;
  subtitle?: string;
  icon?: string;
  cards?: unknown[];
}

/**
 * fibbers-sheet — invisible card that registers {id, title, cards[]} with the
 * sheet layer (core/body-sheet.ts), which opens on hash `#<id>`.
 */
@customElement("fibbers-sheet")
export class FibbersSheet extends InvisibleCard implements LovelaceCard {
  // Reactive config — kept as `_config` because the sheet singleton reads it by
  // that name off the card instance it's handed.
  @state() private _config?: SheetCardConfig;

  // Read by the body-sheet singleton off the card instance, so not `private`.
  _hass?: HomeAssistant;

  // The child cards, built by the sheet layer on the first open and kept.
  _children?: ChildCards;

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  /** Minimal room-sheet starter config for the card picker. */
  static getStubConfig(): SheetCardConfig {
    return {
      type: "custom:fibbers-sheet",
      id: "room",
      title: "Room",
      icon: "solar:sofa-2-bold-duotone",
      cards: [],
    };
  }

  /** Validate config; re-register under the new id when it changes on a live card. */
  setConfig(config: SheetCardConfig): void {
    if (!config || !config.id || typeof config.id !== "string") {
      throw new Error("fibbers-sheet: `id` (a unique string) is required");
    }
    if (config.cards != null && !Array.isArray(config.cards)) {
      throw new Error("fibbers-sheet: `cards` must be a list");
    }
    if (
      this._config &&
      this._config.id !== config.id &&
      this.isConnected &&
      !this.preview
    ) {
      unregisterSheet(this._config.id, this as unknown as SheetCard);
    }
    this._config = config;
    this._children = undefined; // rebuilt from the new config on the next open
    if (this.isConnected && !this.preview)
      registerSheet(config.id, this as unknown as SheetCard);
  }

  /** Forward hass to the registered sheet so its lazy-built cards stay live. */
  set hass(hass: HomeAssistant) {
    if (this.preview) return; // card picker: never touch the sheet singleton
    this._hass = hass;
    if (this._config) updateSheetHass(this._config.id, hass);
  }

  /** Register with the sheet layer (never from the card picker). */
  connectedCallback(): void {
    super.connectedCallback();
    if (!this.preview && this._config)
      registerSheet(this._config.id, this as unknown as SheetCard);
  }

  /** Unregister from the sheet layer. */
  disconnectedCallback(): void {
    super.disconnectedCallback();
    if (!this.preview && this._config)
      unregisterSheet(this._config.id, this as unknown as SheetCard);
  }

  /** A summary tile of the sheet it defines. */
  protected previewMock(): TemplateResult {
    const c = this._config || ({} as SheetCardConfig);
    return mockFrame(
      "display:flex;align-items:center;gap:10px;padding:13px",
      html`<div
          style="display:flex;width:36px;height:36px;align-items:center;
               justify-content:center;border-radius:10px;
               background:var(--secondary-background-color)"
        >
          <fib-icon
            style="--mdc-icon-size:19px;color:var(--primary-color)"
            icon=${c.icon || "solar:widget-bold-duotone"}
          ></fib-icon>
        </div>
        <div style="font:600 13px system-ui;color:var(--primary-text-color)">
          ${c.title || c.id || "Sheet"}
          <div
            style="font:500 11px system-ui;color:var(--secondary-text-color)"
          >
            opens on #${c.id || "id"}
          </div>
        </div>`,
    );
  }
}
