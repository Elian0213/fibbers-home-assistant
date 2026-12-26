// The title of a section, or with `variant: page` that of a page.
import { LitElement, html, css, nothing, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { missing } from "@/foundation/states";
import { type } from "@/foundation/type";
import { lampsNow, lampsOf } from "@/cards/lights/room-window";
import { t } from "@shared/i18n";
import { ThemeController } from "@shared/theme-host";
import { twSheet } from "@shared/tw";
import type {
  HomeAssistant,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";

interface SectionConfig extends LovelaceCardConfig {
  label: string;
  variant?: "page";
  /** On a page: the lights whose count is next to the title. */
  entity?: string;
}

const EDITOR_SCHEMA = [
  { name: "label", selector: { text: {} } },
  {
    name: "variant",
    selector: { select: { options: [{ value: "page", label: "Page" }] } },
  },
  { name: "entity", selector: { entity: { domain: "light" } } },
];

@registerCard("fibbers-section", "Fibbers Section", "The title of a section.", {
  docs: "cards-shell-navigation-section",
})
export class FibbersSection extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() private config!: SectionConfig;

  static styles = [
    twSheet,
    css`
      :host {
        display: block;
      }
      /* Under another card in its section: as far from it as a new section is. */
      :host([follows]) {
        padding-top: calc(
          var(--ha-view-sections-row-gap, 24px) - var(
              --ha-section-grid-row-gap,
              8px
            )
        );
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

  // In a sections view the card sits in a cell of its section. The title of a page doesn't count
  // as a card above it.
  updated(): void {
    const page = this.config?.variant === "page";
    const cell = this.closest(".card") ?? this;
    const before = cell.previousElementSibling;
    const inSection =
      cell !== this || !!this.parentElement?.classList.contains("section");
    this.toggleAttribute("page", page);
    this.toggleAttribute(
      "follows",
      !page &&
        inSection &&
        !!before &&
        !before.matches("[page]") &&
        !before.querySelector("fibbers-section[page]"),
    );
  }

  private _page(): TemplateResult {
    const { hass } = this;
    const { label, entity } = this.config;
    if (entity && hass && !hass.states[entity])
      return missing(hass, entity, "entity");
    const lamps = lampsOf(hass, [entity]);
    return html`<div
      class="flex min-h-[44px] flex-wrap items-center justify-between gap-x-[12px] px-[4px]"
    >
      <h1 class="${type.title} m-0 text-ink [overflow-wrap:anywhere]">
        ${label}
      </h1>
      ${
        lamps.length
          ? html`<span class="${type.small} tabular-nums text-ink2"
              >${t(hass, "room.state_count", {
                on: lampsNow(hass, lamps).on,
                total: lamps.length,
              })}</span
            >`
          : nothing
      }
    </div>`;
  }

  render(): TemplateResult {
    if (!this.config) return html``;
    if (this.config.variant === "page") return this._page();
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
