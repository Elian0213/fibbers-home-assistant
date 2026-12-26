// The title of the home page: the time of day, and who is home.
import { LitElement, html, css, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { missing } from "@/foundation/states";
import { type } from "@/foundation/type";
import { t } from "@shared/i18n";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import { friendlyName } from "@shared/util";
import type {
  HomeAssistant,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";

const PERIODS = [
  { until: 6, key: "night" },
  { until: 12, key: "morning" },
  { until: 18, key: "afternoon" },
  { until: 23, key: "evening" },
  { until: 24, key: "night" },
];

// Join names as "A", "A and B", "A, B and C" (the conjunction is localised).
function joinNames(names: string[], and: string): string {
  if (names.length <= 1) return names[0] || "";
  return `${names.slice(0, -1).join(", ")} ${and} ${names[names.length - 1]}`;
}

interface GreetingConfig extends LovelaceCardConfig {
  people?: string[];
  name_from?: string;
}

const EDITOR_SCHEMA = [
  {
    name: "people",
    selector: { entity: { domain: "person", multiple: true } },
  },
  { name: "name_from", selector: { entity: {} } },
];

@registerCard(
  "fibbers-greeting",
  "Fibbers Greeting",
  "The title of the home page: the time of day, and who is home.",
  { docs: "cards-shell-navigation-greeting" },
)
export class FibbersGreeting extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() private config!: GreetingConfig;

  static styles = [
    twSheet,
    css`
      :host {
        display: block;
      }
    `,
  ];

  static getStubConfig(): GreetingConfig {
    return { type: "custom:fibbers-greeting" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  /** Store the config (all fields optional beyond its presence). */
  setConfig(config: GreetingConfig): void {
    if (!config) throw new Error("fibbers-greeting: config required");
    this.config = config;
  }

  private _people(): string[] {
    const cfg = this.config;
    if (Array.isArray(cfg.people)) return cfg.people;
    if (!this.hass) return [];
    return Object.keys(this.hass.states)
      .filter((id) => id.startsWith("person."))
      .sort();
  }

  private _home(): string {
    const { hass } = this;
    if (!hass) return "";
    const home = this._people()
      .map((id) => hass.states[id])
      .filter((st) => st && st.state === "home")
      .map((st) => friendlyName(st));
    return home.length
      ? t(hass, "greeting.at_home", {
          names: joinNames(home, t(hass, "common.and")),
          count: home.length,
        })
      : t(hass, "greeting.nobody_home");
  }

  // Who is home is on the right, and under the title when it doesn't fit next to it.
  render(): TemplateResult {
    const cfg = this.config;
    if (!cfg) return html``;
    const { hass } = this;
    const gone = hass && cfg.people?.find((id) => !hass.states[id]);
    if (gone) return missing(hass, gone, "people");
    const hour = new Date().getHours();
    const period = PERIODS.find((p) => hour < p.until) ?? PERIODS[0];
    let title = t(this.hass, `greeting.${period.key}`);
    const named = cfg.name_from && this.hass?.states[cfg.name_from];
    if (named && named.attributes.friendly_name)
      title += `, ${named.attributes.friendly_name}`;

    return html`<div
      class="flex min-h-[44px] flex-wrap items-center justify-between gap-x-[12px] px-[4px]"
    >
      <h1 class="${type.title} m-0 text-ink [overflow-wrap:anywhere]">
        ${title}
      </h1>
      <span class="${type.small} text-ink2 [overflow-wrap:anywhere]"
        >${this._home()}</span
      >
    </div>`;
  }

  getCardSize(): number {
    return 1;
  }

  getGridOptions(): { columns: string; rows: string } {
    return { columns: "full", rows: "auto" };
  }
}
