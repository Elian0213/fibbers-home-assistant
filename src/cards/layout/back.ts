// "Back to X" from the nav stack; `fallback` on cold deep-link.
import { LitElement, html, css, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { inEditor } from "@core/in-editor";
import { arrow } from "@/foundation/row";
import { type } from "@/foundation/type";
import { nav, previous, goBack, startNav, stopNav } from "@core/nav-stack";
import { t } from "@shared/i18n";
import { reflectTheme } from "@shared/theme-host";
import { twSheet } from "@shared/tw";
import { norm } from "@shared/util";
import { cx, pressable } from "@/foundation/variants";
import type {
  HomeAssistant,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";
import "@shared/icon";

interface BackConfig extends LovelaceCardConfig {
  label?: string;
  fallback?: string;
  labels?: Record<string, string>;
  icon?: string;
}

// `labels` (a per-route name map) stays YAML-only — a dict a form can't sensibly edit.
const EDITOR_SCHEMA = [
  { name: "label", selector: { text: {} } },
  { name: "fallback", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
];

/**
 * fibbers-back — "Back to X" button driven by the nav stack; falls back to
 * `fallback` on a cold deep-link where there's no history to pop.
 */
@registerCard(
  "fibbers-back",
  "Fibbers Back",
  "Back control driven by a real navigation stack.",
  { docs: "cards-shell-navigation-back" },
)
export class FibbersBack extends LitElement implements LovelaceCard {
  @state() private config!: BackConfig;

  @state() private _label = "";

  private _onRoute?: () => void;

  private _tracking = false;

  static styles = [
    twSheet,
    css`
      :host {
        display: block;
      }
    `,
  ];

  static getStubConfig(): BackConfig {
    return { type: "custom:fibbers-back", fallback: "/lovelace/0" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  setConfig(config: BackConfig): void {
    this.config = config || {};
    this._compute();
  }

  /** The label comes from the nav stack, not hass — but follow HA's light/dark mode. */
  set hass(hass: HomeAssistant | undefined) {
    reflectTheme(this, hass);
  }

  /** Start route tracking + subscribe so the label follows the current previous page. */
  connectedCallback(): void {
    super.connectedCallback();
    reflectTheme(this, nav.hassRef); // paint the theme before HA's first hass push
    // A back card needs the stack maintained even without a nav bar — but not
    // from inside the dashboard editor's preview.
    this._tracking = !inEditor(this);
    if (this._tracking) startNav();
    this._onRoute = () => this._compute();
    nav.listeners.add(this._onRoute);
    this._compute();
  }

  /** Drop the subscription and release the route-tracking ref-count. */
  disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this._onRoute) nav.listeners.delete(this._onRoute);
    if (this._tracking) stopNav();
    this._tracking = false;
  }

  private _compute(): void {
    const c = this.config || {};
    if (c.label) {
      this._label = c.label;
      return;
    }
    const prev = previous() || c.fallback;
    const names = c.labels || {};
    const name = prev ? names[norm(prev)] || names[prev] : null;
    const hl = nav.hassRef;
    this._label = name ? t(hl, "back.back_to", { name }) : t(hl, "back.back");
  }

  /** Full-width back button; tap pops the nav stack (or routes to `fallback`). */
  render(): TemplateResult {
    const c = this.config || {};
    return html`<button
      type="button"
      class="${cx(
        "flex min-h-[48px] w-full items-center gap-2 rounded-[14px] border border-line bg-card px-4 py-2 text-left font-semibold text-ink2 active:bg-card2",
        type.small,
        pressable({ hover: "tint" }),
      )}"
      @click=${() => goBack(c.fallback)}
    >
      ${
        c.icon
          ? html`<fib-icon
              class="h-[18px] w-[18px] flex-none [--mdc-icon-size:18px]"
              icon=${c.icon}
            ></fib-icon>`
          : html`<span class="flex flex-none rotate-180">${arrow}</span>`
      }
      <span class="min-w-0 [overflow-wrap:anywhere]">${this._label}</span>
    </button>`;
  }

  getCardSize(): number {
    return 1;
  }

  getGridOptions(): { columns: string; rows: string } {
    return { columns: "full", rows: "auto" };
  }
}
