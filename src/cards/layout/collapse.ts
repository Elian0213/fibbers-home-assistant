/* A titled card that opens to show other cards. The header is a real disclosure button
 * with a one-line summary (static text, or an entity's state or attribute); the child
 * cards are created on the first open (shared/child-cards.ts) and kept. Whether it is
 * open is remembered on this device (collapse-store.ts). Unlike the invisible cards it
 * is an ordinary grid card and never touches its section. */
import {
  LitElement,
  css,
  html,
  nothing,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { property, state } from "lit/decorators.js";

import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { arrowTo } from "@/foundation/row";
import { type } from "@/foundation/type";
import { ChildCards } from "@shared/child-cards";
import { hassChanged } from "@shared/hass-gate";
import { t } from "@shared/i18n";
import { ThemeController } from "@shared/theme-host";
import { twSheet } from "@shared/tw";
import { fmtState, isUnavail } from "@shared/util";
import { cx, pressable } from "@/foundation/variants";
import type {
  HomeAssistant,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";
import "@shared/icon";

import { collapseKey, loadOpen, saveOpen } from "./collapse-store";

interface CollapseConfig extends LovelaceCardConfig {
  title: string;
  icon?: string;
  /** Static text beside the title. */
  summary?: string;
  /** Or: this entity's state (or `summary_attribute`) beside the title. */
  summary_entity?: string;
  summary_attribute?: string;
  /** Remembers the open state under this id; default a hash of the title. */
  id?: string;
  /** Open the first time, before anything was remembered. */
  open?: boolean;
  cards?: unknown[];
}

const EDITOR_SCHEMA = [
  { name: "title", required: true, selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
  { name: "summary", selector: { text: {} } },
  { name: "summary_entity", selector: { entity: {} } },
  { name: "summary_attribute", selector: { text: {} } },
  { name: "id", selector: { text: {} } },
  { name: "open", selector: { boolean: {} } },
  // Nested cards have no form; edit them as YAML here.
  { name: "cards", selector: { object: {} } },
];

type HassWithAttr = HomeAssistant & {
  formatEntityAttributeValue?: (
    st: HomeAssistant["states"][string],
    attr: string,
  ) => string;
};

@registerCard(
  "fibbers-collapse",
  "Fibbers Collapse",
  "A titled card with a summary that opens to show other cards; remembers whether it is open.",
  { docs: "cards-shell-navigation-collapse" },
)
export class FibbersCollapse extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  @property({ type: Boolean }) preview = false;

  @state() private _config?: CollapseConfig;

  @state() private _open = false;

  @state() private _failed = false;

  _theme = new ThemeController(this);

  // Re-render when the children arrive after the card helpers loaded.
  private _children = new ChildCards(() => this.requestUpdate());

  private _built = false;

  static styles = [
    twSheet,
    css`
      :host {
        display: block;
      }
    `,
  ];

  static getStubConfig(): CollapseConfig {
    return {
      type: "custom:fibbers-collapse",
      title: "Details",
      summary: "2 cards",
      cards: [],
    };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  setConfig(config: CollapseConfig): void {
    if (!config || typeof config.title !== "string" || !config.title)
      throw new Error("fibbers-collapse: `title` is required");
    if (config.cards != null && !Array.isArray(config.cards))
      throw new Error("fibbers-collapse: `cards` must be a list");
    this._config = config;
    this._built = false;
    this._failed = false;
    this._open = loadOpen(collapseKey(config), !!config.open);
    if (this._open) this._build();
  }

  /**
   * Children render themselves, so they get every hass; this card only
   * re-renders for its summary entity (and language, theme, config).
   */
  protected shouldUpdate(changed: PropertyValues): boolean {
    if (changed.has("hass")) this._children.hass = this.hass;
    if (changed.has("preview")) this._children.preview = this.preview;
    return hassChanged(changed, this.hass, [this._config?.summary_entity]);
  }

  private _build(): void {
    if (this._built || !this._config) return;
    this._built = true;
    this._children.hass = this.hass;
    this._children.preview = this.preview;
    this._children.build(this._config.cards || []).catch(() => {
      this._failed = true;
    });
  }

  private _toggle(): void {
    if (!this._config) return;
    this._open = !this._open;
    saveOpen(collapseKey(this._config), this._open);
    if (this._open) this._build();
  }

  /** The summary comes from an entity that isn't there. */
  private _gone(): boolean {
    const { summary, summary_entity: id } = this._config!;
    return !summary && !!id && !!this.hass && isUnavail(this.hass.states[id]);
  }

  private _summary(): string {
    const c = this._config!;
    if (c.summary) return c.summary;
    if (!c.summary_entity || !this.hass) return "";
    const st = this.hass.states[c.summary_entity];
    if (this._gone()) return t(this.hass, "common.not_available");
    const attr = c.summary_attribute;
    if (!attr) return fmtState(this.hass, st);
    const h = this.hass as HassWithAttr;
    if (typeof h.formatEntityAttributeValue === "function")
      return h.formatEntityAttributeValue(st, attr);
    return String(st.attributes[attr] ?? "");
  }

  render(): TemplateResult {
    const c = this._config;
    if (!c) return html``;
    const summary = this._summary();
    return html`<div class="rounded-[20px] border border-line bg-card">
      <button
        type="button"
        id="toggle"
        class="${cx(
          "flex min-h-[68px] w-full items-center gap-3 rounded-[20px] border-0 bg-transparent [container-type:inline-size]",
          "px-4 py-2 text-left font-[inherit] text-ink",
          "focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent",
          pressable({ hover: "none" }),
        )}"
        aria-expanded=${this._open ? "true" : "false"}
        aria-controls="panel"
        @click=${() => this._toggle()}
      >
        ${
          c.icon
            ? html`<span
                class="flex h-[44px] w-[44px] flex-none items-center justify-center rounded-[14px] bg-card2 text-ink2 @max-[240px]:hidden"
                ><fib-icon
                  class="h-[24px] w-[24px] [--mdc-icon-size:24px]"
                  icon=${c.icon}
                ></fib-icon
              ></span>`
            : nothing
        }
        <span
          class="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3"
        >
          <span
            class="${type.name} min-w-0 hyphens-auto [overflow-wrap:anywhere]"
            >${c.title}</span
          >
          ${
            summary
              ? html`<span
                  class=${cx(
                    "min-w-0 tabular-nums [overflow-wrap:anywhere]",
                    type.small,
                    this._gone() ? "font-semibold text-amber" : "text-ink2",
                  )}
                  >${summary}</span
                >`
              : nothing
          }
        </span>
        ${arrowTo(this._open ? "up" : "down")}
      </button>
      <div
        id="panel"
        role="region"
        aria-labelledby="toggle"
        class="grid gap-2.5 px-2.5 pb-2.5"
        ?hidden=${!this._open}
      >
        ${
          this._failed
            ? html`<p class="px-1 ${type.small} text-ink2" role="status">
                ${t(this.hass, "sheet.load_error")}
              </p>`
            : this._children.cards
        }
      </div>
    </div>`;
  }

  getCardSize(): number {
    return this._open ? 1 + (this._config?.cards?.length ?? 0) * 2 : 1;
  }

  getGridOptions(): { columns: string; rows: string } {
    return { columns: "full", rows: "auto" };
  }
}
