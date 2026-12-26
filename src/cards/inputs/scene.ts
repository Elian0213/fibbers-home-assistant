// Scenes as tiles, three in a row and six on a wide page. The one turned on last is marked.
// `favourites: N` shows the first N, and a button for the rest.
import { LitElement, html, css, type TemplateResult } from "lit";
import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { property, state } from "lit/decorators.js";

import { type } from "@/foundation/type";
import { t } from "@shared/i18n";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import { pickEntity } from "@shared/util";
import { cx } from "@/foundation/variants";
import { activatedAt } from "@/cards/lights/room-window";
import type {
  HomeAssistant,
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

@registerCard(
  "fibbers-scene",
  "Fibbers Scene",
  "Scene tiles that highlight the active scene.",
  { docs: "cards-rooms-lights-scenes-scene" },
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
        container-type: inline-size;
      }
    `,
  ];

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  /** Seed config with one example scene — this card takes a list, not a single entity. */
  static getStubConfig(
    _hass: HomeAssistant,
    entities: string[],
    entitiesFallback: string[],
  ): ScenesConfig {
    const scene = pickEntity("scene", entities, entitiesFallback, "");
    return {
      type: "custom:fibbers-scene",
      scenes: [
        scene
          ? { scene }
          : {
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
      <div
        class="grid grid-cols-3 gap-[8px] @max-[260px]:grid-cols-2 @min-[640px]:grid-cols-6 @min-[640px]:gap-[12px]"
      >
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
      class=${cx(
        type.small,
        "flex min-h-[88px] cursor-pointer flex-col items-center justify-center gap-[8px] rounded-[16px] border px-[4px] py-[12px] font-semibold text-ink transition-transform hover:brightness-110 active:scale-[.96]",
        isActive ? "border-accent bg-accentbg" : "border-line bg-card",
      )}
      aria-pressed=${isActive ? "true" : "false"}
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
        class="line-clamp-2 max-w-full text-center [overflow-wrap:break-word]"
        >${s.name || s.scene}</span
      >
    </button>`;
  }

  private _renderMore(hl: unknown, total: number): TemplateResult {
    return html`<button
      type="button"
      class="${type.small} mt-[8px] flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] border border-line bg-card2 px-4 font-semibold text-ink hover:brightness-110"
      aria-expanded=${this._open ? "true" : "false"}
      @click=${() => {
        this._open = !this._open;
      }}
    >
      <span
        >${
          this._open
            ? t(hl, "scene.show_less")
            : t(hl, "scene.all", { n: total })
        }</span
      >
    </button>`;
  }

  getCardSize(): number {
    return 1;
  }

  getGridOptions(): { columns: string; rows: string } {
    return { columns: "full", rows: "auto" };
  }
}
