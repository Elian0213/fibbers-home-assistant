/* ================================================================== *
 * fibbers-room — room tile that computes its own light state (off / N of M on /
 * offline; green glow when lit). Tap → sheet, hold → more-info, the corner key
 * switches the whole room. Optional climate chip from a temperature/humidity
 * sensor pair, and a thin bar along the bottom edge for the average brightness.
 * ================================================================== */
import { LitElement, html, css, nothing, type TemplateResult } from "lit";
import { customElement, property, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { inEditor } from "@core/in-editor";
import { langOf, t } from "@shared/i18n";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import { clockTime } from "@shared/time";
import { longPress } from "@shared/ui";
import {
  brightnessPct,
  fmtNum,
  isUnavail,
  moreInfo,
  pickEntity,
} from "@shared/util";
import { cx, pressable } from "@shared/variants";
import type {
  HomeAssistant,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";
import "@shared/icon";

// True for `light.*` entity ids — string guard so a stray non-string can't throw.
const isLight = (id: unknown): id is string =>
  typeof id === "string" && id.startsWith("light.");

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

/** The computed light-state summary shown on the tile. */
interface RoomState {
  label: string;
  lit: boolean;
  offline: boolean;
  /** Average brightness of the lit lamps; 0 when none are on. */
  pct: number;
  /** Epoch ms the last lamp dropped off, when the whole room is offline. */
  since?: number;
}

/** YAML/editor config accepted by `fibbers-room`. */
export interface RoomConfig extends LovelaceCardConfig {
  name: string;
  icon?: string;
  entities?: string[];
  area?: string;
  sheet?: string;
  temperature_entity?: string;
  humidity_entity?: string;
}

/**
 * fibbers-room — room tile that computes its own light state (off / N of M on /
 * offline, green glow when lit). Tap → sheet, hold → more-info.
 */
@customElement("fibbers-room")
export class FibbersRoom extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() private config!: RoomConfig;

  private _hold = longPress(() => this._moreInfo());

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

  private _state(): RoomState {
    const { hass } = this;
    const lights = this._lights();
    if (!hass || !lights.length)
      return { label: "—", lit: false, offline: false, pct: 0 };
    let on = 0;
    let avail = 0;
    let sum = 0;
    let since = 0;
    lights.forEach((id) => {
      const st = hass.states[id];
      if (isUnavail(st)) {
        if (st) since = Math.max(since, Date.parse(st.last_changed) || 0);
        return;
      }
      avail++;
      if (st.state === "on") {
        on++;
        sum += brightnessPct(st);
      }
    });
    if (avail === 0)
      return {
        label: t(hass, "room.offline"),
        lit: false,
        offline: true,
        pct: 0,
        since: since || undefined,
      };
    if (on === 0)
      return { label: t(hass, "room.off"), lit: false, offline: false, pct: 0 };
    return {
      label: t(hass, "room.state_count", { on, total: lights.length }),
      lit: true,
      offline: false,
      pct: Math.round(sum / on),
    };
  }

  private _click(): void {
    if (this._hold.fired || inEditor(this)) return;
    if (this.config.sheet) window.location.hash = this.config.sheet;
  }

  // Any lamp on → all off; all off → all on. Offline lamps are left out so the
  // call doesn't fail on them.
  private _togglePower(s: RoomState): void {
    const { hass } = this;
    if (!hass) return;
    const lights = this._lights().filter((id) => !isUnavail(hass.states[id]));
    if (!lights.length) return;
    Promise.resolve(
      hass.callService("light", s.lit ? "turn_off" : "turn_on", {
        entity_id: lights,
      }),
    ).catch(() => {});
  }

  private _moreInfo(): void {
    const lights = this._lights();
    // Open focused on a lamp that is actually on ("N of M on" leads the user to
    // expect a live lamp), falling back to the first configured light.
    const id =
      lights.find((l) => this.hass?.states?.[l]?.state === "on") ||
      lights[0] ||
      this._entities()[0];
    if (!id) return;
    // Hand the modal the whole room so the light-detail card can switch between
    // this room's lamps in place instead of close/reopen per light.
    moreInfo(this, id, { siblings: lights, groupName: this.config.name });
  }

  // "Offline · sinds 14:20" — or the date, when the room dropped off before today.
  private _offlineLabel(since: number | undefined): string {
    const hl = this.hass;
    if (!since) return t(hl, "room.offline");
    const d = new Date(since);
    const lang = langOf(hl);
    const when =
      new Date().toDateString() === d.toDateString()
        ? clockTime(d, lang)
        : d.toLocaleDateString(lang, { day: "numeric", month: "short" });
    return t(hl, "room.offline_since", { time: when });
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

  private _renderStatus(s: RoomState): TemplateResult {
    if (!s.offline)
      return html`<div class="mt-0.5 truncate text-[11px] text-muted">
        ${s.label}
      </div>`;
    return html`<div
      class="mt-1 inline-flex max-w-full items-center gap-1 rounded-full bg-redbg px-1.5 py-0.5 text-[11px] font-medium text-redtx"
    >
      <fib-icon
        class="h-3 w-3 flex-none [--mdc-icon-size:12px]"
        icon="solar:wi-fi-router-minimalistic-bold-duotone"
      ></fib-icon>
      <span class="truncate">${this._offlineLabel(s.since)}</span>
    </div>`;
  }

  // Two sibling buttons over one tile (never nested): the tile itself → sheet,
  // the 44px corner key → whole-room power.
  render(): TemplateResult {
    if (!this.config) return html``;
    const hl = this.hass;
    const s = this._state();
    const climate = this._climate();
    const { name } = this.config;
    return html`<div
      class="${cx(
        "relative overflow-hidden rounded-[15px] border transition-colors",
        s.lit ? "fib-lit" : "border-line bg-card",
      )}"
    >
      <button
        type="button"
        class="${cx(
          "block w-full px-[13px] pb-3.5 pt-[13px] text-left active:translate-y-[0.5px]",
          pressable({ hover: "bright" }),
        )}"
        @pointerdown=${(e: PointerEvent) => this._hold.down(e)}
        @pointermove=${(e: PointerEvent) => this._hold.move(e)}
        @pointerup=${() => this._hold.up()}
        @pointercancel=${() => this._hold.up()}
        @pointerleave=${() => this._hold.up()}
        @click=${this._click}
      >
        <fib-icon
          class="${cx(
            "block h-[19px] w-[19px] [--mdc-icon-size:19px]",
            s.lit ? "text-accent" : "text-muted",
          )}"
          icon=${this.config.icon || "solar:home-angle-bold-duotone"}
        ></fib-icon>
        <div
          class="mt-2 truncate pr-8 text-[13px] font-semibold tracking-tight text-ink"
        >
          ${name}
        </div>
        ${this._renderStatus(s)}
        ${
          climate
            ? html`<div class="mt-1 text-[11px] tabular-nums text-ink2">
                ${climate}
              </div>`
            : nothing
        }
      </button>
      <button
        type="button"
        class="${cx(
          "absolute right-0 top-0 flex h-11 w-11 items-center justify-center rounded-[15px] disabled:cursor-default disabled:opacity-40",
          pressable({ hover: "tint" }),
          s.lit ? "text-accent" : "text-muted",
        )}"
        aria-label=${t(hl, s.lit ? "room.power_off" : "room.power_on", {
          name,
        })}
        aria-pressed=${s.lit ? "true" : "false"}
        ?disabled=${s.offline}
        @click=${() => this._togglePower(s)}
      >
        <fib-icon
          class="h-[18px] w-[18px] [--mdc-icon-size:18px]"
          icon="solar:power-bold-duotone"
        ></fib-icon>
      </button>
      ${
        s.lit
          ? html`<div
              class="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-track"
              role="meter"
              aria-label=${t(hl, "room.brightness")}
              aria-valuemin="0"
              aria-valuemax="100"
              aria-valuenow=${s.pct}
            >
              <div class="h-full bg-accent" style="width:${s.pct}%"></div>
            </div>`
          : nothing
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
