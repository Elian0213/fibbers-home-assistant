/* ================================================================== *
 * fibbers-nav — thin controller for the singleton bar (core/body-layer.ts). No UI of
 * its own; the bar reserves its own bottom space on the view (core/view-reserve.ts)
 * and the card hides its own grid cell (invisible-card.ts), so it can share a
 * section with other cards.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import {
  attach,
  detach,
  reflectBarTheme,
  renderBar,
  type NavConfig,
} from "@core/body-layer";
import { formEditor } from "@core/editor";
import { reflectSheetTheme, updateOpenModalHass } from "@core/body-sheet";
import { nav } from "@core/nav-stack";
import type {
  HassEntity,
  HomeAssistant,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";
import "@shared/icon";

import { InvisibleCard, mockFrame } from "./invisible-card";

const EDITOR_SCHEMA = [
  {
    name: "theme",
    selector: {
      select: {
        mode: "dropdown",
        options: [
          { value: "none", label: "None" },
          { value: "fibbers", label: "Fibbers (dark)" },
          { value: "fibbers-light", label: "Fibbers Light" },
          { value: "auto", label: "Auto" },
          {
            value: "fibbers-global",
            label: "Fibbers Global (this browser session)",
          },
          {
            value: "fibbers-global-light",
            label: "Fibbers Global Light (session)",
          },
        ],
      },
    },
  },
  { name: "respect_sidebar", selector: { boolean: {} } },
  { name: "more_info", selector: { boolean: {} } },
  { name: "offset_bottom", selector: { number: { min: 0, mode: "box" } } },
  { name: "extra_bottom", selector: { number: { min: 0, mode: "box" } } },
];

/** YAML/editor config accepted by `fibbers-nav` (a superset of the bar's config). */
export interface NavCardConfig extends LovelaceCardConfig, NavConfig {}

/**
 * fibbers-nav — thin controller for the singleton bottom bar (core/body-layer.ts);
 * no UI of its own, it just attaches/detaches the body-portal bar.
 */
@customElement("fibbers-nav")
export class FibbersNav extends InvisibleCard implements LovelaceCard {
  @state() private config!: NavCardConfig;

  // The badge entities' state objects as of the last bar render (see `set hass`).
  private _badgeStates: (HassEntity | undefined)[] = [];

  /** Two-tab starter config for the card picker. */
  static getStubConfig(): NavCardConfig {
    return {
      type: "custom:fibbers-nav",
      tabs: [
        {
          name: "Home",
          icon: "solar:home-2-bold-duotone",
          path: "/lovelace/0",
        },
        {
          name: "Lights",
          icon: "solar:lightbulb-bolt-bold-duotone",
          path: "/lovelace/1",
        },
      ],
    };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  /** Validate config, stash it, and (re)attach the bar when already live and not previewing. */
  setConfig(config: NavCardConfig): void {
    if (!config || !Array.isArray(config.tabs) || !config.tabs.length) {
      throw new Error(
        "fibbers-nav: `tabs` must be a non-empty list of {name, icon, path}",
      );
    }
    config.tabs.forEach((t, i) => {
      if (!t || !t.path)
        throw new Error(`fibbers-nav: tabs[${i}] is missing \`path\``);
    });
    if (
      config.offset_bottom != null &&
      !Number.isFinite(Number(config.offset_bottom))
    ) {
      throw new Error(
        "fibbers-nav: `offset_bottom` must be a number of pixels",
      );
    }
    if (
      config.hide_ha_tabs != null &&
      config.hide_ha_tabs !== true &&
      config.hide_ha_tabs !== false &&
      config.hide_ha_tabs !== "header"
    ) {
      throw new Error(
        'fibbers-nav: `hide_ha_tabs` must be false, true, or "header"',
      );
    }
    if (
      config.respect_sidebar != null &&
      typeof config.respect_sidebar !== "boolean"
    ) {
      throw new Error("fibbers-nav: `respect_sidebar` must be true or false");
    }
    if (config.more_info != null && typeof config.more_info !== "boolean") {
      throw new Error("fibbers-nav: `more_info` must be true or false");
    }
    if (
      config.theme != null &&
      ![
        "none",
        "fibbers",
        "fibbers-light",
        "auto",
        "fibbers-global",
        "fibbers-global-light",
      ].includes(config.theme)
    ) {
      throw new Error(
        'fibbers-nav: `theme` must be "fibbers", "fibbers-light", "auto", ' +
          '"fibbers-global", "fibbers-global-light", or "none"',
      );
    }
    if (config.reserve != null && !Number.isFinite(Number(config.reserve))) {
      throw new Error("fibbers-nav: `reserve` must be a number of pixels");
    }
    if (
      config.extra_bottom != null &&
      !Number.isFinite(Number(config.extra_bottom))
    ) {
      throw new Error("fibbers-nav: `extra_bottom` must be a number of pixels");
    }
    this.config = config;
    this._badgeStates = []; // re-render the badges against the new tabs
    if (this.isConnected && !this.preview) attach(this, this.config);
  }

  /** Feed hass to the nav stack; only re-render the bar when a tab carries a live badge. */
  set hass(hass: HomeAssistant) {
    if (this.preview) return; // card picker: never touch the nav singleton
    nav.hassRef = hass;
    reflectBarTheme(hass); // bar + sheet follow HA light/dark like every card
    reflectSheetTheme(hass);
    updateOpenModalHass(hass); // keep an open Fibbers more-info modal live
    // HA replaces a state object whenever it changes, so identity is enough to
    // skip the re-render on the (many) pushes that don't touch a badge entity.
    const badges = (this.config?.tabs || [])
      .filter((t) => t.badge)
      .map((t) => hass.states[t.badge!.entity]);
    if (
      badges.length !== this._badgeStates.length ||
      badges.some((st, i) => st !== this._badgeStates[i])
    ) {
      this._badgeStates = badges;
      if (badges.length) renderBar();
    }
  }

  /** Attach the singleton bar (never from the card picker). */
  connectedCallback(): void {
    super.connectedCallback();
    if (!this.preview && this.config) attach(this, this.config);
  }

  /** Detach the singleton bar. */
  disconnectedCallback(): void {
    super.disconnectedCallback();
    if (!this.preview) detach(this);
  }

  /** A static bar with the configured tabs, the first one lit. */
  protected previewMock(): TemplateResult {
    const tabs = (this.config && this.config.tabs) || [];
    return mockFrame(
      "display:flex;gap:2px;padding:7px 6px",
      tabs.map(
        (tab, i) =>
          html`<div
            style="flex:1;display:flex;flex-direction:column;align-items:center;
                 gap:3px;font:500 10px system-ui;color:${
                   i === 0
                     ? "var(--primary-color)"
                     : "var(--secondary-text-color)"
                 }"
          >
            <fib-icon
              style="--mdc-icon-size:20px"
              icon=${tab.icon || "solar:widget-bold-duotone"}
            ></fib-icon>
            <span>${tab.name || ""}</span>
          </div>`,
      ),
    );
  }
}
