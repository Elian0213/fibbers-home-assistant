// A room as a tile: its name, how many lights are on and how bright, and a round button that
// switches them. The tile opens the window of the room.
import { LitElement, html, css, nothing, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { inEditor } from "@core/in-editor";
import { glyph } from "@/foundation/glyph";
import { missing } from "@/foundation/states";
import { type } from "@/foundation/type";
import { updateWindow } from "@/foundation/window";
import { lampsNow, lampsOf, openRoom } from "@/cards/lights/room-window";
import { t } from "@shared/i18n";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import { longPress } from "@shared/ui";
import { fmtNum, isLight, isUnavail, pickEntity } from "@shared/util";
import { cx } from "@shared/variants";
import type {
  HomeAssistant,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";
import "@shared/icon";

// HA's entity/device registries aren't on custom-card-helpers' HomeAssistant type;
// read them through a widened view (mirrors body-layer's dockedSidebar cast).
interface RegistryEntry {
  entity_id: string;
  area_id?: string | null;
  device_id?: string | null;
}
interface DeviceEntry {
  area_id?: string | null;
}
interface HassRegistries {
  entities?: Record<string, RegistryEntry>;
  devices?: Record<string, DeviceEntry>;
}

const EDITOR_SCHEMA = [
  { name: "name", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
  {
    name: "entities",
    selector: { entity: { domain: "light", multiple: true } },
  },
  { name: "area", selector: { area: {} } },
  {
    name: "scenes",
    selector: { entity: { domain: "scene", multiple: true } },
  },
  { name: "sheet", selector: { text: {} } },
  {
    name: "temperature_entity",
    selector: { entity: { domain: "sensor", device_class: "temperature" } },
  },
  {
    name: "humidity_entity",
    selector: { entity: { domain: "sensor", device_class: "humidity" } },
  },
];

interface RoomConfig extends LovelaceCardConfig {
  name: string;
  icon?: string;
  entities?: string[];
  area?: string;
  scenes?: string[];
  sheet?: string;
  temperature_entity?: string;
  humidity_entity?: string;
}

@registerCard(
  "fibbers-room",
  "Fibbers Room",
  "A room: how many lights are on, a button for all of them, and its window.",
)
export class FibbersRoom extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() private config!: RoomConfig;

  private _hold = longPress(() => this._open());

  static styles = [
    twSheet,
    css`
      :host {
        display: block;
      }
    `,
  ];

  static getStubConfig(
    _hass: HomeAssistant,
    entities: string[],
    entitiesFallback: string[],
  ): RoomConfig {
    return {
      type: "custom:fibbers-room",
      name: "Room",
      icon: "solar:sofa-2-bold-duotone",
      entities: [
        pickEntity("light", entities, entitiesFallback, "light.example"),
      ],
    };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  setConfig(config: RoomConfig): void {
    if (!config || !config.name) {
      throw new Error("fibbers-room: `name` is required");
    }
    if (config.entities != null && !Array.isArray(config.entities)) {
      throw new Error("fibbers-room: `entities` must be a list");
    }
    if (config.entities == null && !config.area) {
      throw new Error("fibbers-room: provide `entities` or an `area`");
    }
    this.config = config;
  }

  private _entities(): string[] {
    const c = this.config;
    if (Array.isArray(c.entities)) return c.entities;
    const hass = this.hass as unknown as HassRegistries | undefined;
    if (!c.area || !hass || !hass.entities) return [];
    const devices = hass.devices || {};
    return Object.values(hass.entities)
      .filter((e) => {
        const area = e.area_id || (devices[e.device_id ?? ""] || {}).area_id;
        return area === c.area && isLight(e.entity_id);
      })
      .map((e) => e.entity_id);
  }

  private _lights(): string[] {
    return this._entities().filter(isLight);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._hold.up(); // a pending long-press must not open more-info after unmount
  }

  /** The window has to hear of the new states, also on a page without the menu bar. */
  updated(): void {
    if (this.hass) updateWindow(this.hass);
  }

  private _click(): void {
    if (this._hold.fired || inEditor(this)) return;
    if (this.config.sheet) window.location.hash = this.config.sheet;
    else this._open();
  }

  private _open(): void {
    const { name, scenes } = this.config;
    if (this.hass)
      openRoom(this.hass, { name, entities: this._lights(), scenes });
  }

  // Any lamp on: all off. All off: all on. Without the ones that are offline, so the call
  // doesn't fail on them.
  private _togglePower(lit: boolean): void {
    const { hass } = this;
    if (!hass) return;
    const lights = this._lights().filter((id) => !isUnavail(hass.states[id]));
    if (!lights.length) return;
    Promise.resolve(
      hass.callService("light", lit ? "turn_off" : "turn_on", {
        entity_id: lights,
      }),
    ).catch(() => {});
  }

  // "21,4° · 54%" from the optional sensor pair; "" when neither reads a number.
  private _climate(): string {
    const { hass, config } = this;
    if (!hass) return "";
    const num = (id?: string): number =>
      id ? Number(hass.states[id]?.state) : NaN;
    const temp = num(config.temperature_entity);
    const hum = num(config.humidity_entity);
    const parts: string[] = [];
    if (Number.isFinite(temp)) parts.push(`${fmtNum(hass, temp, 1)}°`);
    if (Number.isFinite(hum)) parts.push(`${fmtNum(hass, Math.round(hum))}%`);
    return parts.join(" · ");
  }

  // Two buttons next to each other in one tile, never one inside the other.
  render(): TemplateResult {
    if (!this.config) return html``;
    const { hass } = this;
    const { name, entities } = this.config;
    const gone = hass && entities?.find((id) => !hass.states[id]);
    if (gone) return missing(hass, gone, "entities");
    const lamps = lampsOf(hass, this._lights());
    const { on, offline, pct } = lampsNow(hass, lamps);
    const lit = on > 0;
    let label = t(hass, "room.off");
    if (!hass || !lamps.length) label = "—";
    else if (offline) label = t(hass, "room.offline");
    else if (lit)
      label =
        pct == null
          ? t(hass, "room.on_plain", { count: on })
          : t(hass, "room.on_count", { count: on, pct });
    const climate = this._climate();
    let ink = "text-ink2";
    if (offline) ink = "font-semibold text-amber";
    else if (lit) ink = "text-accenttx";
    return html`<div
      class=${cx(
        "relative rounded-[20px] border transition-colors",
        lit ? "border-accent bg-accentbg" : "border-line bg-card",
      )}
    >
      <button
        type="button"
        class="block min-h-[124px] w-full cursor-pointer rounded-[20px] p-[14px] text-left hover:brightness-110"
        @pointerdown=${(e: PointerEvent) => this._hold.down(e)}
        @pointermove=${(e: PointerEvent) => this._hold.move(e)}
        @pointerup=${() => this._hold.up()}
        @pointercancel=${() => this._hold.up()}
        @pointerleave=${() => this._hold.up()}
        @click=${this._click}
      >
        <fib-icon
          class=${cx(
            "block h-[26px] w-[26px] [--mdc-icon-size:26px]",
            lit ? "text-accent" : "text-ink2",
          )}
          icon=${this.config.icon || "solar:home-angle-bold-duotone"}
        ></fib-icon>
        <span
          class="${type.name} mt-[22px] block text-ink hyphens-auto [overflow-wrap:anywhere]"
          >${name}</span
        >
        <span class="${type.small} ${ink} block [overflow-wrap:anywhere]"
          >${label}</span
        >
        ${
          climate
            ? html`<span class="${type.small} block tabular-nums text-ink2"
                >${climate}</span
              >`
            : nothing
        }
      </button>
      ${
        offline || !lamps.length
          ? nothing
          : html`<button
              type="button"
              class=${cx(
                "absolute right-[8px] top-[8px] flex h-[48px] w-[48px] cursor-pointer items-center justify-center rounded-full transition-transform hover:brightness-110 active:scale-90",
                lit ? "bg-accent text-bg" : "bg-card2 text-ink2",
              )}
              aria-label=${t(hass, lit ? "room.power_off" : "room.power_on", {
                name,
              })}
              aria-pressed=${lit ? "true" : "false"}
              @click=${() => this._togglePower(lit)}
            >
              ${glyph("power")}
            </button>`
      }
    </div>`;
  }

  getCardSize(): number {
    return 1;
  }

  /** Half-width by default, down to a quarter (min 3) when the grid is tight. */
  getGridOptions(): { columns: number; rows: string; min_columns: number } {
    return { columns: 6, rows: "auto", min_columns: 3 };
  }
}
