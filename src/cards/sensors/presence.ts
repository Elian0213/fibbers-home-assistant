/* Who is home: a row per person with Home or Away. `people` lists them, or it takes
 * every `person.*`. */
import { LitElement, html, css, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { row, tile } from "@/foundation/row";
import { type } from "@/foundation/type";
import { t } from "@shared/i18n";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import { moreInfo } from "@shared/util";
import type {
  HomeAssistant,
  HassEntity,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";
import "@shared/icon";

interface PresenceConfig extends LovelaceCardConfig {
  people?: string[];
  title?: boolean;
  /** `false`: without "2 home". */
  count?: boolean;
}

const EDITOR_SCHEMA = [
  {
    name: "people",
    selector: { entity: { domain: "person", multiple: true } },
  },
  { name: "title", selector: { boolean: {} } },
  { name: "count", selector: { boolean: {} } },
];

/**
 * fibbers-presence — "who's home" summary over person tiles (home/away, green
 * when home). `people` lists them, or it auto-collects every `person.*`.
 */
@registerCard(
  "fibbers-presence",
  "Fibbers Presence",
  "Who's home — person tiles with a summary.",
  {
    docs: "cards-status-data-presence",
    suggest: (_hass, id) =>
      id.startsWith("person.") ? { people: [id] } : null,
  },
)
export class FibbersPresence extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() private config!: PresenceConfig;

  static styles = [
    twSheet,
    css`
      :host {
        display: block;
      }
    `,
  ];

  static getStubConfig(): PresenceConfig {
    return { type: "custom:fibbers-presence" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  /** Store the config; throws when `people` is present but not a list so the editor surfaces it. */
  setConfig(config: PresenceConfig): void {
    if (config && config.people != null && !Array.isArray(config.people)) {
      throw new Error("fibbers-presence: `people` must be a list of entities");
    }
    this.config = config || {};
  }

  private _people(): string[] {
    if (Array.isArray(this.config.people)) return this.config.people;
    if (!this.hass) return [];
    return Object.keys(this.hass.states)
      .filter((id) => id.startsWith("person."))
      .sort();
  }

  private _isHome(st: HassEntity | undefined): boolean {
    return !!st && st.state === "home";
  }

  private _stateLabel(st: HassEntity): string {
    const hl = this.hass;
    if (st.state === "home") return t(hl, "presence.home");
    if (st.state === "not_home") return t(hl, "presence.away");
    if (st.state === "unknown") return t(hl, "presence.unknown");
    return st.state;
  }

  private _moreInfo(entity: string): void {
    moreInfo(this, entity);
  }

  // --- render helpers ------------------------------------------------

  private _renderHeader(hl: unknown, homeCount: number): TemplateResult {
    const { title, count } = this.config;
    if (title === false && count === false) return html``;
    return html`<div
      class="flex min-h-[48px] flex-wrap items-center justify-between gap-x-3"
    >
      ${
        title === false
          ? ""
          : html`<h2 class="${type.heading} m-0 text-ink">
              ${t(hl, "presence.title")}
            </h2>`
      }
      ${
        count === false
          ? ""
          : html`<span class="${type.small} font-semibold text-ink2"
              >${homeCount === 0 ? t(hl, "presence.nobody_home") : t(hl, "presence.count_home", { n: homeCount })}</span
            >`
      }
    </div>`;
  }

  private _renderPerson(id: string): TemplateResult {
    const st = this.hass && this.hass.states[id];
    const name: string = st?.attributes?.friendly_name || id.split(".")[1];
    const gone = st ? "common.offline" : "common.not_available";
    const picture = st?.attributes?.entity_picture;
    return row({
      name,
      letter: picture ? undefined : name.charAt(0).toUpperCase(),
      picture,
      value: st && this._stateLabel(st),
      quiet: true,
      arrow: false,
      offline:
        !st || st.state === "unavailable" ? t(this.hass, gone) : undefined,
      onOpen: () => this._moreInfo(id),
    });
  }

  render(): TemplateResult {
    const people = this._people();
    const hl = this.hass;
    const homeCount = people.filter((id) =>
      this._isHome(this.hass && this.hass.states[id]),
    ).length;

    return tile(
      html`${this._renderHeader(hl, homeCount)}
        <ul>
          ${people.map((id) => this._renderPerson(id))}
        </ul>`,
    );
  }

  getCardSize(): number {
    return 1;
  }

  getGridOptions(): { columns: string; rows: string } {
    return { columns: "full", rows: "auto" };
  }
}
