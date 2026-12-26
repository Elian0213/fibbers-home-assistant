/* The full light control of the more-info modal: one lamp, or with siblings a whole room
 * with a marker per lamp on one wheel. This file has the Home Assistant wiring, the
 * value sliders and the favourites; the wheel is in light-detail-wheel.ts, the views in
 * light-detail-views.ts, the geometry in light-detail-math.ts. */
import { LitElement, html, unsafeCSS, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { showToast } from "@core/toast";
import { tile } from "@/foundation/row";
import { SlideBar } from "@/foundation/slider";
import { entityToggles } from "@/foundation/switch";
import { t } from "@shared/i18n";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import { brightnessPct, clamp, pickEntity } from "@shared/util";
import type {
  HomeAssistant,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";
// Wheel/scrollbar/container-query CSS — real CSS, co-located; Vite inlines it.
import lightDetailCss from "./light-detail.css?inline";

import { WheelController } from "./light-detail-wheel";
import {
  lampState,
  lampAttr,
  lampOn,
  lampUnavail,
  lampKRange,
  lampHasColor,
  lampHasTemp,
  lampColour,
} from "./light-detail-lamps";
import {
  brightnessBar,
  favouritesRow,
  joinNames,
  lampList,
  renderHeader,
  renderRoomBar,
  roomActions,
  temperatureBar,
  wheelDisc,
  type LightDetailHost,
} from "./light-detail-views";
import {
  DEFAULT_ENTITY,
  DEFAULT_FAVOURITES,
  addFavourite,
  loadLocal,
  parseFavourites,
  removeFavourite,
  saveLocal,
  serializeFavourites,
  type Favourite,
} from "./light-favourites";

const EDITOR_SCHEMA = [
  { name: "entity", required: true, selector: { entity: { domain: "light" } } },
  { name: "name", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
  {
    name: "siblings",
    selector: { entity: { domain: "light", multiple: true } },
  },
  { name: "groupName", selector: { text: {} } },
  {
    name: "favourites_entity",
    selector: { entity: { domain: "input_text" } },
  },
];

/** Its sliders. */
export type BarKey = "bri" | "grp" | "temp";

export interface LightDetailConfig extends LovelaceCardConfig {
  entity: string;
  name?: string;
  icon?: string;
  title?: string;
  groupName?: string;
  siblings?: string[];
  /** input_text holding the shared favourites; defaults to input_text.fibbers_light_favourites when it exists. */
  favourites_entity?: string;
  /** Set by core/more-info: the window has the name of the room already. */
  in_window?: boolean;
  /** Starting favourites, e.g. `[[2700], [30, 90]]` (kelvin, or hue + saturation). */
  favourites?: unknown;
}

/**
 * fibbers-light-detail — a full light control (brightness, colour wheel or
 * temperature, favourites) and, when opened for a room/group, a multi-lamp room
 * picker.
 */
@registerCard(
  "fibbers-light-detail",
  "Fibbers Light Detail",
  "Full single-light control — brightness, colour temperature and colour.",
  { docs: "cards-rooms-lights-scenes-light-detail" },
)
export class FibbersLightDetail
  extends LitElement
  implements LovelaceCard, LightDetailHost
{
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() config!: LightDetailConfig;

  /** The brightness of the selected lamp and those linked to it, of the room, and the warmth. */
  readonly bars: Record<BarKey, SlideBar> = {
    bri: this._bar("bri", (pct) => {
      const ids = this.wheel.membersOf(this.config.entity);
      if (pct <= 0) this._callOff(ids);
      else this.call({ brightness_pct: pct }, ids);
    }),
    grp: this._bar("grp", (pct) => {
      if (pct <= 0) this._callOff(this.lamps());
      else this.call({ brightness_pct: pct }, this.lamps());
    }),
    temp: this._bar("temp", (pct) => {
      const [lo, hi] = this._kRange();
      this.call({
        color_temp_kelvin: Math.round(lo + (pct / 100) * (hi - lo)),
      });
    }),
  };

  /** The switch of each lamp. */
  readonly toggles = entityToggles(this, { domain: "light" });

  // Favourites when no input_text holds them (this browser only).
  @state() private _localFavs: Favourite[] | null = loadLocal();

  /** The colour/warm wheel + ephemeral grouping engine (a ReactiveController). */
  readonly wheel = new WheelController(this);

  static styles = [twSheet, unsafeCSS(lightDetailCss)];

  static getStubConfig(
    _hass: HomeAssistant,
    entities: string[],
    entitiesFallback: string[],
  ): LightDetailConfig {
    return {
      type: "custom:fibbers-light-detail",
      entity: pickEntity("light", entities, entitiesFallback, "light.example"),
    };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA, {
      siblings: "Room lamps",
      groupName: "Room name",
    });
  }

  setConfig(config: LightDetailConfig): void {
    if (!config || !config.entity || !config.entity.startsWith("light.")) {
      throw new Error("fibbers-light-detail: `entity` must be a light.*");
    }
    if (this.config) this._settle();
    this.config = config;
    // Ephemeral colour groups reset when the room's lamps change.
    const sig = Array.isArray(config.siblings)
      ? config.siblings.join(",")
      : config.entity;
    this.wheel.reset(sig);
  }

  private _bar(key: BarKey, commit: (pct: number) => void): SlideBar {
    return new SlideBar(this, {
      current: () => this._current(key),
      commit: (value) => commit(Math.round(value)),
      keyStep: 5,
    });
  }

  private _settle(): void {
    Object.values(this.bars).forEach((bar) => bar.settle());
  }

  // --- host contract (WheelHost + LightDetailHost) ------------------------------

  /** Lamp set: the room's live siblings, else just this light. */
  lamps(): string[] {
    const ids = this.config.siblings;
    const live = Array.isArray(ids)
      ? ids.filter((id) => lampState(this.hass, id))
      : [this.config.entity];
    return live.length ? live : [this.config.entity];
  }

  /** The focused lamp — brightness/temp sliders + favourites + keyboard drive it. */
  get active(): string {
    return this.config.entity;
  }

  /** True when the active lamp is unavailable (disables its sliders). */
  unavail(): boolean {
    return lampUnavail(this.hass, this.config.entity);
  }

  /** The whole room is gone only when every lamp is — gates the group slider. */
  allUnavail(): boolean {
    return this.lamps().every((id) => lampUnavail(this.hass, id));
  }

  private _room(): boolean {
    return this.lamps().length > 1;
  }

  private _kRange(): [number, number] {
    return lampKRange(this.hass, this.config.entity);
  }

  /** `light.turn_on` with `data` on one or many entities. */
  call(data: Record<string, unknown>, id?: string | string[]): void {
    if (!this.hass) return;
    const entityId = id || this.config.entity;
    Promise.resolve(
      this.hass.callService("light", "turn_on", {
        entity_id: entityId,
        ...data,
      }),
    ).catch(() => {});
  }

  private _callOff(id?: string | string[]): void {
    if (!this.hass) return;
    const entityId = id || this.config.entity;
    Promise.resolve(
      this.hass.callService("light", "turn_off", { entity_id: entityId }),
    ).catch(() => {});
  }

  /** Apply one service call to every lamp (or the active one). */
  applyAll(data: Record<string, unknown>): void {
    if (this._room()) this.lamps().forEach((id) => this.call(data, id));
    else this.call(data);
  }

  /** Make a lamp the active one (brightness/temp sliders + favourites + keyboard). */
  selectActive(id: string): void {
    if (id && id !== this.config.entity) {
      this._settle();
      this.config = { ...this.config, entity: id };
    }
    this.requestUpdate();
  }

  // --- favourites ---------------------------------------------------------------

  private _favEntity(): string | null {
    const id = this.config.favourites_entity || DEFAULT_ENTITY;
    return this.hass?.states[id] ? id : null;
  }

  /** The shared favourites: the input_text, else this browser's, else the defaults. */
  favourites(): Favourite[] {
    const ent = this._favEntity();
    const stored = ent
      ? parseFavourites(this.hass!.states[ent].state)
      : this._localFavs;
    return (
      stored || parseFavourites(this.config.favourites) || DEFAULT_FAVOURITES
    );
  }

  private _storeFavourites(list: Favourite[]): void {
    const ent = this._favEntity();
    if (ent && this.hass) {
      Promise.resolve(
        this.hass.callService("input_text", "set_value", {
          entity_id: ent,
          value: serializeFavourites(list),
        }),
      ).catch(() => {});
    } else {
      saveLocal(list);
      this._localFavs = list;
    }
  }

  /** Apply a favourite to the selected lamp and the lamps linked to it. */
  applyFavourite(f: Favourite): void {
    const ids = this.wheel.membersOf(this.config.entity);
    this.call(
      "k" in f ? { color_temp_kelvin: f.k } : { hs_color: [f.h, f.s] },
      ids,
    );
  }

  /** Save what the selected lamp shows now; a near-duplicate is ignored. */
  saveFavourite(): void {
    const c = lampColour(this.hass, this.config.entity);
    if (c) this._storeFavourites(addFavourite(this.favourites(), c));
  }

  /** Forget a favourite, with an undo. */
  removeFavourite(index: number): void {
    const before = this.favourites();
    this._storeFavourites(removeFavourite(before, index));
    showToast({
      hass: this.hass,
      message: t(this.hass, "light_detail.favourite_removed"),
      action: {
        label: t(this.hass, "common.undo"),
        run: () => this._storeFavourites(before),
      },
    });
  }

  // --- room actions -------------------------------------------------------------

  /** Copy the selected lamp's colour to every lamp in the room. */
  colourAll(): void {
    const id = this.config.entity;
    if (this.wheel.isWarm(id))
      this.applyAll({ color_temp_kelvin: Math.round(this.wheel.dispK(id)) });
    else this.applyAll({ hs_color: this.wheel.dispHs(id).map(Math.round) });
  }

  /** Snapshot the room's lamps into a new scene named after the room. */
  saveScene(): void {
    if (!this.hass) return;
    const room = this.config.groupName || t(this.hass, "light_detail.lights");
    const slug = room
      .toLowerCase()
      .normalize("NFD")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");
    const stamp = new Date()
      .toISOString()
      .slice(0, 16)
      .replace(/[^0-9]/g, "");
    Promise.resolve(
      this.hass.callService("scene", "create", {
        scene_id: `fibbers_${slug}_${stamp}`,
        snapshot_entities: this.lamps(),
      }),
    )
      .then(() =>
        showToast({
          hass: this.hass,
          message: t(this.hass, "light_detail.scene_saved", { room }),
        }),
      )
      .catch(() => {});
  }

  // --- brightness / temperature / group sliders (value mapping) -----------------

  // Average brightness of the lit lamps among `ids`; lamps without a brightness
  // (on/off only) don't feed it — they'd inject a phantom 100%.
  private _avg(ids: string[]): number {
    let sum = 0;
    let withBrightness = 0;
    let on = 0;
    ids.forEach((id) => {
      if (!lampOn(this.hass, id)) return;
      on += 1;
      if (lampAttr(this.hass, id, "brightness") != null) {
        sum += brightnessPct(lampState(this.hass, id));
        withBrightness += 1;
      }
    });
    if (withBrightness) return Math.round(sum / withBrightness);
    return on ? 100 : 0;
  }

  // The value a bar has in Home Assistant, 0–100.
  private _current(key: BarKey): number {
    const active = this.config.entity;
    if (key === "bri") return this._avg(this.wheel.membersOf(active));
    if (key === "grp") return this._avg(this.lamps());
    const [lo, hi] = this._kRange();
    const k = Number(lampAttr(this.hass, active, "color_temp_kelvin"));
    return Number.isFinite(k)
      ? Math.round(clamp(((k - lo) / (hi - lo)) * 100, 0, 100))
      : 50;
  }

  // --- layouts ------------------------------------------------------------------

  // Header, whole-room bar, then wheel | (selected-lamp bar, lamp list, actions) —
  // two columns from 700px, one column below (see light-detail.css).
  private _roomLayout(hl: unknown): TemplateResult {
    const ids = this.wheel.membersOf(this.config.entity);
    return html`
      ${renderRoomBar(this, hl)}
      ${
        this.allUnavail()
          ? ""
          : brightnessBar(this, "grp", t(hl, "light_detail.whole_room"))
      }
      <div class="room-layout">
        <div class="room-wheel">${wheelDisc(this, hl)}</div>
        <div class="room-side">
          ${
            this.unavail()
              ? ""
              : brightnessBar(
                  this,
                  "bri",
                  t(hl, "light_detail.lamp_brightness", {
                    name: joinNames(this, ids),
                  }),
                  this.config.entity,
                )
          }
          ${lampList(this, hl)} ${roomActions(this, hl)}
        </div>
      </div>
    `;
  }

  private _single(hl: unknown): TemplateResult {
    const cfg = this.config;
    const head = renderHeader(this, hl, lampOn(this.hass, cfg.entity));
    if (this.unavail()) return head;
    const [lo, hi] = this._kRange();
    const curK = Math.round(lo + (this.bars.temp.value / 100) * (hi - lo));
    const hasColor = lampHasColor(this.hass, cfg.entity);
    const hasTemp = lampHasTemp(this.hass, cfg.entity);
    let colourOrTemp: TemplateResult | string = "";
    if (hasColor)
      colourOrTemp = html`<div class="single-wheel">
        ${wheelDisc(this, hl)}
      </div>`;
    else if (hasTemp)
      colourOrTemp = temperatureBar(
        this,
        t(hl, "light_detail.temperature"),
        `${curK} K`,
      );
    return html`
      ${head}
      ${brightnessBar(this, "bri", t(hl, "light_detail.brightness"), cfg.entity)}
      ${colourOrTemp} ${hasTemp || hasColor ? favouritesRow(this, hl) : ""}
    `;
  }

  render(): TemplateResult {
    if (!this.config) return html``;
    const hl = this.hass;
    return tile(this._room() ? this._roomLayout(hl) : this._single(hl), {
      cls: "grid gap-4 py-4",
    });
  }

  getCardSize(): number {
    return 5;
  }

  getGridOptions(): { columns: string; rows: string } {
    return { columns: "full", rows: "auto" };
  }
}
