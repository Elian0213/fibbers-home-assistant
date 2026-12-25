/* Scene tiles; the most-recently-applied one is highlighted. `favourites: N` shows the
 * first N and collapses the rest behind a drawer. */
import { LitElement, html, css, type TemplateResult } from "lit";
import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { property, state } from "lit/decorators.js";

import { arrowTo } from "@/foundation/row";
import { type } from "@/foundation/type";
import { t } from "@shared/i18n";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import { cx, pressable } from "@shared/variants";
import type {
  HomeAssistant,
  HassEntity,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";
import "@shared/icon";

const EDITOR_SCHEMA = [
  {
    name: "scenes",
    selector: {
      object: {
        multiple: true,
        label_field: "name",
        fields: {
          scene: {
            label: "Scene",
            required: true,
            selector: { entity: { domain: "scene" } },
          },
          name: { label: "Name", selector: { text: {} } },
          icon: { label: "Icon", selector: { icon: {} } },
        },
      },
    },
  },
  { name: "favourites", selector: { number: { min: 1, max: 24 } } },
];

const activatedAt = (st: HassEntity | null | undefined): number => {
  if (!st) return 0;
  const raw =
    (st.attributes && st.attributes.last_activated) || st.state || null;
  const ts = raw ? Date.parse(raw) : NaN;
  return Number.isNaN(ts) ? 0 : ts;
};

/** A single scene tile in a `fibbers-scene` list. */
interface SceneConfig {
  scene: string;
  name?: string;
  icon?: string;
}

interface ScenesConfig extends LovelaceCardConfig {
  scenes: SceneConfig[];
  favourites?: number;
}

/**
 * fibbers-scene — scene tiles; the most-recently-applied one is highlighted.
 * `favourites: N` shows the first N and collapses the rest behind a drawer.
 */
@registerCard(
  "fibbers-scene",
  "Fibbers Scene",
  "Scene tiles that highlight the active scene.",
)
export class FibbersScene extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() private config!: ScenesConfig;

  @state() private _open = false;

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

  /** Seed config with one example scene — this card takes a list, not a single entity. */
  static getStubConfig(): ScenesConfig {
    return {
      type: "custom:fibbers-scene",
      scenes: [
        {
          name: "Evening",
          icon: "solar:moon-bold-duotone",
          scene: "scene.example",
        },
      ],
    };
  }

  /** Validate + store the config; throws on an empty `scenes` list, a scene missing `scene`, or a bad `favourites`. */
  setConfig(config: ScenesConfig): void {
    if (!config || !Array.isArray(config.scenes) || !config.scenes.length) {
      throw new Error("fibbers-scene: `scenes` must be a non-empty list");
    }
    config.scenes.forEach((s, i) => {
      if (!s || !s.scene)
        throw new Error(`fibbers-scene: scenes[${i}] is missing \`scene\``);
    });
    if (
      config.favourites != null &&
      (!Number.isInteger(config.favourites) || config.favourites < 1)
    ) {
      throw new Error("fibbers-scene: `favourites` must be a positive integer");
    }
    this.config = config;
    this._open = false;
  }

  private _fav(): number {
    const n = this.config.favourites;
    return n && n < this.config.scenes.length ? n : this.config.scenes.length;
  }

  private _activeIndex(): number {
    if (!this.hass) return -1;
    let best = -1;
    let bestT = 0;
    const { hass } = this;
    this.config.scenes.forEach((s, i) => {
      const ts = activatedAt(hass.states[s.scene]);
      if (ts > bestT) {
        bestT = ts;
        best = i;
      }
    });
    return best;
  }

  render(): TemplateResult {
    const cfg = this.config;
    if (!cfg) return html``;
    const hl = this.hass;
    const fav = this._fav();
    const active = this._activeIndex();
    const total = cfg.scenes.length;
    const hidden = total - fav;

    return html`
      <div class="grid grid-cols-[repeat(auto-fit,minmax(96px,1fr))] gap-2">
        ${cfg.scenes.map((s, i) => this._renderTile(s, i, active, fav))}
      </div>
      ${hidden > 0 ? this._renderMore(hl, total) : ""}
    `;
  }

  private _renderTile(
    s: SceneConfig,
    i: number,
    active: number,
    fav: number,
  ): TemplateResult {
    const isActive = i === active;
    const show = i < fav || this._open;
    return html`<button
      type="button"
      ?hidden=${!show}
      class="${cx(
        "flex min-h-[84px] flex-col items-center justify-center gap-2 rounded-[14px] border px-2 py-3 text-ink2 transition-transform active:scale-[.96]",
        pressable({ hover: "bright" }),
        isActive ? "fib-lit text-accenttx" : "border-line bg-card",
      )}"
      @click=${() =>
        this.hass &&
        this.hass.callService("scene", "turn_on", { entity_id: s.scene })}
    >
      <fib-icon
        class="${cx(
          "h-[24px] w-[24px] [--mdc-icon-size:24px]",
          isActive ? "text-accent" : "text-ink2",
        )}"
        icon=${s.icon || "solar:palette-bold-duotone"}
      ></fib-icon>
      <span
        class="${type.small} max-w-full text-center font-semibold hyphens-auto [overflow-wrap:anywhere]"
        >${s.name || s.scene}</span
      >
    </button>`;
  }

  private _renderMore(hl: unknown, total: number): TemplateResult {
    return html`<button
      type="button"
      class="${type.small} mt-2 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[14px] border border-line bg-transparent font-semibold text-ink2 ${pressable({ hover: "tint" })}"
      aria-expanded=${this._open ? "true" : "false"}
      @click=${() => {
        this._open = !this._open;
      }}
    >
      <span
        >${
          this._open
            ? t(hl, "scene.show_less")
            : t(hl, "scene.show_all", { n: total })
        }</span
      >
      ${arrowTo(this._open ? "up" : "down")}
    </button>`;
  }

  getCardSize(): number {
    return 1;
  }

  getGridOptions(): { columns: string; rows: string } {
    return { columns: "full", rows: "auto" };
  }
}
